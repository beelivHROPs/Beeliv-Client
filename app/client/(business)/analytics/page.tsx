import type { Metadata } from "next";
import { Suspense } from "react";
import { AnalyticsPage } from "@/components/client/analytics/AnalyticsPage";

export const metadata: Metadata = { title: "Analytics" };

export default function ClientAnalyticsPage() {
  // AnalyticsBody (and the phone pages) read ?family=&department=... via useSearchParams, which needs a Suspense boundary.
  return (
    <Suspense fallback={null}>
      <AnalyticsPage />
    </Suspense>
  );
}
