"use client";

import { Suspense } from "react";
import { useIsPhone } from "@/components/talent-phone/kit";
import { ClientPageSkeleton } from "../states";
import { PcPayroll } from "../phone/PcPayroll";
import { LivePayroll } from "./LivePayroll";

/**
 * Payroll: the pay periods Beeliv has sent, with amounts and "I've paid" (./LivePayroll.tsx, docs/contracts/payroll.sql).
 * Live reads real data only; sample mode renders the same page over the sample periods (lib/client/payroll-mock.ts).
 * Phones get the phone pages (../phone/PcPayroll.tsx). Only one of the two is mounted, so each invoice's print-to-PDF
 * stylesheet sees only its own invoice.
 */
export function PayrollBody() {
  const phone = useIsPhone();
  return (
    <Suspense fallback={<ClientPageSkeleton title="Payroll" layout="cards" />}>
      {phone === null ? <ClientPageSkeleton title="Payroll" layout="cards" /> : phone ? <PcPayroll /> : <LivePayroll />}
    </Suspense>
  );
}
