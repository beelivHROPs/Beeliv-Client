/**
 * Client Payroll (docs/contracts/payroll.sql). Pure: no I/O. The database re-checks the session, the agreements, the outlet
 * scope, the revision and the status change; this only bounds the input before any sign-in work and keeps the documented
 * fields of the answer. Person ids are dropped: the Client only ever gets its own placement ids (data-visibility-matrix).
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export const PAYROLL_STATUSES = ["due", "reported", "paid"] as const;
export type PayrollStatus = (typeof PAYROLL_STATUSES)[number];
export type PayrollShownStatus = PayrollStatus | "overdue";
const SHOWN: readonly PayrollShownStatus[] = ["due", "reported", "paid", "overdue"];

type Rec = Record<string, unknown>;
const rec = (v: unknown): Rec | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : null);
const str = (v: unknown, max = 200) => (typeof v === "string" ? v.slice(0, max) : "");
const iso = (v: unknown) => (typeof v === "string" && v.length <= 40 && !Number.isNaN(Date.parse(v)) ? v : "");
const day = (v: unknown) => (typeof v === "string" && DAY.test(v.slice(0, 10)) ? v.slice(0, 10) : "");
/** numeric comes back from jsonb as a number (or a numeric string): a finite, non-negative amount, else 0. */
const money = (v: unknown) => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) && n >= 0 && n < 1e12 ? Math.round(n * 100) / 100 : 0;
};
const int = (v: unknown, min = 0) => (Number.isSafeInteger(v) && (v as number) >= min ? (v as number) : null);

export type PayrollReport = { id: string; expectedRevision: number };

/** { id, expectedRevision }: a period id and the revision it was read at. null when off. */
export function parsePayrollReport(input: unknown): PayrollReport | null {
  const r = rec(input);
  if (!r || !Object.keys(r).every((k) => k === "id" || k === "expectedRevision")) return null;
  if (typeof r.id !== "string" || !UUID.test(r.id)) return null;
  if (!Number.isSafeInteger(r.expectedRevision) || (r.expectedRevision as number) < 1 || (r.expectedRevision as number) > 1_000_000) return null;
  return { id: r.id.toLowerCase(), expectedRevision: r.expectedRevision as number };
}

/** Kobo fields (payroll_ledger_3) are whole numbers; absent on older answers. Deduction/allowance reasons are not passed on. */
const kobo = (v: unknown) => (Number.isSafeInteger(v) && (v as number) >= 0 && (v as number) < 1e14 ? (v as number) : undefined);

export type ClientPayrollLine = {
  placementId: string; name: string; role: string; days: number | null; amount: number; net: number;
  amountKobo?: number; salaryKobo?: number; allowancesKobo?: number; deductionsKobo?: number; netKobo?: number;
};
export type ClientPayrollEvent = { action: string; at: string; by: string };
export type ClientPayrollPayTo = { bankName: string; accountName: string; accountNumber: string; note: string };
export type ClientPayrollPeriod = {
  id: string; reference: string; clientName: string; outletId: string | null; outletName: string; label: string;
  periodStart: string; periodEnd: string; dueDate: string; status: PayrollStatus; shownStatus: PayrollShownStatus; daysLate: number;
  fee: number; feePercent: number | null; feeKobo?: number; totalKobo?: number; note: string; revision: number; staffPay: number; total: number; staffCount: number;
  paidAt: string; reportedAt: string; lastReminderAt: string; payTo: ClientPayrollPayTo | null; lines: ClientPayrollLine[]; history: ClientPayrollEvent[];
};

function line(raw: unknown): ClientPayrollLine | null {
  const l = rec(raw);
  if (!l) return null;
  const placementId = str(l.placementId);
  return {
    placementId: UUID.test(placementId) ? placementId.toLowerCase() : "", name: str(l.name, 120), role: str(l.role, 120),
    days: int(l.days), amount: money(l.amount), net: l.net === undefined || l.net === null ? money(l.amount) : money(l.net),
    amountKobo: kobo(l.amountKobo), salaryKobo: kobo(l.salaryKobo), allowancesKobo: kobo(l.allowancesKobo), deductionsKobo: kobo(l.deductionsKobo), netKobo: kobo(l.netKobo),
  };
}

function payTo(raw: unknown): ClientPayrollPayTo | null {
  const t = rec(raw);
  const accountNumber = t ? str(t.accountNumber, 40) : "";
  return t && accountNumber ? { bankName: str(t.bankName, 120), accountName: str(t.accountName, 160), accountNumber, note: str(t.note, 300) } : null;
}

function percent(v: unknown): number | null {
  const n = typeof v === "number" ? v : typeof v === "string" && v !== "" ? Number(v) : NaN;
  return Number.isFinite(n) && n >= 0 && n <= 100 ? Math.round(n * 100) / 100 : null;
}

function period(raw: unknown): ClientPayrollPeriod | null {
  const p = rec(raw);
  const status = p ? PAYROLL_STATUSES.find((s) => s === p.status) : undefined;
  if (!p || !status || !UUID.test(str(p.id)) || !day(p.dueDate)) return null;
  const shownStatus = SHOWN.find((s) => s === p.shownStatus) ?? status;
  const lines = (Array.isArray(p.lines) ? p.lines : []).slice(0, 300).map(line).filter((x): x is ClientPayrollLine => !!x);
  const outletId = str(p.outletId);
  return {
    id: str(p.id).toLowerCase(), reference: str(p.reference, 40), clientName: str(p.clientName), outletId: UUID.test(outletId) ? outletId.toLowerCase() : null,
    outletName: str(p.outletName), label: str(p.label, 120), periodStart: day(p.periodStart), periodEnd: day(p.periodEnd), dueDate: day(p.dueDate),
    status, shownStatus, daysLate: int(p.daysLate) ?? 0, fee: money(p.fee), feePercent: percent(p.feePercent), feeKobo: kobo(p.feeKobo), totalKobo: kobo(p.totalKobo),
    note: str(p.note, 1000), revision: int(p.revision, 1) ?? 1,
    staffPay: money(p.staffPay), total: money(p.total), staffCount: int(p.staffCount) ?? lines.length,
    paidAt: iso(p.paidAt), reportedAt: iso(p.reportedAt), lastReminderAt: iso(p.lastReminderAt), payTo: payTo(p.payTo), lines,
    history: (Array.isArray(p.history) ? p.history : []).slice(0, 200).flatMap((x): ClientPayrollEvent[] => {
      const e = rec(x);
      return e && iso(e.at) ? [{ action: str(e.action, 40), at: iso(e.at), by: str(e.by, 120) }] : [];
    }),
  };
}

/** The Client's pay periods (never drafts): documented fields only. At most 500. */
export function projectClientPayroll(items: unknown): ClientPayrollPeriod[] {
  return (Array.isArray(items) ? items : []).slice(0, 500).map(period).filter((x): x is ClientPayrollPeriod => !!x);
}

/** One period (the answer to "I've paid"); null when malformed. */
export function projectClientPayrollItem(item: unknown): ClientPayrollPeriod | null {
  return period(item);
}
