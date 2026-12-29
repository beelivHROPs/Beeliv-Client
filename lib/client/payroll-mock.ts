/**
 * Client Payroll, SAMPLE MODE ONLY: in-memory pay periods for the mock client (Kalina Hospitality) in exactly the shape
 * lib/client/payroll-live.ts returns, so the sample preview shows the same Payroll page, Overview banner and staff-page
 * Payroll panel as live. Never used on live (components/client/payroll/useLivePayroll.ts picks it only when not live).
 *
 * Staff lines are the mock workforce (lib/client/adapters/mock-data.ts): each line's placementId is the member id, so
 * the breakdown links to /client/workforce/<id> and that staff page shows the same figures. Every amount is a SAMPLE.
 * One period is due within 3 days so the amber "due soon" banner shows. "I've paid" works in memory.
 */
import { ExplainedError } from "../shared/error-messages";
import { CLIENT_NAME, getFixture, OUTLETS } from "./adapters/mock-data";
import { addDays, todayISO } from "./format";
import type { PayrollEvent, PayrollLine, PayrollPeriod, PayrollStatus } from "./payroll-live";

const BASE_PAY: Record<string, number> = {
  "Sous Chef": 340_000,
  "Floor Captain": 300_000,
  "Bar Supervisor": 300_000,
  "Chef de Partie": 280_000,
  "Accounts Assistant": 240_000,
  "Stock Controller": 230_000,
  "Line Cook": 220_000,
  "Pastry Cook": 220_000,
  "Front Desk Officer": 200_000,
  Cashier: 190_000,
  Bartender: 200_000,
  Waiter: 170_000,
  Waitress: 170_000,
  Host: 170_000,
  Driver: 160_000,
  "Store Keeper": 160_000,
  Barback: 150_000,
  "Kitchen Porter": 150_000,
  Steward: 150_000,
  Cleaner: 150_000,
};
const BEELIV = "Funmi Sample";
/** The sample Beeliv payment account (same sample account as the Admin prototype, lib/admin/payroll/mock.ts). */
const PAY_TO = { bankName: "Sample Bank Plc", accountName: "Beeliv Hospitality Ltd (sample)", accountNumber: "0123456789", note: "Use the pay period reference as the transfer narration." };
const ME = "Tunde Adeyemi";
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const pad = (n: number) => String(n).padStart(2, "0");
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const stamp = (dayOffset: number, hhmm = "10:00") => new Date(`${addDays(todayISO(), dayOffset)}T${hhmm}:00`).toISOString();
const ev = (action: string, at: string, by: string): PayrollEvent => ({ action, at, by });

function month(k: number) {
  const [y, m] = todayISO().split("-").map(Number);
  const first = new Date(y, m - 1 + k, 1);
  const last = new Date(y, m + k, 0);
  const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  return { label: `${MONTHS[first.getMonth()]} ${first.getFullYear()}`, start: iso(first), end: iso(last) };
}

let periods: PayrollPeriod[] | null = null;

function seed(): PayrollPeriod[] {
  const { members } = getFixture();
  const cur = month(0), prev = month(-1), prev2 = month(-2);
  let n = 0;
  const make = (outletId: string, m: ReturnType<typeof month>, status: PayrollStatus, dueIn: number, history: PayrollEvent[], extra: Partial<PayrollPeriod> = {}): PayrollPeriod => {
    const outlet = OUTLETS.find((o) => o.id === outletId)!;
    const lines: PayrollLine[] = members
      .filter((x) => x.outletId === outletId)
      .map((x) => {
        const h = hash(`${x.id}|${m.start}`);
        const salary = (BASE_PAY[x.role] ?? 180_000) + (h % 3) * 5_000;
        const allowances = h % 4 === 0 ? 10_000 : 0;
        const deductions = h % 5 === 0 ? 5_000 : 0;
        return { placementId: x.id, name: x.name, role: x.role, days: m.end > todayISO() ? null : 22 + (h % 5), amount: salary + allowances - deductions, salary, allowances, deductions };
      });
    const staffPay = lines.reduce((s, l) => s + l.amount, 0);
    const fee = Math.round(staffPay * 0.1);
    n += 1;
    return {
      id: `cpay-${outletId}-${m.start.slice(0, 7)}`, reference: `BLV-PAY-${String(32 - n).padStart(6, "0")}`, clientName: CLIENT_NAME, outletId, outletName: outlet.name,
      label: m.label, periodStart: m.start, periodEnd: m.end, dueDate: addDays(todayISO(), dueIn), status, shownStatus: status, daysLate: 0,
      fee, feePercent: 10, note: "", revision: history.length, staffPay, total: staffPay + fee, staffCount: lines.length,
      paidAt: "", reportedAt: "", lastReminderAt: "", payTo: { ...PAY_TO }, lines, history, ...extra,
    };
  };
  const paid = (sentAgo: number, paidAgo: number) => {
    const history = [ev("sent", stamp(-sentAgo, "11:00"), BEELIV), ev("reported", stamp(-paidAgo - 1, "15:30"), ME), ev("paid", stamp(-paidAgo, "09:45"), BEELIV)];
    return { history, extra: { reportedAt: history[1].at, paidAt: history[2].at } };
  };
  const a1 = paid(18, 6), l1 = paid(19, 7), a2 = paid(49, 37), l2 = paid(50, 38), g2 = paid(51, 40);
  return [
    make("kalina-abuja", cur, "due", 2, [ev("sent", stamp(-5, "10:20"), BEELIV)]),
    make("kalina-lekki", cur, "due", 6, [ev("sent", stamp(-3, "12:05"), BEELIV)]),
    make("kalina-lagos", prev, "reported", -3, [ev("sent", stamp(-14, "10:40"), BEELIV), ev("reported", stamp(-1, "16:10"), ME)], { reportedAt: stamp(-1, "16:10") }),
    make("kalina-abuja", prev, "paid", -8, a1.history, a1.extra),
    make("kalina-lekki", prev, "paid", -9, l1.history, { ...l1.extra, note: "Includes two extra weekend shifts for the bar team." }),
    make("kalina-abuja", prev2, "paid", -39, a2.history, a2.extra),
    make("kalina-lekki", prev2, "paid", -40, l2.history, l2.extra),
    make("kalina-lagos", prev2, "paid", -42, g2.history, g2.extra),
  ];
}

const copy = (p: PayrollPeriod): PayrollPeriod => structuredClone({ ...p, history: [...p.history].sort((a, b) => b.at.localeCompare(a.at)) });

/** The sample client's pay periods, most recent due date first (same order as payroll_client_list). */
export async function mockPayroll(): Promise<PayrollPeriod[]> {
  await sleep(200);
  periods ??= seed();
  return periods.map(copy).sort((a, b) => b.dueDate.localeCompare(a.dueDate));
}

/** "I've paid" in sample mode: marks the period as reported in memory (no payment, nothing sent anywhere). */
export async function reportMockPayrollPaid(p: { id: string; revision: number }): Promise<PayrollPeriod> {
  await sleep(300);
  periods ??= seed();
  const found = periods.find((x) => x.id === p.id);
  if (!found) throw new ExplainedError("not_found", "This pay period isn't available any more. Reload to see the latest.");
  if (found.revision !== p.revision) throw new ExplainedError("stale", "This pay period changed a moment ago. It has been reloaded, so check it and try again.");
  if (found.status !== "due") throw new ExplainedError("invalid_transition", "This pay period is no longer waiting for payment.");
  const at = new Date().toISOString();
  Object.assign(found, { status: "reported", shownStatus: "reported", daysLate: 0, reportedAt: at, revision: found.revision + 1, history: [...found.history, ev("reported", at, ME)] });
  return copy(found);
}
