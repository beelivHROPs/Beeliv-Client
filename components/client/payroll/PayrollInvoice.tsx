"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "@/components/ui/toast";
import { daysBetween, fullDay, isDate, parseDate, todayISO, toISODate } from "@/lib/client/format";
import { feeLabel, naira, type PayrollPayTo, type PayrollPeriod } from "@/lib/client/payroll-live";
import { ExplainedError, errorMessage } from "@/lib/shared/error-messages";
import { PersonPhoto } from "../PersonPhoto";
import { StatusChip, type ChipTone } from "../StatusChip";
import { CopyButton } from "./CopyButton";
import { dayMonthLong } from "./PayrollDueBanner";

/** Support has no Payroll topic; "Other" is one of the eight topics client_support_create accepts. */
export const CONTACT_HREF = "/client/support?reason=Other";
const SHOW_LINES = 8;
const INVOICE_ID = "payroll-invoice";

const TONE: Record<PayrollPeriod["shownStatus"], ChipTone> = { due: "warn", overdue: "bad", reported: "info", paid: "ok" };

const onDay = (at: string) => {
  const t = Date.parse(at);
  return Number.isNaN(t) ? "" : dayMonthLong(toISODate(new Date(t)));
};
/** "1–30 November", or "28 October – 27 November" across months. */
function periodRange(p: PayrollPeriod) {
  if (!isDate(p.periodStart) || !isDate(p.periodEnd)) return "";
  const a = parseDate(p.periodStart), b = parseDate(p.periodEnd);
  if (a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()) return `${a.getDate()}–${b.getDate()} ${b.toLocaleDateString("en-GB", { month: "long" })}`;
  return `${dayMonthLong(p.periodStart)} – ${dayMonthLong(p.periodEnd)}`;
}
/** The exact amount for a bank app: digits only, no ₦ sign or commas (kobo kept if any). */
const plainAmount = (n: number) => (Math.round(n * 100) % 100 === 0 ? String(Math.round(n)) : n.toFixed(2));
const overdueDays = (p: PayrollPeriod) => p.daysLate || (isDate(p.dueDate) ? Math.max(1, daysBetween(p.dueDate, todayISO())) : 0);

/** The chip on the total card: "Due 5 Jan", "3 days overdue", "Payment reported", "Paid 4 Jan". */
function chipText(p: PayrollPeriod) {
  if (p.status === "paid") return p.paidAt ? `Paid ${onDay(p.paidAt)}` : "Paid";
  if (p.status === "reported") return "Payment reported";
  if (p.shownStatus === "overdue") {
    const n = overdueDays(p);
    return n === 1 ? "1 day overdue" : `${n} days overdue`;
  }
  return isDate(p.dueDate) ? `Due ${dayMonthLong(p.dueDate)}` : "Due";
}

/**
 * Print: only the invoice block, on A4, no sidebar / banner / buttons / Copy. Visibility (not display) so the block keeps
 * its layout while everything around it disappears.
 */
const PRINT_CSS = `
@media print {
  @page { size: A4; margin: 14mm; }
  body * { visibility: hidden !important; }
  #${INVOICE_ID}, #${INVOICE_ID} * { visibility: visible !important; }
  #${INVOICE_ID} { position: absolute; left: 0; top: 0; width: 100%; }
  #${INVOICE_ID} .no-print { display: none !important; }
  #${INVOICE_ID} a { color: inherit !important; text-decoration: none !important; }
  html, body { background: #fff !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}`;

const CARD = "ap-card min-w-0 rounded-[18px]";
const H2 = "m-0 text-[17px] font-bold text-(--ap-ink)";
const KV = "flex min-h-[50px] items-center justify-between gap-3 border-t border-(--ap-line-2) px-5 text-[14.5px]";

/**
 * The selected pay period as Beeliv's payroll invoice (design DK_CPayInvoice): left, the total and each staff member's
 * salary / allowances / deductions / pay; right, the summary and the payment details. Same figures as the phone invoice.
 */
export function PayrollInvoice({ p }: { p: PayrollPeriod }) {
  const range = periodRange(p);
  return (
    <div id={INVOICE_ID} aria-label={`Payroll invoice ${p.reference}`} className="grid grid-cols-1 items-start gap-5 min-[1101px]:grid-cols-[minmax(0,1fr)_380px]">
      <style>{PRINT_CSS}</style>
      <div className="flex min-w-0 flex-col gap-[18px]">
        <section className={`${CARD} flex flex-wrap items-end justify-between gap-4 px-6 py-[22px]`}>
          <span className="flex min-w-0 flex-col gap-1.5">
            <span className="text-[12px] font-bold tracking-[.06em] text-[#b59a5b] uppercase">{p.status === "paid" ? "Total paid" : "Total due"}</span>
            <b className="text-[44px] leading-[1.05] font-extrabold text-(--ap-ink) tabular-nums max-[767px]:text-[34px]">{naira(p.total)}</b>
            <span className="text-[14px] text-(--ap-muted)">
              Staff pay {naira(p.staffPay)} + {feeLabel(p)} {naira(p.fee)}
            </span>
            <span className="text-[14px] text-(--ap-muted)">{[p.label, range, p.reference, p.outletName || p.clientName].filter(Boolean).join(" · ")}</span>
            {p.status === "reported" ? (
              <span className="text-[13.5px] text-(--ap-muted)">You told Beeliv this was paid{p.reportedAt ? ` on ${onDay(p.reportedAt)}` : ""}. Beeliv will confirm it.</span>
            ) : null}
          </span>
          <StatusChip tone={TONE[p.shownStatus]}>{chipText(p)}</StatusChip>
        </section>
        <StaffTable key={p.id} p={p} />
      </div>
      <div className="flex min-w-0 flex-col gap-[18px]">
        <section className={`${CARD} pt-4`}>
          <h2 className={`${H2} mx-5 mb-2.5`}>Summary</h2>
          <div className={KV}><span className="text-(--ap-muted)">Staff pay ({p.staffCount})</span><b className="tabular-nums">{naira(p.staffPay)}</b></div>
          <div className={KV}><span className="text-(--ap-muted)">{feeLabel(p)}</span><b className="tabular-nums">{naira(p.fee)}</b></div>
          <div className={`${KV} min-h-[56px]`}><span className="font-extrabold">{p.status === "paid" ? "Total paid" : "Total due"}</span><b className="text-[18px] tabular-nums">{naira(p.total)}</b></div>
        </section>
        <PaymentDetails p={p} />
        {p.note ? (
          <section className={`${CARD} px-5 py-4`}>
            <h2 className={H2}>Note from Beeliv</h2>
            <p className="mt-1.5 text-[14px] text-(--ap-ink-2)">{p.note}</p>
          </section>
        ) : null}
        <p className="no-print m-0 px-1 text-[13.5px] text-(--ap-muted)">
          Questions about this invoice? <Link href={CONTACT_HREF} className="font-bold text-(--ap-violet)">Contact Beeliv</Link>
        </p>
      </div>
    </div>
  );
}

function StaffTable({ p }: { p: PayrollPeriod }) {
  const [all, setAll] = useState(false);
  const hidden = p.lines.length - SHOW_LINES;
  const th = "px-3 py-2 text-[12px] font-extrabold tracking-[.08em] text-(--ap-muted) uppercase";
  const td = "border-t border-(--ap-line-2) px-3 py-3.5 text-right text-[14.5px] tabular-nums";
  return (
    <section className={`${CARD} px-3 pt-4 pb-1.5`}>
      <h2 className={`${H2} mx-3 mb-2`}>Staff ({p.lines.length})</h2>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] border-collapse text-left">
          <thead>
            <tr>
              <th scope="col" className={th}>Staff</th>
              <th scope="col" className={`${th} text-right`}>Salary</th>
              <th scope="col" className={`${th} text-right`}>Allowances</th>
              <th scope="col" className={`${th} text-right`}>Deductions</th>
              <th scope="col" className={`${th} text-right`}>Pay</th>
            </tr>
          </thead>
          <tbody>
            {p.lines.length === 0 ? (
              <tr>
                <td colSpan={5} className="border-t border-(--ap-line-2) px-3 py-4 text-[14px] text-(--ap-muted)">No staff lines on this period.</td>
              </tr>
            ) : null}
            {p.lines.map((l, i) => {
              const folded = !all && i >= SHOW_LINES;
              const who = (
                <>
                  <PersonPhoto name={l.name} placementId={l.placementId || null} size={38} />
                  <span className="min-w-0 leading-tight">
                    <b className="block truncate text-[15px] font-bold">{l.name}</b>
                    {l.role ? <span className="block truncate text-[13.5px] font-normal text-(--ap-muted)">{l.role}</span> : null}
                  </span>
                </>
              );
              return (
                <tr key={`${l.placementId}-${i}`} className={folded ? "hidden print:table-row" : ""}>
                  <td className="border-t border-(--ap-line-2) px-3 py-3.5 text-(--ap-ink)">
                    {l.placementId ? (
                      <Link href={`/client/workforce/${encodeURIComponent(l.placementId)}`} className="flex min-w-0 items-center gap-3 hover:text-(--ap-violet)">{who}</Link>
                    ) : (
                      <span className="flex min-w-0 items-center gap-3">{who}</span>
                    )}
                  </td>
                  <td className={`${td} text-(--ap-ink-2)`}>{naira(l.salary)}</td>
                  <td className={`${td} font-bold ${l.allowances ? "text-[#17703a]" : "text-(--ap-muted)"}`}>{l.allowances ? `+${naira(l.allowances)}` : "—"}</td>
                  <td className={`${td} font-bold ${l.deductions ? "text-[#a3123a]" : "text-(--ap-muted)"}`}>{l.deductions ? `−${naira(l.deductions)}` : "—"}</td>
                  <td className={`${td} font-bold text-(--ap-ink)`}>{naira(l.amount)}</td>
                </tr>
              );
            })}
            {hidden > 0 ? (
              <tr className="no-print">
                <td colSpan={5} className="border-t border-(--ap-line-2) px-3 py-2">
                  <button type="button" onClick={() => setAll((v) => !v)} aria-expanded={all} className="min-h-9 text-[14px] font-bold text-(--ap-violet)">
                    {all ? "Show fewer" : `Show ${hidden} more`}
                  </button>
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      <p className="mx-3 mt-2.5 mb-2 text-[13.5px] text-(--ap-muted)">Pay is each person&apos;s salary plus allowances, minus deductions. The service fee is worked out on that pay.</p>
    </section>
  );
}

/** The Beeliv account set by the Head of Operations (payroll-account-cancel.sql), each value copyable while due. */
function PaymentDetails({ p }: { p: PayrollPeriod }) {
  const t: PayrollPayTo | null = p.payTo;
  // Nothing left to pay (paid, or already reported as paid): the details stay readable, with nothing to copy.
  const payable = p.status === "due";
  return (
    <section aria-label="Payment details" className={`${CARD} pt-4`}>
      <h2 className={`${H2} mx-5 mb-2.5`}>Payment details</h2>
      {t ? (
        <>
          <div className={KV}><span className="text-(--ap-muted)">Bank</span><b className="text-right">{t.bankName}</b></div>
          <div className={KV}><span className="text-(--ap-muted)">Account name</span><b className="min-w-0 truncate text-right">{t.accountName}</b></div>
          <div className={KV}>
            <span className="text-(--ap-muted)">Account number</span>
            <span className="flex items-center gap-2"><b className="tracking-wide tabular-nums">{t.accountNumber}</b>{payable ? <CopyButton value={t.accountNumber} what="Account number" /> : null}</span>
          </div>
          <div className={KV}>
            <span className="text-(--ap-muted)">Amount</span>
            <span className="flex items-center gap-2"><b className="tabular-nums">{naira(p.total)}</b>{payable ? <CopyButton value={plainAmount(p.total)} what="Amount" /> : null}</span>
          </div>
          <div className={KV}>
            <span className="text-(--ap-muted)">Narration</span>
            <span className="flex min-w-0 items-center gap-2"><b className="truncate tabular-nums">{p.reference}</b>{payable ? <CopyButton value={p.reference} what="Narration" /> : null}</span>
          </div>
          {payable ? <p className="m-0 px-5 pt-3 pb-4 text-[13.5px] text-(--ap-muted)">Use the invoice number as the transfer narration.</p> : <div className="h-2" />}
        </>
      ) : (
        <p className="m-0 border-t border-(--ap-line-2) px-5 py-4 text-[14px] text-(--ap-muted)">Beeliv will add the payment account soon.</p>
      )}
    </section>
  );
}

/** Top-right buttons beside the page title: Download PDF (window.print with the print stylesheet above) and I've paid. */
export function InvoiceActions({
  p,
  report: reportPaid,
  onReported,
  onStale,
}: {
  p: PayrollPeriod;
  report: (p: PayrollPeriod) => Promise<PayrollPeriod>;
  onReported: (p: PayrollPeriod) => void;
  onStale: () => void;
}) {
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
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <button type="button" onClick={() => window.print()} className="ap-btn ap-btn-s h-12 rounded-full px-5 text-[15px]">
        Download PDF
      </button>
      {p.status === "due" ? (
        <button
          type="button"
          onClick={report}
          disabled={busy}
          title={isDate(p.dueDate) ? `Due ${fullDay(p.dueDate).replace(",", "")}. Tells Beeliv to confirm it; it does not make a payment.` : undefined}
          className="ap-btn ap-btn-p h-12 rounded-full px-[22px] text-[15px] text-white! disabled:opacity-60"
        >
          {busy ? "Telling Beeliv..." : "I've paid this invoice"}
        </button>
      ) : null}
    </div>
  );
}
