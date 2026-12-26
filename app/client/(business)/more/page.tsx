import type { Metadata } from "next";
import { MoreBody } from "@/components/client/phone/MoreBody";

export const metadata: Metadata = { title: "More" };

export default function ClientMorePage() {
  return <MoreBody />;
}
