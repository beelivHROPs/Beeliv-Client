"use client";

/** /client/more: the phone More page (PC_More). Desktop has the sidebar instead, so a desktop visit goes to the Overview. */
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useIsPhone } from "@/components/talent-phone/kit";
import { PhoneDevTools } from "../ClientShell";
import { PcMore } from "./PcMore";

export function MoreBody() {
  const phone = useIsPhone();
  const router = useRouter();
  useEffect(() => {
    if (phone === false) router.replace("/client");
  }, [phone, router]);
  if (phone !== true) return null;
  return <PcMore devTools={<PhoneDevTools />} />;
}
