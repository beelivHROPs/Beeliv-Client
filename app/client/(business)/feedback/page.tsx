import type { Metadata } from "next";
import { FeedbackPage } from "@/components/client/feedback/FeedbackBody";

export const metadata: Metadata = { title: "Staff feedback" };

export default function Page() {
  return <FeedbackPage />;
}
