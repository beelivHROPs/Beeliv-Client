"use client";

import Link from "next/link";
import { CircleAlert, Clock3 } from "@/components/applicant/icons";
import { daysBetween, fullDay, isDate, parseDate, todayISO } from "@/lib/client/format";
import { naira, type PayrollPeriod } from "@/lib/client/payroll-live";

/** "28 November". */
export const dayMonthLong = (d: string) => (isDate(d) ? parseDate(d).toLocaleDateString("en-GB", { day: "numeric", month: "long" }) : d);

/**
 * The one period that needs a banner: the oldest overdue one, else the soonest due within 3 days. Only periods still
 * waiting for payment (status "due"); once the client has tapped "I've paid" there is nothing to remind them of.
 */
export function urgentPeriod(items: PayrollPeriod[]): PayrollPeriod | null {
  const today = todayISO();
  const open = items.filter((p) => p.status === "due" && isDate(p.dueDate)).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  return open.find((p) => p.shownStatus === "overdue") ?? open.find((p) => daysBetween(today, p.dueDate) <= 3) ?? null;
}

/** Amber "₦X is due on Friday, 5 December" or red "Overdue: ₦X was due on 28 November" (payroll preview board, section 3). */
export function PayrollDueBanner({ p, link = true }: { p: PayrollPeriod; link?: boolean }) {
  const over = p.shownStatus === "overdue";
  const Icon = over ? CircleAlert : Clock3;
  const whose = p.outletName || p.clientName;
  return (
    <section
      aria-label="Payroll reminder"
      className={`flex items-center gap-3.5 rounded-[18px] border px-4 py-3.5 max-[520px]:flex-wrap ${over ? "border-(--ap-line) bg-(--ap-rose-bg)" : "border-(--ap-line) bg-(--ap-warn-bg)"}`}
    >
      <span aria-hidden="true" className={`flex size-10 shrink-0 items-center justify-center rounded-full bg-(--ap-surface) ${over ? "text-(--ap-rose)" : "text-(--ap-warn)"}`}>
        <Icon className="size-5" />
      </span>
      <div className="min-w-0 flex-1 leading-snug">
        <b className="block text-[15px] text-(--ap-ink)">
          {over ? `Overdue: ${naira(p.total)} was due on ${dayMonthLong(p.dueDate)}` : `${naira(p.total)} is due on ${fullDay(p.dueDate)}`}
        </b>
        <span className="block text-[13px] text-(--ap-muted)">
          {p.label} payroll{whose ? ` for ${whose}` : ""}.
        </span>
      </div>
      {link ? (
        <Link href={`/client/payroll?period=${encodeURIComponent(p.id)}`} className="ap-btn ap-btn-s ap-btn-sm shrink-0">
          View payroll
        </Link>
      ) : null}
    </section>
  );
}
