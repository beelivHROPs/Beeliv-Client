"use client";

import { useCallback, useMemo, useState } from "react";
import { PageHeading } from "@/components/applicant/primitives";
import { isDate } from "@/lib/client/format";
import { useOutletScope } from "@/lib/client/outlet";
import { naira, PAYROLL_STATUS_LABEL, payrollInScope, type PayrollPeriod, type PayrollShownStatus } from "@/lib/client/payroll-live";
import { useUrlParams } from "@/lib/client/url-state";
import { StatusChip, type ChipTone } from "../StatusChip";
import { AnalyticsPanel } from "../charts";
import { ClientEmpty, ClientPageSkeleton, PageState } from "../states";
import { dayMonthLong, PayrollDueBanner, urgentPeriod } from "./PayrollDueBanner";
import { InvoiceActions, PayrollInvoice } from "./PayrollInvoice";
import { PeriodSheet } from "./PeriodSheet";
import { useLivePayroll } from "./useLivePayroll";
import { PhoneOr, PcListSk } from "@/components/client/phone/PcSkeletons";

export const PAYROLL_TONE: Record<PayrollShownStatus, ChipTone> = { due: "info", overdue: "bad", reported: "warn", paid: "ok" };

export function PayrollChip({ p }: { p: Pick<PayrollPeriod, "shownStatus"> }) {
  return <StatusChip tone={PAYROLL_TONE[p.shownStatus]}>{PAYROLL_STATUS_LABEL[p.shownStatus]}</StatusChip>;
}

type Filter = "all" | "due" | "paid";
const FILTERS: { id: Filter; label: string }[] = [{ id: "all", label: "All" }, { id: "due", label: "Due" }, { id: "paid", label: "Paid" }];
const matches = (p: PayrollPeriod, f: Filter) => f === "all" || (f === "paid" ? p.status === "paid" : p.status !== "paid");

/**
 * Client Payroll (live: docs/contracts/payroll.sql; sample mode: the same page over lib/client/payroll-mock.ts; payroll preview board, section 3): the pay periods Beeliv has sent, each
 * with its amount, due date, status and full breakdown (each staff member's pay, the Beeliv service fee and the total).
 * The selected period reads as one invoice (./PayrollInvoice.tsx) with copyable payment details and a print-to-PDF layout.
 * "I've paid" only tells Beeliv to confirm the payment; nothing here makes or triggers a payment.
 */
export function LivePayroll() {
  const { items: all, failed, retry, replace, report } = useLivePayroll();
  const scope = useOutletScope();
  const { get, set } = useUrlParams();
  const [openId, setOpenId] = useState<string | null>(null);
  const closeSheet = useCallback(() => setOpenId(null), []);
  const [filter, setFilter] = useState<Filter>("all");
  const items = useMemo(() => (all ?? []).filter((p) => payrollInScope(p, scope)), [all, scope]);
  const status = failed ? "error" : !all ? "loading" : items.length === 0 ? "empty" : "ready";

  const wanted = get("period");
  const selected = items.find((p) => p.id === wanted) ?? urgentPeriod(items) ?? items.find((p) => p.status !== "paid") ?? items[0] ?? null;
  const banner = urgentPeriod(items);
  const others = items.filter((p) => p.id !== selected?.id);
  const opened = others.find((p) => p.id === openId) ?? null;
  const listed = others.filter((p) => matches(p, filter));
  const select = (id: string) => {
    set({ period: id });
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <PageState status={status} title="Payroll" what="your payroll" retry={retry} layout="cards" skeleton={<PhoneOr phone={<PcListSk title="Payroll" tiles={2} rows={4} />}><ClientPageSkeleton title="Payroll" layout="cards" /></PhoneOr>} empty={<><PageHeading title="Payroll" /><ClientEmpty kind="payroll" /></>}>
      {selected ? (
        <div className="flex flex-col gap-4 min-[768px]:gap-5">
          {banner ? <PayrollDueBanner p={banner} link={false} /> : null}
          <PageHeading title="Payroll" />
          <div className="grid grid-cols-1 items-start gap-4 min-[768px]:gap-5 min-[1101px]:grid-cols-[minmax(0,1fr)_320px]">
            <PayrollInvoice p={selected} />
            <InvoiceActions p={selected} report={report} onReported={replace} onStale={retry} />
          </div>
          {others.length ? (
            <AnalyticsPanel
              title={selected.id === items[0]?.id ? "Earlier periods" : "Other periods"}
              right={<FilterChips value={filter} onChange={setFilter} counts={FILTERS.map((f) => others.filter((p) => matches(p, f.id)).length)} />}
            >
              {listed.length === 0 ? (
                <p className="rounded-xl bg-(--ap-tint-soft) px-4 py-6 text-center text-[14px] text-(--ap-muted)">No {filter === "paid" ? "paid" : "due"} periods.</p>
              ) : (
                <ul className="m-0 flex list-none flex-col p-0">
                  {listed.map((p) => (
                    <li key={p.id} className="border-t border-(--ap-line-2) first:border-t-0">
                      <button
                        type="button"
                        onClick={() => setOpenId(p.id)}
                        className="grid w-full grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-4 py-3 text-left hover:bg-(--ap-tint-soft) max-[520px]:grid-cols-[minmax(0,1fr)_auto]"
                      >
                        <span className="min-w-0 leading-tight">
                          <b className="block truncate text-[15px] text-(--ap-ink)">{p.label}</b>
                          <span className="block truncate text-[13px] text-(--ap-muted)">
                            {[p.outletName || p.clientName, isDate(p.dueDate) ? `due ${dayMonthLong(p.dueDate)}` : ""].filter(Boolean).join(" · ")}
                          </span>
                        </span>
                        <b className="text-right text-[15px] text-(--ap-ink) tabular-nums">{naira(p.total)}</b>
                        <span className="justify-self-end max-[520px]:col-span-2 max-[520px]:justify-self-start">
                          <PayrollChip p={p} />
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </AnalyticsPanel>
          ) : null}
          {opened ? (
            <PeriodSheet
              p={opened}
              tone={PAYROLL_TONE[opened.shownStatus]}
              onClose={closeSheet}
              onView={() => {
                closeSheet();
                select(opened.id);
              }}
            />
          ) : null}
        </div>
      ) : null}
    </PageState>
  );
}

function FilterChips({ value, onChange, counts }: { value: Filter; onChange: (f: Filter) => void; counts: number[] }) {
  return (
    <div role="group" aria-label="Show periods" className="pill-row pill-row-pad flex gap-2">
      {FILTERS.map((f, i) => {
        const on = value === f.id;
        return (
          <button
            key={f.id}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(f.id)}
            className={`inline-flex h-[34px] items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold ${on ? "border-(--ap-violet) bg-(--ap-violet) text-white" : "border-(--ap-line) bg-(--ap-surface) text-(--ap-ink-2)"}`}
          >
            {f.label} <span className={on ? "text-white/80" : "text-(--ap-muted)"}>{counts[i]}</span>
          </button>
        );
      })}
    </div>
  );
}

