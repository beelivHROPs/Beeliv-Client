"use client";

/**
 * One other pay period, opened from its row on the Payroll page: a short summary in a side panel (bottom sheet on phones),
 * with "View full invoice" as the way to the full document. Read-only.
 */
import { useEffect, type ReactNode } from "react";
import { X } from "@/components/applicant/icons";
import { isDate } from "@/lib/client/format";
import { naira, PAYROLL_STATUS_LABEL, type PayrollPeriod } from "@/lib/client/payroll-live";
import { StatusChip, type ChipTone } from "../StatusChip";
import { dayMonthLong } from "./PayrollDueBanner";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-t border-(--ap-line-2) py-3 first:border-t-0">
      <span className="text-[13px] font-semibold text-(--ap-muted)">{label}</span>
      <span className="text-right text-[15px] font-semibold text-(--ap-ink) tabular-nums">{children}</span>
    </div>
  );
}

const day = (v: string) => (isDate(v.slice(0, 10)) ? dayMonthLong(v.slice(0, 10)) : "");

export function PeriodSheet({ p, tone, onClose, onView }: { p: PayrollPeriod; tone: ChipTone; onClose: () => void; onView: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={`Payroll for ${p.label}`}>
      <button type="button" aria-label="Close details" onClick={onClose} className="absolute inset-0 bg-black/40" />
      <div className="absolute inset-y-0 right-0 flex w-[min(400px,100vw)] flex-col bg-(--ap-surface) text-(--ap-ink) shadow-2xl max-[767px]:inset-x-0 max-[767px]:top-auto max-[767px]:max-h-[85dvh] max-[767px]:w-full max-[767px]:rounded-t-[22px] max-[767px]:pb-[env(safe-area-inset-bottom,0px)]">
        <div className="flex items-center justify-between border-b border-(--ap-line) px-5 py-3">
          <h2 className="m-0 text-[17px] font-extrabold">Payroll details</h2>
          <button type="button" autoFocus onClick={onClose} className="inline-flex size-11 items-center justify-center rounded-xl hover:bg-(--ap-line-2)" aria-label="Close details">
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          <div className="rounded-2xl bg-(--ap-tint-soft) p-4">
            <StatusChip tone={tone}>{PAYROLL_STATUS_LABEL[p.shownStatus]}</StatusChip>
            <b className="mt-2 block text-[26px] leading-tight font-extrabold tabular-nums">{naira(p.total)}</b>
            <span className="text-[14px] text-(--ap-ink-2)">{p.label}</span>
          </div>
          <div className="mt-3">
            <Field label="Invoice no.">{p.reference}</Field>
            <Field label="Outlet">{p.outletName || "All outlets"}</Field>
            <Field label="Staff">{p.staffCount}</Field>
            <Field label="Staff pay">{naira(p.staffPay)}</Field>
            <Field label="Beeliv service fee">{naira(p.fee)}</Field>
            <Field label="Due">{day(p.dueDate) || "Not set"}</Field>
            {p.status === "paid" && day(p.paidAt) ? <Field label="Paid">{day(p.paidAt)}</Field> : null}
          </div>
          <button type="button" onClick={onView} className="ap-btn ap-btn-p mt-4 w-full justify-center">
            View full invoice
          </button>
        </div>
      </div>
    </div>
  );
}
