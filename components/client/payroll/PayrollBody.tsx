"use client";

import { Suspense } from "react";
import { ClientPageSkeleton } from "../states";
import { LivePayroll } from "./LivePayroll";

/**
 * Payroll: the pay periods Beeliv has sent, with amounts and "I've paid" (./LivePayroll.tsx, docs/contracts/payroll.sql).
 * Live reads real data only; sample mode renders the same page over the sample periods (lib/client/payroll-mock.ts).
 */
export function PayrollBody() {
  return (
    <Suspense fallback={<ClientPageSkeleton title="Payroll" layout="cards" />}>
      <LivePayroll />
    </Suspense>
  );
}
