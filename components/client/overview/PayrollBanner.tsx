"use client";

import { useOutletScope } from "@/lib/client/outlet";
import { payrollInScope } from "@/lib/client/payroll-live";
import { PayrollDueBanner, urgentPeriod } from "../payroll/PayrollDueBanner";
import { useLivePayroll } from "../payroll/useLivePayroll";

/**
 * Overview payroll reminder (live data on live, the sample periods in sample mode): amber when a period is due within 3 days, red when overdue, with "View payroll".
 * Nothing otherwise, nothing while loading, and nothing if payroll can't be read (the Payroll page shows that error).
 */
export function PayrollBanner() {
  const scope = useOutletScope();
  const { items } = useLivePayroll();
  if (!items) return null;
  const p = urgentPeriod(items.filter((x) => payrollInScope(x, scope)));
  return p ? <PayrollDueBanner p={p} /> : null;
}
