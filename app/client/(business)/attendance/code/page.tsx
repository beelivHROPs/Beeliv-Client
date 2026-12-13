import type { Metadata } from "next";
import { CheckinCodeScreen } from "@/components/client/attendance/CheckinCodeScreen";

export const metadata: Metadata = { title: "Check-in code" };

/** Full-screen check-in code for the outlet (attendance-scan.sql). Staff scan it with the Talent app. */
export default function ClientCheckinCodePage() {
  return <CheckinCodeScreen />;
}
