"use client";

import { useOutletScope } from "@/lib/client/outlet";
import { payrollInScope } from "@/lib/client/payroll-live";
import { PayrollDueBanner, urgentPeriod } from "../payroll/PayrollDueBanner";
import { useLivePayroll } from "../payroll/useLivePayroll";
import { useClientLive } from "../ClientLiveBoot";

/**
 * Overview payroll reminder (live only): amber when a period is due within 3 days, red when overdue, with "View payroll".
 * Nothing otherwise, nothing while loading, and nothing if payroll can't be read (the Payroll page shows that error).
 */
export function PayrollBanner() {
  const live = useClientLive();
  const scope = useOutletScope();
  const { items } = useLivePayroll(live);
  if (!live || !items) return null;
  const p = urgentPeriod(items.filter((x) => payrollInScope(x, scope)));
  return p ? <PayrollDueBanner p={p} /> : null;
}
