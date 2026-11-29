"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight } from "@/components/applicant/icons";
import { PageHeading } from "@/components/applicant/primitives";
import { toast } from "@/components/ui/toast";
import { fullDay, isDate, toISODate } from "@/lib/client/format";
import { useOutletScope } from "@/lib/client/outlet";
import { naira, PAYROLL_STATUS_LABEL, payrollInScope, type PayrollPayTo, type PayrollPeriod, type PayrollShownStatus } from "@/lib/client/payroll-live";
import { useUrlParams } from "@/lib/client/url-state";
import { ExplainedError, errorMessage } from "@/lib/shared/error-messages";
import { PersonPhoto } from "../PersonPhoto";
import { StatusChip, type ChipTone } from "../StatusChip";
import { AnalyticsPanel } from "../charts";
import { ClientEmpty, PageState } from "../states";
import { dayMonthLong, PayrollDueBanner, urgentPeriod } from "./PayrollDueBanner";
import { useLivePayroll } from "./useLivePayroll";

export const PAYROLL_TONE: Record<PayrollShownStatus, ChipTone> = { due: "info", overdue: "bad", reported: "warn", paid: "ok" };

export function PayrollChip({ p }: { p: Pick<PayrollPeriod, "shownStatus"> }) {
  return <StatusChip tone={PAYROLL_TONE[p.shownStatus]}>{PAYROLL_STATUS_LABEL[p.shownStatus]}</StatusChip>;
}

/** Support has no Payroll topic; "Other" is one of the eight topics client_support_create accepts. */
const CONTACT_HREF = "/client/support?reason=Other";
const SHOW_LINES = 3;
type Filter = "all" | "due" | "paid";
const FILTERS: { id: Filter; label: string }[] = [{ id: "all", label: "All" }, { id: "due", label: "Due" }, { id: "paid", label: "Paid" }];
const matches = (p: PayrollPeriod, f: Filter) => f === "all" || (f === "paid" ? p.status === "paid" : p.status !== "paid");
const onDay = (at: string) => {
  const t = Date.parse(at);
  return Number.isNaN(t) ? "" : dayMonthLong(toISODate(new Date(t)));
};

/**
 * Client Payroll (live: docs/contracts/payroll.sql; sample mode: the same page over lib/client/payroll-mock.ts; payroll preview board, section 3): the pay periods Beeliv has sent, each
 * with its amount, due date, status and full breakdown (each staff member's pay, the Beeliv service fee and the total).
 * "I've paid" only tells Beeliv to confirm the payment; nothing here makes or triggers a payment.
 */
export function LivePayroll() {
  const { items: all, failed, retry, replace, report } = useLivePayroll();
  const scope = useOutletScope();
  const { get, set } = useUrlParams();
  const [filter, setFilter] = useState<Filter>("all");
  const items = useMemo(() => (all ?? []).filter((p) => payrollInScope(p, scope)), [all, scope]);
  const status = failed ? "error" : !all ? "loading" : items.length === 0 ? "empty" : "ready";

  const wanted = get("period");
  const selected = items.find((p) => p.id === wanted) ?? urgentPeriod(items) ?? items.find((p) => p.status !== "paid") ?? items[0] ?? null;
  const banner = urgentPeriod(items);
  const others = items.filter((p) => p.id !== selected?.id);
  const listed = others.filter((p) => matches(p, filter));
  const select = (id: string) => {
    set({ period: id });
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <PageState status={status} title="Payroll" what="your payroll" retry={retry} layout="cards" empty={<><PageHeading title="Payroll" /><ClientEmpty kind="payroll" /></>}>
      {selected ? (
        <div className="flex flex-col gap-4 min-[768px]:gap-5">
          {banner ? <PayrollDueBanner p={banner} link={false} /> : null}
          <PageHeading title="Payroll" />
          <div className="grid grid-cols-1 items-start gap-4 min-[768px]:gap-5 min-[1101px]:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
            <MainCard p={selected} report={report} onReported={replace} onStale={retry} />
            <Breakdown key={selected.id} p={selected} />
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
                        onClick={() => select(p.id)}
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
        </div>
      ) : null}
    </PageState>
  );
}

function FilterChips({ value, onChange, counts }: { value: Filter; onChange: (f: Filter) => void; counts: number[] }) {
  return (
    <div role="group" aria-label="Show periods" className="flex flex-wrap gap-2">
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

function MainCard({ p, report: reportPaid, onReported, onStale }: { p: PayrollPeriod; report: (p: PayrollPeriod) => Promise<PayrollPeriod>; onReported: (p: PayrollPeriod) => void; onStale: () => void }) {
  const [busy, setBusy] = useState(false);
  const report = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const next = await reportPaid(p);
      onReported(next);
      toast.add({ title: "Beeliv has been told", description: "Beeliv will confirm the payment. Nothing has been paid from this app.", type: "success" });
    } catch (err) {
      toast.add({ title: "We couldn't tell Beeliv", description: errorMessage(err, "Please try again."), type: "error" });
      if (err instanceof ExplainedError && ["stale", "invalid_transition", "not_found"].includes(err.code)) onStale();
    } finally {
      setBusy(false);
    }
  };
  const when =
    p.status === "paid" && p.paidAt ? `paid ${onDay(p.paidAt)}` : isDate(p.dueDate) ? `due ${fullDay(p.dueDate)}` : "";
  return (
    <article className="ap-card flex min-w-0 flex-col gap-1.5 rounded-[20px] p-5 min-[768px]:p-6">
      <span>
        <PayrollChip p={p} />
      </span>
      <b className="mt-1.5 block text-[40px] leading-tight font-extrabold tracking-[-.02em] text-(--ap-ink) tabular-nums max-[767px]:text-[34px]">{naira(p.total)}</b>
      <p className="text-[15px] font-bold text-(--ap-ink)">{[p.label, when].filter(Boolean).join(" · ")}</p>
      {p.outletName || p.clientName ? <p className="text-[13px] text-(--ap-muted)">{p.outletName || p.clientName}</p> : null}
      {p.payTo ? <PayTo t={p.payTo} /> : null}
      <p className="mt-1 text-[14px] text-(--ap-ink-2)">
        {p.note || `Salaries for ${p.staffCount === 1 ? "1 staff member" : `${p.staffCount} staff`} and the Beeliv service fee.`}
      </p>
      {p.status === "reported" ? (
        <p className="mt-1 text-[13px] text-(--ap-muted)">
          You told Beeliv this was paid{p.reportedAt ? ` on ${onDay(p.reportedAt)}` : ""}. Beeliv will confirm it.
        </p>
      ) : null}
      <div className="mt-3 flex flex-wrap items-center gap-2.5">
        {p.status === "due" ? (
          <button type="button" onClick={report} disabled={busy} className="ap-btn ap-btn-p h-12 rounded-full pr-1.5 pl-5 text-[14px] text-white! disabled:opacity-60">
            {busy ? "Telling Beeliv..." : "I've paid"}
            <span aria-hidden="true" className="flex size-9 items-center justify-center rounded-full bg-white/20">
              <ArrowRight className="size-4" />
            </span>
          </button>
        ) : null}
        <Link href={CONTACT_HREF} className="ap-btn ap-btn-s h-12 rounded-full px-5 text-[14px]">
          Contact Beeliv
        </Link>
      </div>
      {p.status === "due" ? (
        <p className="mt-2 text-[13px] text-(--ap-muted)">Tapping &quot;I&apos;ve paid&quot; tells Beeliv to confirm it. It does not make a payment.</p>
      ) : null}
    </article>
  );
}

/** "Pay to": the Beeliv account set by the Head of Operations (payroll-account-cancel.sql), with a copy button for the number. */
function PayTo({ t }: { t: PayrollPayTo }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(t.accountNumber);
      toast.add({ title: "Account number copied", description: t.accountNumber, type: "success" });
    } catch {
      toast.add({ title: "Couldn't copy", description: "Select the number and copy it instead.", type: "error" });
    }
  };
  const row = "flex items-center justify-between gap-3 py-1.5 text-[14px]";
  return (
    <section aria-label="Pay to" className="mt-3 rounded-2xl border border-(--ap-line) px-4 py-3">
      <span className="block text-[12px] font-bold tracking-wide text-(--ap-muted) uppercase">Pay to</span>
      <dl className="m-0 mt-1">
        <div className={row}>
          <dt className="text-(--ap-muted)">Bank</dt>
          <dd className="m-0 text-right font-semibold text-(--ap-ink)">{t.bankName}</dd>
        </div>
        <div className={row}>
          <dt className="text-(--ap-muted)">Account name</dt>
          <dd className="m-0 min-w-0 truncate text-right font-semibold text-(--ap-ink)">{t.accountName}</dd>
        </div>
        <div className={row}>
          <dt className="text-(--ap-muted)">Account number</dt>
          <dd className="m-0 flex items-center gap-2">
            <b className="text-[15px] tracking-wide text-(--ap-ink) tabular-nums">{t.accountNumber}</b>
            <button type="button" onClick={copy} className="ap-btn ap-btn-s ap-btn-sm h-8 px-3 text-[13px]" aria-label={`Copy account number ${t.accountNumber}`}>
              Copy
            </button>
          </dd>
        </div>
      </dl>
      {t.note ? <p className="mt-1 text-[13px] text-(--ap-muted)">{t.note}</p> : null}
    </section>
  );
}

function Breakdown({ p }: { p: PayrollPeriod }) {
  const [all, setAll] = useState(false);
  const shown = all ? p.lines : p.lines.slice(0, SHOW_LINES);
  const hidden = p.lines.slice(SHOW_LINES);
  const row = "flex items-center gap-3 border-t border-(--ap-line-2) py-2.5";
  return (
    <AnalyticsPanel title={`Breakdown · ${p.label}`}>
      <ul className="m-0 flex list-none flex-col p-0">
        {shown.map((l, i) => {
          const body = (
            <>
              <PersonPhoto name={l.name} placementId={l.placementId || null} size={34} />
              <span className="min-w-0 flex-1 leading-tight">
                <b className="block truncate text-[14.5px] font-semibold text-(--ap-ink)">{l.name}</b>
                <span className="block truncate text-[13px] text-(--ap-muted)">
                  {[l.role, l.days !== null ? (l.days === 1 ? "1 day" : `${l.days} days`) : ""].filter(Boolean).join(" · ")}
                </span>
              </span>
              <b className="shrink-0 text-[14.5px] text-(--ap-ink) tabular-nums">{naira(l.amount)}</b>
            </>
          );
          return (
            <li key={`${l.placementId}-${i}`} className={`${row} ${i === 0 ? "border-t-0" : ""}`}>
              {l.placementId ? (
                <Link href={`/client/workforce/${encodeURIComponent(l.placementId)}`} className="flex min-w-0 flex-1 items-center gap-3 hover:text-(--ap-violet)">
                  {body}
                </Link>
              ) : (
                body
              )}
            </li>
          );
        })}
        {!all && hidden.length ? (
          <li className={row}>
            <button type="button" onClick={() => setAll(true)} className="min-h-9 flex-1 text-left text-[14px] font-bold text-(--ap-violet)">
              Show {hidden.length} more
            </button>
            <b className="shrink-0 text-[14.5px] text-(--ap-muted) tabular-nums">{naira(hidden.reduce((s, l) => s + l.amount, 0))}</b>
          </li>
        ) : null}
        {p.lines.length === 0 ? <li className="py-2.5 text-[14px] text-(--ap-muted)">No staff lines on this period.</li> : null}
        <li className={`${row} justify-between text-[14.5px] text-(--ap-ink-2)`}>
          <span>Staff pay</span>
          <b className="text-(--ap-ink) tabular-nums">{naira(p.staffPay)}</b>
        </li>
        <li className={`${row} justify-between text-[14.5px] text-(--ap-ink-2)`}>
          <span>Beeliv service fee</span>
          <b className="text-(--ap-ink) tabular-nums">{naira(p.fee)}</b>
        </li>
        <li className="flex items-center justify-between gap-3 border-t-2 border-(--ap-line) py-3">
          <b className="text-[15px] text-(--ap-ink)">Total to pay</b>
          <b className="text-[17px] text-(--ap-ink) tabular-nums">{naira(p.total)}</b>
        </li>
      </ul>
    </AnalyticsPanel>
  );
}
