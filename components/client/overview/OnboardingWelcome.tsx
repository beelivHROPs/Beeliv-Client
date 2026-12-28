"use client";

import Link from "next/link";
import { GettingStartedCard, type GettingStartedItem } from "@/components/shared/setup/GettingStarted";
import { useOnboarding } from "@/lib/client/hooks";
import type { OnboardingItemId } from "@/lib/client/types";

/**
 * Client "Getting started" card on Overview: the non-blocking "Complete your profile" group of the ONE
 * guided onboarding (docs/ONBOARDING-FLOW-MERGED-2026-11-12.md). Account setup (details, agreements) happens on
 * /client/setup and is never repeated here. Each step opens the existing Settings section; a tick comes only
 * from the server's onboarding data. Renders nothing while loading, on failure or once everything is done,
 * so it can never block the page.
 */
const STEPS: Partial<Record<OnboardingItemId, { title: string; why: string; href: string; action: string }>> = {
  details: { title: "Confirm your details", why: "Your name, job title and how you like to be contacted.", href: "/client/settings#s-profile", action: "Confirm details" },
  notifications: { title: "Choose your notifications", why: "Pick the updates you want from Beeliv.", href: "/client/settings#s-notif", action: "Choose" },
  access: { title: "Review your outlets and access", why: "See which outlets you can see.", href: "/client/settings#s-access", action: "Review" },
};

export function OnboardingWelcome() {
  const { data: ob } = useOnboarding();
  if (!ob || ob.status === "complete") return null;
  const items: GettingStartedItem[] = ob.items.flatMap((i) => {
    const s = STEPS[i.id];
    return s ? [{ id: i.id, title: s.title, why: s.why, done: i.done, href: s.href, actionLabel: s.action }] : [];
  });
  return <GettingStartedCard items={items} />;
}

/**
 * Phone Home: the same steps as one compact card under the greeting (header first, rule 1). One button opens
 * the next step that isn't done. Renders nothing while loading, on failure or once everything is done.
 */
export function PcGettingStarted() {
  const { data: ob } = useOnboarding();
  if (!ob || ob.status === "complete") return null;
  const items = ob.items.flatMap((i) => (STEPS[i.id] ? [{ ...STEPS[i.id]!, done: i.done }] : []));
  const next = items.find((i) => !i.done);
  if (!items.length || !next) return null;
  const done = items.filter((i) => i.done).length;
  return (
    <section aria-label="Finish your profile" className="pt-card flex flex-col gap-3 p-4">
      <div className="flex items-center gap-3">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-(--pt-lav) text-[14px] font-bold text-(--pt-violet) tabular-nums">{done}/{items.length}</span>
        <span className="min-w-0">
          <b className="block text-[15px]">Finish your profile</b>
          <span className="block text-[13px] text-(--pt-muted)">Up next: {next.title}</span>
        </span>
      </div>
      <Link href={next.href} className="pt-pbtn">{next.action}</Link>
    </section>
  );
}
