"use client";

import { useIsPhone } from "@/components/talent-phone/kit";
import { ClientPageSkeleton } from "../states";
import { PcAnalytics } from "../phone/PcAnalytics";
import { AnalyticsBody } from "./AnalyticsBody";

/** Analytics: phones get the approved phone pages (../phone/PcAnalytics.tsx); desktop keeps the report hub unchanged. */
export function AnalyticsPage() {
  const phone = useIsPhone();
  if (phone === null) return <ClientPageSkeleton title="Analytics" layout="cards" />;
  return phone ? <PcAnalytics /> : <AnalyticsBody />;
}
