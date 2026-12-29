"use client";

/**
 * Client Payroll on phones (design sheets PC_Payroll, PC_Period, PC_Invoice). The list: a wine card for the period that
 * needs paying, then every pay period as a row. A period opens as its own invoice page (?period=id, never a drawer):
 * total, payment details with Copy, summary, each staff member's pay, "I've paid this invoice". Same data and actions as
 * the desktop page (useLivePayroll): live reads real periods; localhost reads the sample periods.
 */
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { PtBell, PtChip, PtIcon, type PtTone } from "@/components/talent-phone/kit";
import { toast } from "@/components/ui/toast";
import { daysBetween, isDate, parseDate, todayISO, toISODate } from "@/lib/client/format";
import { useOutletScope } from "@/lib/client/outlet";
import { feeLabel, naira, payrollInScope, type PayrollPeriod, type PayrollShownStatus } from "@/lib/client/payroll-live";
import { ExplainedError, errorMessage } from "@/lib/shared/error-messages";
import { PersonPhoto } from "../PersonPhoto";
import { CONTACT_HREF } from "../payroll/PayrollInvoice";
import { dayMonthLong, urgentPeriod } from "../payroll/PayrollDueBanner";
import { useLivePayroll } from "../payroll/useLivePayroll";

const CHIP: Record<PayrollShownStatus, { tone: PtTone; label: string }> = {
  due: { tone: "wn", label: "Not paid yet" },
  overdue: { tone: "ro", label: "Overdue" },
  reported: { tone: "in", label: "Payment reported" },
  paid: { tone: "ok", label: "Paid" },
};
const TILE: Record<PayrollShownStatus, [string, string]> = { due: ["#f5ecd8", "#7a5d1e"], overdue: ["#ffe1e5", "#8a0f1e"], reported: ["#f3e2eb", "#6f294f"], paid: ["#dcf1e4", "#1d6b3f"] };
const cash = <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="6" width="18" height="12" rx="2" /><circle cx="12" cy="12" r="2.5" /></svg>;
const download = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5" /><path d="M5 19h14" /></svg>;

const onDay = (at: string) => {
  const t = Date.parse(at);
  return Number.isNaN(t) ? "" : dayMonthLong(toISODate(new Date(t)));
};
const shortDay = (d: string) => (isDate(d) ? parseDate(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "");
const plainAmount = (n: number) => (Math.round(n * 100) % 100 === 0 ? String(Math.round(n)) : n.toFixed(2));
const staffWord = (n: number) => `${n} staff`;
function periodRange(p: PayrollPeriod) {
  if (!isDate(p.periodStart) || !isDate(p.periodEnd)) return "";
  const a = parseDate(p.periodStart), b = parseDate(p.periodEnd);
  if (a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()) return `${a.getDate()}–${b.getDate()} ${b.toLocaleDateString("en-GB", { month: "long" })}`;
  return `${dayMonthLong(p.periodStart)} – ${dayMonthLong(p.periodEnd)}`;
}
/** "Due 15 Dec", "3 days overdue", "Paid 2 Dec", "Reported 1 Dec". */
function dueLine(p: PayrollPeriod) {
  if (p.status === "paid") return p.paidAt ? `Paid ${onDay(p.paidAt)}` : "Paid";
  if (p.status === "reported") return p.reportedAt ? `Reported ${onDay(p.reportedAt)}` : "Payment reported";
  if (p.shownStatus === "overdue") {
    const n = p.daysLate || (isDate(p.dueDate) ? Math.max(1, daysBetween(p.dueDate, todayISO())) : 0);
    return n === 1 ? "1 day overdue" : `${n} days overdue`;
  }
  return isDate(p.dueDate) ? `Due ${shortDay(p.dueDate)}` : "Due";
}

const Hint = ({ children }: { children: ReactNode }) => <p className="m-0 px-1 text-[13px] leading-[1.45] text-(--pt-muted)">{children}</p>;
const Cap = ({ children }: { children: ReactNode }) => <h2 className="m-0 -mb-1.5 px-1 text-[12px] font-bold tracking-[.06em] text-(--pt-muted) uppercase">{children}</h2>;

export function PcPayroll() {
  const { items: all, failed, retry, replace, report } = useLivePayroll();
  const scope = useOutletScope();
  const items = useMemo(() => (all ?? []).filter((p) => payrollInScope(p, scope)), [all, scope]);
  const id = useSearchParams().get("period");
  const open = (pid: string | null) => {
    window.history.pushState(null, "", pid ? `/client/payroll?period=${encodeURIComponent(pid)}` : "/client/payroll");
    window.scrollTo({ top: 0 });
  };
  const opened = id ? items.find((p) => p.id === id) : undefined;
  if (opened) return <Invoice p={opened} back={() => open(null)} report={report} onReported={replace} onStale={retry} />;

  const hero = urgentPeriod(items) ?? items.find((p) => p.status === "due") ?? null;
  return (
    <div className="pt">
      <div className="pt-top">
        <Link href="/client/more" className="pt-rb" aria-label="Back">{PtIcon.back(18)}</Link>
        <div className="pt-tt">Payroll</div>
        <PtBell />
      </div>
      <div className="pt-body" style={{ gap: 14 }}>
        {failed ? (
          <p className="pt-card m-0 px-4 py-5 text-center text-[14px] text-(--pt-muted)">
            We couldn&apos;t load your payroll. <button type="button" className="font-bold text-(--pt-violet)" onClick={retry}>Try again</button>
          </p>
        ) : all === null ? (
          <>
            <div className="h-[170px] animate-pulse rounded-3xl bg-[#f3e2eb]" aria-busy="true" aria-label="Loading payroll" />
            <div className="pt-card h-[216px] animate-pulse" />
          </>
        ) : items.length === 0 ? (
          <p className="pt-card m-0 px-4 py-6 text-center text-[14px] text-(--pt-muted)">No pay periods yet. Beeliv sends each period here when it is ready.</p>
        ) : (
          <>
            {hero ? (
              <div className="relative overflow-hidden rounded-3xl p-[18px] text-white" style={{ background: hero.shownStatus === "overdue" ? "#8a0f1e" : "#6f294f" }}>
                <span aria-hidden="true" className="absolute -top-10 -right-10 size-[150px] rounded-full border-[1.5px] border-[rgba(214,190,130,.45)]" />
                <div className="text-[12px] font-bold tracking-[.07em] text-[#e9d7a6] uppercase">{dueLine(hero)} · {hero.label}</div>
                <b className="mt-1.5 block text-[32px] tracking-[-.01em] tabular-nums">{naira(hero.total)}</b>
                <span className="block text-[14px] opacity-90">{[staffWord(hero.staffCount), hero.outletName, hero.reference].filter(Boolean).join(" · ")}</span>
                <button type="button" onClick={() => open(hero.id)} className="mt-3.5 inline-flex h-11 items-center gap-1.5 rounded-full bg-white px-5 text-[14.5px] font-bold text-[#6f294f]">
                  View invoice {PtIcon.chev(16)}
                </button>
              </div>
            ) : null}
            <section className="flex flex-col gap-1.5">
              <h2 className="pt-h2">Pay periods</h2>
              <div className="pt-card overflow-hidden">
                {items.map((p) => (
                  <button key={p.id} type="button" onClick={() => open(p.id)} className="pt-row w-full border-x-0 border-b-0 bg-transparent text-left">
                    <span className="pt-ic" style={{ background: TILE[p.shownStatus][0], color: TILE[p.shownStatus][1] }}>{cash}</span>
                    <span className="min-w-0 flex-1">
                      <span className="pt-nm">{p.label}</span>
                      <span className="pt-sub">{[naira(p.total), staffWord(p.staffCount), p.outletName].filter(Boolean).join(" · ")}</span>
                    </span>
                    <PtChip tone={CHIP[p.shownStatus].tone}>{CHIP[p.shownStatus].label}</PtChip>
                  </button>
                ))}
              </div>
            </section>
            <Hint>Tap a period to see its invoice, copy the payment details and tell Beeliv once you&apos;ve paid.</Hint>
          </>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ Invoice */

const SHOW = 8;
const PRINT = `@media print{@page{size:A4;margin:14mm}body *{visibility:hidden!important}#pc-invoice,#pc-invoice *{visibility:visible!important}#pc-invoice{position:absolute;left:0;top:0;width:100%}#pc-invoice .no-print{display:none!important}html,body{background:#fff!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}}`;

function Copy({ value, what }: { value: string; what: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      aria-label={`Copy ${what.toLowerCase()}`}
      className="no-print ml-2 inline-flex h-7 flex-none items-center rounded-full bg-[#f3e2eb] px-2.5 text-[12.5px] font-bold text-[#6f294f]"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          toast.add({ title: `${what} copied`, type: "success" });
          setDone(true);
          window.setTimeout(() => setDone(false), 1800);
        } catch {
          toast.add({ title: "Couldn't copy, select the text instead", type: "error" });
        }
      }}
    >
      {done ? "Copied" : "Copy"}
    </button>
  );
}

function Invoice({ p, back, report: reportPaid, onReported, onStale }: { p: PayrollPeriod; back: () => void; report: (p: PayrollPeriod) => Promise<PayrollPeriod>; onReported: (p: PayrollPeriod) => void; onStale: () => void }) {
  const [busy, setBusy] = useState(false);
  const [all, setAll] = useState(false);
  const payable = p.status === "due";
  const t = p.payTo;
  const lines = all ? p.lines : p.lines.slice(0, SHOW);
  const range = periodRange(p);

  async function paid() {
    if (busy) return;
    setBusy(true);
    try {
      onReported(await reportPaid(p));
      toast.add({ title: "Beeliv has been told", type: "success" });
    } catch (err) {
      toast.add({ title: errorMessage(err, "We couldn't tell Beeliv"), type: "error" });
      if (err instanceof ExplainedError && ["stale", "invalid_transition", "not_found"].includes(err.code)) onStale();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pt">
      <style>{PRINT}</style>
      <div className="pt-top">
        <button type="button" className="pt-rb" aria-label="Back" onClick={back}>{PtIcon.back(18)}</button>
        <div className="pt-tt">Invoice</div>
        <button type="button" className="pt-rb" aria-label="Download PDF" onClick={() => window.print()}>{download}</button>
      </div>
      <div id="pc-invoice" className="pt-body" style={{ gap: 14, paddingBottom: payable ? 130 : undefined }}>
        <div className="pt-card p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-bold tracking-[.06em] text-[#b59a5b] uppercase">{p.status === "paid" ? "Total paid" : "Total due"}</span>
            <PtChip tone={CHIP[p.shownStatus].tone}>{p.status === "due" && p.shownStatus === "due" ? dueLine(p) : CHIP[p.shownStatus].label}</PtChip>
          </div>
          <b className="mt-1 block text-[30px] tabular-nums">{naira(p.total)}</b>
          <span className="pt-sub">{[p.reference, p.label, p.outletName].filter(Boolean).join(" · ")}</span>
          {p.status === "reported" ? <p className="m-0 mt-2 text-[13.5px] text-(--pt-muted)">You told Beeliv this was paid{p.reportedAt ? ` on ${onDay(p.reportedAt)}` : ""}. Beeliv will confirm it.</p> : null}
          {p.shownStatus === "overdue" ? <p className="m-0 mt-2 text-[13.5px] font-bold text-[#b4233c]">{dueLine(p)}</p> : null}
        </div>

        <Cap>Summary</Cap>
        <div className="pt-card overflow-hidden">
          {range ? <div className="pt-kv"><span>Period</span><b>{range}</b></div> : null}
          {p.status === "paid" && p.paidAt ? <div className="pt-kv"><span>Paid</span><b>{onDay(p.paidAt)}</b></div> : null}
          <div className="pt-kv"><span>Staff pay ({p.staffCount})</span><b className="tabular-nums">{naira(p.staffPay)}</b></div>
          <div className="pt-kv"><span>{feeLabel(p)}</span><b className="tabular-nums">{naira(p.fee)}</b></div>
          <div className="pt-kv"><span className="font-bold text-(--pt-ink)!">{p.status === "paid" ? "Total paid" : "Total due"}</span><b className="text-[16px]! tabular-nums">{naira(p.total)}</b></div>
        </div>

        <Cap>Staff</Cap>
        {p.lines.length ? (
          <div className="pt-card overflow-hidden">
            {lines.map((l, i) => {
              const inner = (
                <>
                  <PersonPhoto pt name={l.name} placementId={l.placementId || null} size={40} />
                  <span className="min-w-0 flex-1">
                    <span className="pt-nm">{l.name}</span>
                    {l.role ? <span className="pt-sub">{l.role}</span> : null}
                    <span className="pt-sub mt-0.5 whitespace-normal!">
                      <span className="whitespace-nowrap">Salary {naira(l.salary)}</span>
                      {l.allowances ? <> · <b className="whitespace-nowrap text-[#17703a]">+{naira(l.allowances)}</b></> : null}
                      {l.deductions ? <> · <b className="whitespace-nowrap text-[#a3123a]">−{naira(l.deductions)}</b></> : null}
                    </span>
                  </span>
                  <b className="flex-none text-[15px] tabular-nums">{naira(l.amount)}</b>
                </>
              );
              return l.placementId ? (
                <Link key={`${l.placementId}-${i}`} href={`/client/workforce/${encodeURIComponent(l.placementId)}`} className="pt-row items-start!">{inner}</Link>
              ) : (
                <div key={i} className="pt-row items-start!">{inner}</div>
              );
            })}
            {p.lines.length > SHOW ? (
              <button type="button" onClick={() => setAll((v) => !v)} aria-expanded={all} className="no-print w-full border-t border-(--pt-line) py-3 text-[14px] font-bold text-(--pt-violet)">
                {all ? "Show fewer" : `Show ${p.lines.length - SHOW} more`}
              </button>
            ) : null}
          </div>
        ) : (
          <p className="pt-card m-0 px-4 py-4 text-[14px] text-(--pt-muted)">No staff lines on this period.</p>
        )}
        <p className="m-0 -mt-1 px-0.5 text-[13px] text-[#625a64]">Pay is each person&apos;s salary plus allowances, minus deductions. The service fee is worked out on that pay.</p>

        <Cap>Payment details</Cap>
        {t ? (
          <div className="pt-card overflow-hidden">
            <div className="pt-kv"><span>Bank</span><b>{t.bankName}</b></div>
            <div className="pt-kv"><span>Account name</span><b>{t.accountName}</b></div>
            <div className="pt-kv items-center!"><span>Account number</span><b className="flex items-center justify-end tabular-nums">{t.accountNumber}{payable ? <Copy value={t.accountNumber} what="Account number" /> : null}</b></div>
            <div className="pt-kv items-center!"><span>Amount</span><b className="flex items-center justify-end tabular-nums">{naira(p.total)}{payable ? <Copy value={plainAmount(p.total)} what="Amount" /> : null}</b></div>
            <div className="pt-kv items-center!"><span>Narration</span><b className="flex items-center justify-end">{p.reference}{payable ? <Copy value={p.reference} what="Narration" /> : null}</b></div>
          </div>
        ) : (
          <p className="pt-card m-0 px-4 py-4 text-[14px] text-(--pt-muted)">Beeliv will add the payment account soon.</p>
        )}
        {t && payable ? (
          <div className="flex items-start gap-2.5 rounded-2xl bg-[#f3e2eb] px-3.5 py-3 text-[13.5px] leading-[1.4] text-[#6f294f]">
            {cash}
            <span className="text-[#3f3a48]">Use the invoice number as the transfer narration.</span>
          </div>
        ) : null}

        {p.note ? (
          <>
            <Cap>Note from Beeliv</Cap>
            <p className="pt-card m-0 px-4 py-3.5 text-[14px] leading-[1.45]">{p.note}</p>
          </>
        ) : null}

        <div className="no-print flex flex-col gap-2.5">
          <button type="button" className="pt-gbtn h-12! w-full rounded-3xl! text-[15px]!" onClick={() => window.print()}>Download invoice (PDF)</button>
          <Link href={CONTACT_HREF} className="pt-gbtn h-12! w-full rounded-3xl! text-[15px]!">Contact Beeliv</Link>
        </div>
        <Hint>{payable ? "Pay by bank transfer, then tap I've paid so Beeliv can confirm it. Nothing is paid from this app." : "Questions about this invoice? Contact Beeliv."}</Hint>
      </div>
      {payable ? (
        <div className="pt-foot no-print flex flex-col gap-1.5">
          <button type="button" className="pt-pbtn w-full" disabled={busy} onClick={() => void paid()}>{busy ? "Telling Beeliv..." : "I've paid this invoice"}</button>
          <span className="text-center text-[12.5px] text-(--pt-muted)">Tells Beeliv to check for your transfer.</span>
        </div>
      ) : null}
    </div>
  );
}
