"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useId, useState, type ReactNode } from "react";
import { ChevronDown, Mail, MessageSquareText, Phone } from "@/components/applicant/icons";
import { PageHeading } from "@/components/applicant/primitives";
import { PilotLink } from "@/components/shared/PilotLink";
import { useClientSession } from "@/lib/client/hooks";
import { NEW_REQUEST_HREF } from "@/lib/client/links";
import { plural } from "@/lib/client/format";
import { supportChat, useSupportChat } from "@/lib/shared/support-chat";
import { CLIENT_SUPPORT_TOPICS } from "./ClientSupportChat";
import { AnalyticsPanel, ChartErrorState, ChartSkeleton } from "../charts";
import { ClientAvatar } from "../ClientAvatar";
import { useClientLive } from "../ClientLiveBoot";
import { PcSupport } from "../phone/PcSupport";

/**
 * Client Support (brief section 30): personal to Beeliv, not a generic FAQ. Messages now live in the chat panel
 * (design sheet 2026-12-07): this page keeps the Beeliv team card, with "Message Beeliv" opening the panel, and the
 * quick answers. ?reason=<topic> (older links) opens a new message on that topic.
 */
export function SupportBody({ initialReason }: { initialReason?: string }) {
  useEffect(() => {
    // Phones open the new-message page instead (PcSupport); the chat panel is desktop only.
    if (initialReason && window.innerWidth >= 768 && (CLIENT_SUPPORT_TOPICS as readonly string[]).includes(initialReason)) supportChat.openNew(initialReason);
  }, [initialReason]);
  return (
    <>
    <div className="min-[768px]:hidden">
      <PcSupport initialReason={initialReason && (CLIENT_SUPPORT_TOPICS as readonly string[]).includes(initialReason) ? initialReason : undefined} />
    </div>
    <div className="max-[767px]:hidden">
      <PageHeading title="Support" subtitle="Reach your Beeliv team, or find a quick answer." />
      <div className="flex max-w-[620px] flex-col gap-4 min-[1101px]:gap-5">
        <TeamCard />
        <Faq />
      </div>
    </div>
    </>
  );
}

function TeamCard() {
  const { data, status, retry } = useClientSession();
  const team = data?.team;
  const live = useClientLive();
  const chat = useSupportChat();
  const openCount = (chat.items ?? []).filter((c) => c.status !== "closed").length;
  return (
    <AnalyticsPanel title="Your Beeliv team" subtitle="Your main contact at Beeliv">
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <button type="button" onClick={() => supportChat.openNew()} className="ap-btn ap-btn-p h-12 rounded-full px-5 text-white!">
          <MessageSquareText className="size-[18px]" aria-hidden="true" /> Message Beeliv
        </button>
        {openCount ? (
          <button type="button" onClick={() => supportChat.openHome()} className="text-[14px] font-bold text-(--ap-violet) underline-offset-4 hover:underline">
            {plural(openCount, "open message")} · View
          </button>
        ) : null}
      </div>
      {status === "loading" ? <ChartSkeleton height={150} label="Loading your Beeliv team" /> : null}
      {status === "error" || status === "restricted" ? <ChartErrorState retry={retry} height={150} title="We couldn't load your team" /> : null}
      {status === "ready" && team ? (
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-3.5">
            <ClientAvatar name={team.name} photoUrl={team.photoUrl ?? null} size={56} />
            <div className="min-w-0 leading-tight">
              <b className="block truncate text-[18px] text-(--ap-ink)">{team.name}</b>
              <span className="block text-[14px] text-(--ap-muted)">{team.role}, Beeliv Hospitality</span>
            </div>
          </div>
          {team.phone || team.email ? (
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {team.phone ? (
                <li>
                  <a href={`tel:${team.phone.replace(/\s/g, "")}`} className="ap-btn ap-btn-s w-full justify-start">
                    <Phone className="size-4" aria-hidden="true" /> {team.phone}
                  </a>
                </li>
              ) : null}
              {team.email ? (
                <li>
                  <a href={`mailto:${team.email}`} className="ap-btn ap-btn-s w-full justify-start wrap-anywhere">
                    <Mail className="size-4 shrink-0" aria-hidden="true" /> {team.email}
                  </a>
                </li>
              ) : null}
            </ul>
          ) : (
            <p className="rounded-xl bg-(--ap-tint-soft) px-3.5 py-3 text-[14px] leading-snug text-(--ap-ink-2)">Contact details are shared by Beeliv. Use Message Beeliv to reach your team in the meantime.</p>
          )}
          {/* Live: Workforce Requests is still Coming soon, so email is the way to ask for staff. */}
          {live ? null : (
            <p className="border-t border-(--ap-line-2) pt-3 text-[13px] text-(--ap-muted)">
              Need more people?{" "}
              <Link href={NEW_REQUEST_HREF} className="font-bold text-(--ap-violet)">
                Request staff
              </Link>{" "}
              instead of messaging.
            </p>
          )}
        </div>
      ) : null}
    </AnalyticsPanel>
  );
}

export type Q = { q: string; a: ReactNode };
export const FAQ: Q[] = [
  {
    q: "How do I ask Beeliv for more staff?",
    a: (
      <p>
        Open <Link href={NEW_REQUEST_HREF}>Workforce Requests</Link> and start a request. It doesn&apos;t publish a vacancy; Beeliv reviews it and updates you there.
      </p>
    ),
  },
  {
    q: "Where do I see candidates Beeliv has shortlisted?",
    a: (
      <p>
        In <PilotLink href="/client/recruitment">Recruitment</PilotLink>. Only candidates Beeliv HR deliberately submits for your review appear, and your feedback informs Beeliv&apos;s final decision.
      </p>
    ),
  },
  {
    q: "What do the attendance figures mean?",
    a: (
      <p>
        They show your scheduled staff for a day by status. Open <PilotLink href="/client/attendance">Attendance</PilotLink> to see who is behind each number.
      </p>
    ),
  },
  {
    q: "Why can't I see identity or bank details for my staff?",
    a: (
      <p>
        Identity and banking documents are kept by Beeliv and aren&apos;t shown to clients. <PilotLink href="/client/compliance">Documents &amp; Compliance</PilotLink> lists operational documents such as food-safety certificates.
      </p>
    ),
  },
  {
    q: "Can I see or make payments here?",
    a: (
      <p>
        <PilotLink href="/client/payroll">Payroll</PilotLink> shows the pay schedule only. Payment amounts are not shown and payments are not made from this app.
      </p>
    ),
  },
];

function Faq() {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div id="faq" className="scroll-mt-[90px]">
    <AnalyticsPanel title="Quick answers">
      <ul className="m-0 list-none p-0">
        {FAQ.map((f) => (
          <FaqItem key={f.q} faq={f} open={open === f.q} onToggle={() => setOpen(open === f.q ? null : f.q)} />
        ))}
      </ul>
    </AnalyticsPanel>
    </div>
  );
}

function FaqItem({ faq, open, onToggle }: { faq: Q; open: boolean; onToggle: () => void }) {
  const id = useId();
  return (
    <li className="border-t border-(--ap-line-2) first:border-t-0">
      <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={id} className="flex min-h-12 w-full items-center gap-3 py-3 text-left">
        <b className="flex-1 text-[15px] font-bold text-(--ap-ink)">{faq.q}</b>
        <ChevronDown className={`size-[18px] shrink-0 text-(--ap-muted) transition-transform duration-200 ${open ? "rotate-180 text-(--ap-violet)" : ""}`} aria-hidden="true" />
      </button>
      <AnimatePresence initial={false}>
        {open ? (
          <motion.div id={id} key="a" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ type: "spring", stiffness: 380, damping: 38 }} style={{ overflow: "hidden" }}>
            <div className="pb-4 text-[15px] leading-[1.65] text-(--ap-ink-2) [&_a]:font-bold [&_a]:text-(--ap-violet)">{faq.a}</div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </li>
  );
}
