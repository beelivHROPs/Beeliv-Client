"use client";

import Link from "next/link";
import { naira, PAYROLL_STATUS_LABEL } from "@/lib/client/payroll-live";
import { todayISO } from "@/lib/client/format";
import { AnalyticsPanel, ChartErrorState, ChartSkeleton } from "../charts";
import { PayrollChip } from "./LivePayroll";
import { useLivePayroll } from "./useLivePayroll";

const NOTE = "rounded-xl bg-(--ap-tint-soft) px-4 py-6 text-center text-[14px] text-(--ap-muted)";

/**
 * One staff member's pay across the periods Beeliv has sent (live data on live, sample periods in sample mode; payroll preview board, section 5, Client view).
 * Built from the same payroll_client_list read as the Payroll page, keeping the lines for this placement only.
 * Each row opens that period's full breakdown on the Payroll page.
 */
export function StaffPayrollPanel({ placementId, className = "" }: { placementId: string; className?: string }) {
  const { items, failed, retry } = useLivePayroll();
  const id = placementId.toLowerCase();
  const rows = (items ?? []).flatMap((p) =>
    p.lines.filter((l) => l.placementId.toLowerCase() === id).map((l, i) => ({ key: `${p.id}-${i}`, p, days: l.days, amount: l.amount })),
  );
  const year = todayISO().slice(0, 4);
  const paid = rows.filter((r) => r.p.status === "paid" && r.p.dueDate.startsWith(year));
  const current = rows[0] ?? null; // newest due date first (payroll_client_list order)

  return (
    <AnalyticsPanel title="Payroll" className={className}>
      {failed ? <ChartErrorState retry={retry} height={150} title="We couldn't load payroll" /> : null}
      {!failed && !items ? <ChartSkeleton height={150} label="Loading payroll" /> : null}
      {!failed && items && rows.length === 0 ? <p className={NOTE}>No payroll yet</p> : null}
      {!failed && items && current ? (
        <>
          <div className="mb-3 grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl border border-(--ap-line) px-4 py-3">
              <span className="block text-[13px] font-semibold text-(--ap-muted)">This period</span>
              <b className="block text-[22px] text-(--ap-ink) tabular-nums">{naira(current.amount)}</b>
              <span className="block truncate text-[13px] text-(--ap-muted)">
                {current.p.label} · {PAYROLL_STATUS_LABEL[current.p.shownStatus]}
              </span>
            </div>
            <div className="rounded-2xl border border-(--ap-line) px-4 py-3">
              <span className="block text-[13px] font-semibold text-(--ap-muted)">Paid this year</span>
              <b className="block text-[22px] text-(--ap-ink) tabular-nums">{naira(paid.reduce((s, r) => s + r.amount, 0))}</b>
              <span className="block text-[13px] text-(--ap-muted)">{paid.length === 1 ? "1 period" : `${paid.length} periods`}</span>
            </div>
          </div>
          <ul className="m-0 flex list-none flex-col p-0">
            {rows.map((r) => (
              <li key={r.key} className="border-t border-(--ap-line-2) first:border-t-0">
                <Link
                  href={`/client/payroll?period=${encodeURIComponent(r.p.id)}`}
                  className="grid grid-cols-[minmax(0,1fr)_auto_auto_auto] items-center gap-x-3 py-2.5 text-[14px] hover:bg-(--ap-tint-soft) max-[520px]:grid-cols-[minmax(0,1fr)_auto_auto]"
                >
                  <b className="truncate font-semibold text-(--ap-ink)">{r.p.label}</b>
                  <span className="text-(--ap-muted) max-[520px]:hidden">{r.days === null ? "—" : r.days === 1 ? "1 day worked" : `${r.days} days worked`}</span>
                  <b className="text-right text-(--ap-ink) tabular-nums">{naira(r.amount)}</b>
                  <span className="justify-self-end">
                    <PayrollChip p={r.p} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </AnalyticsPanel>
  );
}
