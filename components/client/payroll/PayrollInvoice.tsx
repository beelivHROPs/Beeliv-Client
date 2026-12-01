"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Download } from "@/components/applicant/icons";
import { toast } from "@/components/ui/toast";
import { daysBetween, fullDay, isDate, parseDate, todayISO, toISODate } from "@/lib/client/format";
import { naira, type PayrollPayTo, type PayrollPeriod } from "@/lib/client/payroll-live";
import { ExplainedError, errorMessage } from "@/lib/shared/error-messages";
import { PersonPhoto } from "../PersonPhoto";
import { StatusChip, type ChipTone } from "../StatusChip";
import { CopyButton } from "./CopyButton";
import { dayMonthLong } from "./PayrollDueBanner";

/** Support has no Payroll topic; "Other" is one of the eight topics client_support_create accepts. */
export const CONTACT_HREF = "/client/support?reason=Other";
const SHOW_LINES = 8;
const INVOICE_ID = "payroll-invoice";

const TONE: Record<PayrollPeriod["shownStatus"], ChipTone> = { due: "info", overdue: "bad", reported: "warn", paid: "ok" };
const LABEL: Record<PayrollPeriod["shownStatus"], string> = { due: "Due", overdue: "Overdue", reported: "Payment reported", paid: "Paid" };

const onDay = (at: string) => {
  const t = Date.parse(at);
  return Number.isNaN(t) ? "" : dayMonthLong(toISODate(new Date(t)));
};
/** "28 Nov 2026" for the invoice header. */
const shortDate = (d: string) => (isDate(d) ? parseDate(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "");
/** "1–30 November", or "28 October – 27 November" across months. */
function periodRange(p: PayrollPeriod) {
  if (!isDate(p.periodStart) || !isDate(p.periodEnd)) return "";
  const a = parseDate(p.periodStart), b = parseDate(p.periodEnd);
  if (a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()) return `${a.getDate()}–${b.getDate()} ${b.toLocaleDateString("en-GB", { month: "long" })}`;
  return `${dayMonthLong(p.periodStart)} – ${dayMonthLong(p.periodEnd)}`;
}
/** The exact amount for a bank app: digits only, no ₦ sign or commas (kobo kept if any). */
const plainAmount = (n: number) => (Math.round(n * 100) % 100 === 0 ? String(Math.round(n)) : n.toFixed(2));
const issuedAt = (p: PayrollPeriod) => p.history.find((e) => e.action === "sent")?.at ?? "";
const overdueDays = (p: PayrollPeriod) => p.daysLate || (isDate(p.dueDate) ? Math.max(1, daysBetween(p.dueDate, todayISO())) : 0);

/**
 * Print: only the invoice card, on A4, no sidebar / banner / action panel / Copy buttons. Visibility (not display) so the
 * card keeps its layout while everything around it disappears.
 */
const PRINT_CSS = `
@media print {
  @page { size: A4; margin: 14mm; }
  body * { visibility: hidden !important; }
  #${INVOICE_ID}, #${INVOICE_ID} * { visibility: visible !important; }
  #${INVOICE_ID} { position: absolute; left: 0; top: 0; width: 100%; box-shadow: none !important; border: 0 !important; padding: 0 !important; }
  #${INVOICE_ID} .no-print { display: none !important; }
  #${INVOICE_ID} a { color: inherit !important; text-decoration: none !important; }
  html, body { background: #fff !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}`;

const label = "block text-[12px] font-bold tracking-wide text-(--ap-muted) uppercase";

/** The selected pay period as one invoice-style document (Beeliv's payroll invoice to the client). */
export function PayrollInvoice({ p }: { p: PayrollPeriod }) {
  const issued = issuedAt(p);
  const range = periodRange(p);
  return (
    <article id={INVOICE_ID} aria-label={`Payroll invoice ${p.reference}`} className="ap-card flex min-w-0 flex-col gap-6 rounded-[20px] p-5 min-[768px]:p-8">
      <style>{PRINT_CSS}</style>

      {/* 1. Header */}
      <header className="flex flex-wrap items-start justify-between gap-5 border-b border-(--ap-line-2) pb-6">
        <div className="flex items-center gap-3">
          <Image src="/images/beeliv-logo-black.png" alt="Beeliv Hospitality" width={517} height={540} className="h-[46px] w-auto" />
          <div className="leading-tight">
            <b className="block text-[20px] font-extrabold tracking-[-.01em] text-(--ap-ink)">Payroll invoice</b>
            <span className="block text-[13px] text-(--ap-muted)">Beeliv Hospitality</span>
          </div>
        </div>
        <dl className="m-0 grid grid-cols-[auto_auto] items-center gap-x-4 gap-y-1.5 text-[14px] max-[520px]:w-full max-[520px]:grid-cols-[auto_minmax(0,1fr)]">
          <dt className="text-(--ap-muted)">Invoice no.</dt>
          <dd className="m-0 flex items-center justify-end gap-2 max-[520px]:justify-start">
            <b className="text-(--ap-ink) tabular-nums">{p.reference}</b>
          </dd>
          {issued ? (
            <>
              <dt className="text-(--ap-muted)">Issued</dt>
              <dd className="m-0 text-right font-semibold text-(--ap-ink) max-[520px]:text-left">{shortDate(toISODate(new Date(issued)))}</dd>
            </>
          ) : null}
          {isDate(p.dueDate) ? (
            <>
              <dt className="text-(--ap-muted)">Due</dt>
              <dd className="m-0 text-right font-semibold text-(--ap-ink) max-[520px]:text-left">{shortDate(p.dueDate)}</dd>
            </>
          ) : null}
          <dt className="text-(--ap-muted)">Status</dt>
          <dd className="m-0 flex justify-end max-[520px]:justify-start">
            <StatusChip tone={TONE[p.shownStatus]}>{LABEL[p.shownStatus]}</StatusChip>
          </dd>
        </dl>
      </header>

      {/* 2. Bill to / From  3. Period */}
      <div className="grid grid-cols-2 gap-5 max-[520px]:grid-cols-1">
        <div>
          <span className={label}>Bill to</span>
          <b className="mt-1 block text-[15px] text-(--ap-ink)">{p.clientName || "Your business"}</b>
          <span className="block text-[14px] text-(--ap-ink-2)">{p.outletName || "All outlets"}</span>
        </div>
        <div>
          <span className={label}>From</span>
          <b className="mt-1 block text-[15px] text-(--ap-ink)">Beeliv Hospitality</b>
          <span className="block text-[14px] text-(--ap-ink-2)">Abuja</span>
        </div>
      </div>
      <div className="rounded-xl bg-(--ap-tint-soft) px-4 py-3">
        <span className={label}>Period</span>
        <b className="mt-0.5 block text-[15px] text-(--ap-ink)">{[p.label, range].filter(Boolean).join(" · ")}</b>
      </div>

      {/* 4. Line items */}
      <Lines key={p.id} p={p} />

      {/* 5. Payment details */}
      <PaymentDetails p={p} />

      {/* 6. Note */}
      {p.note ? (
        <section aria-label="Note from Beeliv">
          <span className={label}>Note from Beeliv</span>
          <p className="mt-1 text-[14px] text-(--ap-ink-2)">{p.note}</p>
        </section>
      ) : null}
    </article>
  );
}

function Lines({ p }: { p: PayrollPeriod }) {
  const [all, setAll] = useState(false);
  const hidden = p.lines.length - SHOW_LINES;
  const th = "pb-2 text-[12px] font-bold tracking-wide text-(--ap-muted) uppercase";
  const sumRow = "border-t border-(--ap-line-2)";
  return (
    <table className="w-full border-collapse text-left">
      <thead>
        <tr className="border-b border-(--ap-line)">
          <th scope="col" className={th}>Staff</th>
          <th scope="col" className={`${th} w-[80px] text-right max-[520px]:hidden`}>Days worked</th>
          <th scope="col" className={`${th} w-[140px] text-right`}>Amount</th>
        </tr>
      </thead>
      <tbody>
        {p.lines.length === 0 ? (
          <tr>
            <td colSpan={3} className="py-3 text-[14px] text-(--ap-muted)">No staff lines on this period.</td>
          </tr>
        ) : null}
        {p.lines.map((l, i) => {
          const folded = !all && i >= SHOW_LINES;
          const who = (
            <>
              <PersonPhoto name={l.name} placementId={l.placementId || null} size={32} />
              <span className="min-w-0 leading-tight">
                <b className="block truncate text-[14.5px] font-semibold">{l.name}</b>
                <span className="block truncate text-[13px] font-normal text-(--ap-muted)">
                  {l.role}
                  <span className="min-[521px]:hidden">{l.days !== null ? ` · ${l.days} ${l.days === 1 ? "day" : "days"} worked` : ""}</span>
                </span>
              </span>
            </>
          );
          return (
            <tr key={`${l.placementId}-${i}`} className={`border-t border-(--ap-line-2) first:border-t-0 ${folded ? "hidden print:table-row" : ""}`}>
              <td className="py-2.5 pr-3 text-(--ap-ink)">
                {l.placementId ? (
                  <Link href={`/client/workforce/${encodeURIComponent(l.placementId)}`} className="flex min-w-0 items-center gap-3 hover:text-(--ap-violet)">
                    {who}
                  </Link>
                ) : (
                  <span className="flex min-w-0 items-center gap-3">{who}</span>
                )}
              </td>
              <td className="py-2.5 text-right text-[14.5px] text-(--ap-ink-2) tabular-nums max-[520px]:hidden">{l.days ?? "–"}</td>
              <td className="py-2.5 text-right text-[14.5px] font-semibold text-(--ap-ink) tabular-nums">{naira(l.amount)}</td>
            </tr>
          );
        })}
        {hidden > 0 ? (
          <tr className={`no-print ${sumRow}`}>
            <td colSpan={3} className="py-2">
              <button type="button" onClick={() => setAll((v) => !v)} aria-expanded={all} className="min-h-9 text-[14px] font-bold text-(--ap-violet)">
                {all ? "Show fewer" : `Show ${hidden} more`}
              </button>
            </td>
          </tr>
        ) : null}
      </tbody>
      <tfoot>
        <tr className="border-t-2 border-(--ap-line)">
          <td className="pt-3 pb-1.5 text-[14.5px] text-(--ap-ink-2)">Subtotal (staff pay)</td>
          <td className="max-[520px]:hidden" />
          <td className="pt-3 pb-1.5 text-right text-[14.5px] font-semibold text-(--ap-ink) tabular-nums">{naira(p.staffPay)}</td>
        </tr>
        <tr>
          <td className="py-1.5 text-[14.5px] text-(--ap-ink-2)">Beeliv service fee</td>
          <td className="max-[520px]:hidden" />
          <td className="py-1.5 text-right text-[14.5px] font-semibold text-(--ap-ink) tabular-nums">{naira(p.fee)}</td>
        </tr>
        <tr className={sumRow}>
          <td className="pt-3 text-[17px] font-extrabold text-(--ap-ink)">Total due</td>
          <td className="max-[520px]:hidden" />
          <td className="pt-3 text-right text-[22px] font-extrabold tracking-[-.01em] text-(--ap-ink) tabular-nums">{naira(p.total)}</td>
        </tr>
      </tfoot>
    </table>
  );
}

/** Invoice footer: the Beeliv account set by the Head of Operations (payroll-account-cancel.sql), each value copyable. */
function PaymentDetails({ p }: { p: PayrollPeriod }) {
  const t: PayrollPayTo | null = p.payTo;
  // Nothing left to pay (paid, or already reported as paid): the details stay readable, with nothing to copy.
  const payable = p.status === "due";
  const row = "flex items-center justify-between gap-3 border-t border-(--ap-line-2) py-2.5 text-[14px] first:border-t-0";
  return (
    <section aria-label="Payment details" className="rounded-2xl border border-(--ap-line) px-4 py-3 min-[768px]:px-5">
      <span className={label}>Payment details</span>
      {t ? (
        <>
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
                {payable ? <CopyButton value={t.accountNumber} what="Account number" /> : null}
              </dd>
            </div>
            <div className={row}>
              <dt className="text-(--ap-muted)">Amount</dt>
              <dd className="m-0 flex items-center gap-2">
                <b className="text-[15px] text-(--ap-ink) tabular-nums">{naira(p.total)}</b>
                {payable ? <CopyButton value={plainAmount(p.total)} what="Amount" /> : null}
              </dd>
            </div>
            <div className={row}>
              <dt className="text-(--ap-muted)">Narration / reference</dt>
              <dd className="m-0 flex min-w-0 items-center gap-2">
                <b className="truncate text-[15px] text-(--ap-ink) tabular-nums">{p.reference}</b>
              </dd>
            </div>
          </dl>
          {payable ? <p className="mt-1 text-[13px] text-(--ap-muted)">Use the invoice number as the transfer narration.</p> : null}
        </>
      ) : (
        <p className="mt-1.5 text-[14px] text-(--ap-muted)">Beeliv will add the payment account soon.</p>
      )}
    </section>
  );
}

/** Right-hand panel: total, due line, I've paid, Contact Beeliv, Download PDF (window.print with the print stylesheet above). */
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

  let due: { text: string; cls: string } | null = null;
  if (p.status === "paid") due = { text: p.paidAt ? `Paid on ${onDay(p.paidAt)}` : "Paid", cls: "text-(--ap-ok)" };
  else if (p.shownStatus === "overdue") {
    const n = overdueDays(p);
    due = { text: n === 1 ? "1 day overdue" : `${n} days overdue`, cls: "text-(--ap-rose)" };
  } else if (isDate(p.dueDate)) due = { text: `Due ${fullDay(p.dueDate).replace(",", "")}`, cls: "text-(--ap-ink-2)" };

  return (
    <aside aria-label="Pay this invoice" className="ap-card flex min-w-0 flex-col gap-1.5 rounded-[20px] p-5 min-[768px]:p-6 min-[1101px]:sticky min-[1101px]:top-4">
      <span className={label}>Total due</span>
      <b className="block text-[36px] leading-tight font-extrabold tracking-[-.02em] text-(--ap-ink) tabular-nums max-[767px]:text-[32px]">{naira(p.total)}</b>
      {due ? <p className={`text-[15px] font-bold ${due.cls}`}>{due.text}</p> : null}
      {p.status === "reported" ? (
        <p className="mt-1 text-[13px] text-(--ap-muted)">
          You told Beeliv this was paid{p.reportedAt ? ` on ${onDay(p.reportedAt)}` : ""}. Beeliv will confirm it.
        </p>
      ) : null}
      <div className="mt-3 flex flex-col gap-2.5">
        {p.status === "due" ? (
          <button type="button" onClick={report} disabled={busy} className="ap-btn ap-btn-p h-12 w-full justify-between rounded-full pr-1.5 pl-5 text-[14px] text-white! disabled:opacity-60">
            {busy ? "Telling Beeliv..." : "I've paid"}
            <span aria-hidden="true" className="flex size-9 items-center justify-center rounded-full bg-white/20">
              <ArrowRight className="size-4" />
            </span>
          </button>
        ) : null}
        <Link href={CONTACT_HREF} className="ap-btn ap-btn-s h-12 w-full rounded-full px-5 text-[14px]">
          Contact Beeliv
        </Link>
        <button type="button" onClick={() => window.print()} className="ap-btn ap-btn-s h-12 w-full gap-2 rounded-full px-5 text-[14px]">
          <Download className="size-4" aria-hidden="true" />
          Download PDF
        </button>
      </div>
      {p.status === "due" ? (
        <p className="mt-2 text-[13px] text-(--ap-muted)">Tapping &quot;I&apos;ve paid&quot; tells Beeliv to confirm it. It does not make a payment.</p>
      ) : null}
    </aside>
  );
}
