/**
 * Client Payroll, LIVE: GET /api/client/payroll/list and POST /api/client/payroll/report-paid (docs/contracts/payroll.sql).
 * Reshapes the server's answer only; it adds no rule of its own (statuses, "overdue" and the totals all come from the database).
 * Only relative imports so it can be unit-tested offline.
 */
import { errorFromReply, networkError } from "../shared/error-messages";

export type PayrollStatus = "due" | "reported" | "paid";
export type PayrollShownStatus = PayrollStatus | "overdue";
/** amount = pay after deductions (what the client pays for this person); salary / allowances / deductions are its breakdown (totals, no reasons). */
export type PayrollLine = { placementId: string; name: string; role: string; days: number | null; amount: number; salary: number; allowances: number; deductions: number };
export type PayrollEvent = { action: string; at: string; by: string };
/** The Beeliv account to pay into (payroll-account-cancel.sql); null until the Head of Operations sets it. */
export type PayrollPayTo = { bankName: string; accountName: string; accountNumber: string; note: string };
export type PayrollPeriod = {
  id: string; reference: string; clientName: string; outletId: string | null; outletName: string; label: string;
  periodStart: string; periodEnd: string; dueDate: string; status: PayrollStatus; shownStatus: PayrollShownStatus; daysLate: number;
  fee: number; feePercent: number | null; note: string; revision: number; staffPay: number; total: number; staffCount: number;
  paidAt: string; reportedAt: string; lastReminderAt: string; payTo: PayrollPayTo | null; lines: PayrollLine[]; history: PayrollEvent[];
};

export const PAYROLL_STATUS_LABEL: Record<PayrollShownStatus, string> = { due: "Due", overdue: "Overdue", reported: "Payment reported", paid: "Paid" };

type Rec = Record<string, unknown>;
const rec = (v: unknown): Rec | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : null);
const str = (v: unknown) => (typeof v === "string" ? v : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0);
const STATUSES: readonly PayrollStatus[] = ["due", "reported", "paid"];
const SHOWN: readonly PayrollShownStatus[] = ["due", "reported", "paid", "overdue"];

/** One server item -> a PayrollPeriod; null when malformed. */
export function toPayrollPeriod(raw: unknown): PayrollPeriod | null {
  const r = rec(raw);
  const status = r ? STATUSES.find((s) => s === r.status) : undefined;
  if (!r || !status || !str(r.id) || !str(r.dueDate)) return null;
  return {
    id: str(r.id), reference: str(r.reference), clientName: str(r.clientName), outletId: str(r.outletId) || null, outletName: str(r.outletName),
    label: str(r.label), periodStart: str(r.periodStart), periodEnd: str(r.periodEnd), dueDate: str(r.dueDate), status,
    shownStatus: SHOWN.find((s) => s === r.shownStatus) ?? status, daysLate: num(r.daysLate), fee: r.feeKobo !== undefined ? num(r.feeKobo) / 100 : num(r.fee),
    feePercent: r.feePercent === null || r.feePercent === undefined || r.feePercent === "" ? null : num(Number(r.feePercent)), note: str(r.note),
    revision: num(r.revision) || 1, staffPay: num(r.staffPay), total: r.totalKobo !== undefined ? num(r.totalKobo) / 100 : num(r.total), staffCount: num(r.staffCount),
    paidAt: str(r.paidAt), reportedAt: str(r.reportedAt), lastReminderAt: str(r.lastReminderAt),
    payTo: ((t) => (t && str(t.accountNumber) ? { bankName: str(t.bankName), accountName: str(t.accountName), accountNumber: str(t.accountNumber), note: str(t.note) } : null))(rec(r.payTo)),
    lines: (Array.isArray(r.lines) ? r.lines : []).flatMap((x): PayrollLine[] => {
      const l = rec(x);
      if (!l) return [];
      // What the client pays for this person: pay after any deductions (lead 2026-12-19), so the lines add up to the total.
      // Kobo breakdown from payroll_ledger_3; older replies fall back to the naira fields (whole gross as salary).
      const gross = l.amountKobo !== undefined ? num(l.amountKobo) / 100 : num(l.amount);
      const amount = l.netKobo !== undefined ? num(l.netKobo) / 100 : l.net !== undefined && l.net !== null ? num(l.net) : gross;
      return [{ placementId: str(l.placementId), name: str(l.name), role: str(l.role), days: typeof l.days === "number" ? l.days : null, amount,
        salary: l.salaryKobo !== undefined ? num(l.salaryKobo) / 100 : gross,
        allowances: l.allowancesKobo !== undefined ? num(l.allowancesKobo) / 100 : 0,
        deductions: l.deductionsKobo !== undefined ? num(l.deductionsKobo) / 100 : Math.max(0, Math.round((gross - amount) * 100) / 100) }];
    }),
    history: (Array.isArray(r.history) ? r.history : []).flatMap((x): PayrollEvent[] => {
      const e = rec(x);
      return e && str(e.at) ? [{ action: str(e.action), at: str(e.at), by: str(e.by) }] : [];
    }),
  };
}

/** Naira, whole amounts without ".00" ("₦1,450,000"; "₦1,450,000.50" when there are kobo). */
export function naira(n: number): string {
  const whole = Math.round(n * 100) % 100 === 0;
  return new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 }).format(n);
}

/** "Beeliv service fee (10%)"; the % only when the period has one. */
export function feeLabel(p: Pick<PayrollPeriod, "feePercent">): string {
  return p.feePercent === null ? "Beeliv service fee" : `Beeliv service fee (${Number(p.feePercent.toFixed(2))}%)`;
}

/** In the user's outlet scope ("all", or one outlet). A whole-business period (no outlet) shows under every outlet. */
export function payrollInScope(p: PayrollPeriod, scope: string | null): boolean {
  return !scope || scope === "all" || !p.outletId || p.outletId === scope;
}

/** Payroll-specific wording first, then the shared explanation (lib/shared/error-messages.ts). */
const OVERRIDES: Record<string, string> = {
  agreement_required: "Accept the current Beeliv agreements first, then try again.",
  no_access: "You can't see payroll for this business.",
  stale: "This pay period changed a moment ago. It has been reloaded, so check it and try again.",
  invalid_transition: "This pay period is no longer waiting for payment.",
  not_found: "This pay period isn't available any more. Reload to see the latest.",
};

// One shared read for the Payroll page, the Overview banner, the staff page and the adapter; kept for a minute.
let cached: { at: number; promise: Promise<PayrollPeriod[]> } | null = null;
const KEEP_MS = 60_000;

/** Forget the shared read (after "I've paid", or a retry). */
export function invalidateLivePayroll() {
  cached = null;
}

/** The user's pay periods (never drafts), most recent due date first. */
export function livePayroll(): Promise<PayrollPeriod[]> {
  if (cached && Date.now() - cached.at < KEEP_MS) return cached.promise;
  const promise = fetch("/api/client/payroll/list", { credentials: "same-origin", cache: "no-store" }).catch(() => { throw networkError(); }).then(async (res) => {
    const j = rec(await res.json().catch(() => null));
    if (j?.ok !== true || !Array.isArray(j.items)) throw errorFromReply(j, undefined, OVERRIDES);
    return j.items.map(toPayrollPeriod).filter((x): x is PayrollPeriod => !!x);
  });
  const entry = { at: Date.now(), promise };
  cached = entry;
  promise.catch(() => {
    if (cached === entry) cached = null; // a failed load can be retried
  });
  return promise;
}

/** "I've paid": tells Beeliv to confirm it (makes no payment). Resolves with the updated period. */
export async function reportLivePayrollPaid(p: { id: string; revision: number }): Promise<PayrollPeriod> {
  const res = await fetch("/api/client/payroll/report-paid", {
    method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: p.id, expectedRevision: p.revision }),
  }).catch(() => { throw networkError(); });
  const j = rec(await res.json().catch(() => null));
  invalidateLivePayroll(); // success or refusal (e.g. stale): the next read is fresh
  const item = j?.ok === true ? toPayrollPeriod(j.item) : null;
  if (!item) throw errorFromReply(j, undefined, OVERRIDES);
  return item;
}
