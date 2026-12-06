import { redirect } from "next/navigation";
import { sampleDataOn } from "@/lib/env/sample-data";
import type { Metadata } from "next";
import { ChartsCompare } from "@/components/client/compare/ChartsCompare";

// TEMPORARY design comparison page - removed once the chart style is chosen.
export const metadata: Metadata = { title: "Charts comparison" };

export default function Page() {
  // Live: the temporary chart-style comparison is preview-only; Analytics is the real page.
  if (!sampleDataOn()) redirect("/client/analytics");
  return <ChartsCompare />;
}
