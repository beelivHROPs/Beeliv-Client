"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { PtBell, PtChip, PtIcon } from "@/components/talent-phone/kit";
import { PtSheet } from "@/components/talent-phone/PtSheets";
import { toast } from "@/components/ui/toast";
import { dayMonth, fullDate, todayISO } from "@/lib/client/format";
import { useOutletScope } from "@/lib/client/outlet";
import * as service from "@/lib/client/service";
import type { CandidateDetail, CandidateFeedback } from "@/lib/client/types";
import { errorMessage } from "@/lib/shared/error-messages";
import { PersonPhoto } from "../PersonPhoto";
import { PcDocList } from "./PcDocList";
import { SENT_COLORS, SubmittedMark } from "@/components/applicant/apply/SubmittedMark";
import { playAdminSound } from "@/lib/admin/sound";
import { candidateChip } from "./PcRecruitment";

const svg = (d: ReactNode) => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>;
/** The artifact's three choices, with its icon-tile colours. */
const CHOICES: { key: CandidateFeedback; label: string; sub: string; bg: string; fg: string; icon: ReactNode }[] = [
  { key: "interested", label: "Interested", sub: "Beeliv HR is told", bg: "#dcf1e4", fg: "#1d6b3f", icon: svg(<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />) },
  { key: "interview-requested", label: "Request interview", sub: "Beeliv arranges it for you", bg: "#ebe6f7", fg: "#4f3aa8", icon: svg(<><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M8 3v4M16 3v4M4 10h16" /></>) },
  { key: "not-suitable", label: "Not suitable", sub: "You can change this later", bg: "#efecf1", fg: "#4a434c", icon: svg(<path d="M6 6l12 12M18 6L6 18" />) },
];
const SENT: Record<CandidateFeedback, string> = { interested: "Feedback sent: Interested", "interview-requested": "Interview requested", "not-suitable": "Feedback sent: Not suitable" };

/**
 * Phone candidate, translated 1:1 from the approved artifact screen PC_Candidate: back + "Candidate"; big photo,
 * serif name, role · outlet, status + documents chips; the sand "Written by Beeliv HR" note; one card of facts;
 * the approved documents and your earlier comments when there are any; "Give feedback" at the bottom opens the
 * PC_Feedback sheet (Interested / Request interview / Not suitable + comment). Feedback informs Beeliv, never hires.
 */
export function PcCandidate({ data, outletName }: { data: CandidateDetail; outletName: string }) {
  const [open, setOpen] = useState(false);
  const chip = candidateChip(data, todayISO());
  return (
    <div className="pt">
      <div className="pt-top">
        <Link href="/client/recruitment" className="pt-rb" aria-label="Back">{PtIcon.back(18)}</Link>
        <div className="pt-tt">Candidate</div>
        <PtBell />
      </div>
      <div className="pt-body pb-[130px]" style={{ gap: 14 }}>
        <div className="flex flex-col items-center gap-1 text-center">
          <PersonPhoto pt name={data.name} staff={false} placementId={data.id} size={84} />
          <h1 className="mt-1.5 font-(family-name:--font-phone-serif) text-[23px] leading-tight font-semibold">{data.name}</h1>
          <span className="text-[14px] text-(--pt-muted)">{data.position} candidate{outletName ? ` · ${outletName} request` : ""}</span>
          <span className="mt-1.5 flex flex-wrap justify-center gap-1.5">
            <PtChip tone={data.feedback ? chip.tone : "in"}>{data.feedback ? chip.text : "Ready to review"}</PtChip>
            {data.documents.length ? <PtChip tone="ok">Documents approved</PtChip> : null}
          </span>
        </div>

        <InterviewCard data={data} />

        {data.interviewSummary ? (
          <div className="rounded-[18px] bg-[#f5ecd8] p-3.5">
            <div className="text-[12px] font-bold tracking-[.06em] text-[#7a5d1e] uppercase">Written by Beeliv HR</div>
            <p className="mt-1.5 mb-0 text-[14px] leading-[1.45] text-(--pt-ink)">{data.interviewSummary}</p>
          </div>
        ) : null}

        <div className="pt-card">
          <div className="pt-kv"><span>Experience</span><b>{data.experienceSummary}</b></div>
          {data.skills.length ? <div className="pt-kv"><span>Skills</span><b>{data.skills.join(", ")}</b></div> : null}
          <div className="pt-kv"><span>Submitted</span><b>{dayMonth(data.submittedOn)}</b></div>
        </div>

        {data.profileSummary ? (
          <section className="flex flex-col gap-1.5">
            <h2 className="pt-h2">About</h2>
            <div className="pt-card px-4 py-3.5 text-[14px] leading-[1.5] text-(--pt-ink-2)">{data.profileSummary}</div>
          </section>
        ) : null}

        {data.documents.length ? (
          <section className="flex flex-col gap-1.5">
            <h2 className="pt-h2">Approved documents</h2>
            <PcDocList ownerId={data.id} ownerName={data.name} docs={data.documents.map((d) => ({ name: d, sub: "Checked by Beeliv" }))} />
          </section>
        ) : null}

        {data.comments.length ? (
          <section className="flex flex-col gap-1.5">
            <h2 className="pt-h2">Your comments</h2>
            <div className="pt-card overflow-hidden">
              {data.comments.map((c) => (
                <div key={c.id} className="pt-row">
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] leading-snug">{c.text}</span>
                    <span className="pt-sub">{fullDate(c.createdOn)}</span>
                  </span>
                </div>
              ))}
            </div>
          </section>
        ) : null}
      </div>

      <div className="pt-foot stack">
        <button type="button" className="pt-pbtn" aria-haspopup="dialog" aria-label={`${data.feedback ? "Change feedback" : "Give feedback"} on ${data.name}`} onClick={() => setOpen(true)}>{data.feedback ? "Change feedback" : "Give feedback"}</button>
        <span className="text-center text-[12.5px] text-(--pt-muted)">Your feedback goes to Beeliv HR. It does not hire the candidate.</span>
      </div>

      <FeedbackSheet open={open} onClose={() => setOpen(false)} candidate={data} />
    </div>
  );
}

function FeedbackSheet({ open, onClose, candidate }: { open: boolean; onClose: () => void; candidate: CandidateDetail }) {
  const scope = useOutletScope();
  const [pick, setPick] = useState<CandidateFeedback | null>(candidate.feedback);
  const [join, setJoin] = useState<boolean | null>(candidate.interviewJoin ?? null);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const asking = pick === "interview-requested";
  // Asking for an interview needs the answer to "Do you want to join it?"; changing only that answer re-sends it.
  const changed = pick !== null && (pick !== candidate.feedback || (asking && join !== (candidate.interviewJoin ?? null)));
  const text = comment.trim();
  const ready = (changed && (!asking || join !== null)) || (!changed && !!text);

  async function send() {
    if (scope === null || busy || !ready) return;
    setBusy(true);
    try {
      await service.submitCandidateFeedback(scope, candidate.id, { feedback: changed ? pick! : undefined, comment: text || undefined, ...(changed && asking && join !== null ? { join } : {}) });
      // Lead 2026-12-26: a short success moment (calm mark, Client wine) instead of a toast; the sound stays.
      if (changed && pick === "interested") playAdminSound("approved");
      else if (changed && pick === "not-suitable") playAdminSound("rejected");
      setComment("");
      setDone(changed ? (asking ? (join ? "Interview requested. You'll join it" : "Interview requested") : SENT[pick!]) : "Comment sent");
    } catch (e) {
      toast.add({ title: errorMessage(e) || "We couldn't send your feedback", type: "error" });
    } finally {
      setBusy(false);
    }
  }

  const close = () => {
    setDone(null);
    onClose();
  };
  if (done)
    return (
      <PtSheet title="Your feedback" open={open} onClose={close} foot={<button type="button" className="pt-pbtn w-full" onClick={close}>Done</button>}>
        <div className="flex flex-col items-center gap-2 pt-2 pb-4 text-center" role="status">
          <SubmittedMark label={done} colors={SENT_COLORS.wine} size={112} />
          <b style={{ ["--d" as string]: "700ms" } as React.CSSProperties} className="ap-seq mt-1 font-[family-name:var(--font-phone-serif)] text-[22px] font-semibold">{done}</b>
          <span style={{ ["--d" as string]: "780ms" } as React.CSSProperties} className="ap-seq text-[14.5px] text-(--pt-muted)">Beeliv HR sees it on {candidate.name.split(" ")[0]}&apos;s profile.</span>
        </div>
      </PtSheet>
    );

  return (
    <PtSheet title="Your feedback" open={open} onClose={close} foot={<button type="button" className="pt-pbtn w-full" disabled={busy || !ready} onClick={() => void send()}>{busy ? "Sending…" : "Send feedback"}</button>}>
      <div role="radiogroup" aria-label="Your feedback" className="flex flex-col gap-2.5">
        {CHOICES.map((c) => {
          const on = pick === c.key;
          return (
            <button key={c.key} type="button" role="radio" aria-checked={on} onClick={() => setPick(c.key)} className={`flex items-center gap-3 rounded-2xl p-3 text-left ${on ? "border-2 border-(--pt-violet) bg-[#f8f1f5]" : "border border-[#e3dde6] bg-white"}`}>
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl" style={{ background: c.bg, color: c.fg }}>{c.icon}</span>
              <span className="min-w-0 flex-1">
                <b className="block text-[15px]">{c.label}</b>
                <span className="block text-[13px] text-(--pt-muted)">{c.sub}</span>
              </span>
              <span aria-hidden="true" className={`flex size-[22px] shrink-0 items-center justify-center rounded-full border-2 ${on ? "border-(--pt-violet)" : "border-[#bdb5c0]"}`}>
                {on ? <span className="size-2.5 rounded-full bg-(--pt-violet)" /> : null}
              </span>
            </button>
          );
        })}
        {asking ? (
          <div className="mt-1 flex flex-col gap-2">
            <b id="pc-fb-join" className="text-[15px]">Do you want to join it?</b>
            <div role="radiogroup" aria-labelledby="pc-fb-join" className="grid grid-cols-2 gap-2">
              {[{ v: true, t: "Yes, I'll join" }, { v: false, t: "No, Beeliv runs it" }].map((o) => (
                <button key={o.t} type="button" role="radio" aria-checked={join === o.v} onClick={() => setJoin(o.v)} className={`h-12 rounded-2xl text-[14.5px] font-bold ${join === o.v ? "border-2 border-(--pt-violet) bg-[#f8f1f5] text-(--pt-ink)" : "border border-[#e3dde6] bg-white text-(--pt-ink-2)"}`}>
                  {o.t}
                </button>
              ))}
            </div>
            <span className="text-[13px] text-(--pt-muted)">{join === true ? "You get the time and the link, and a reminder the day before." : join === false ? "Beeliv interviews them and sends you the summary." : "Choose one."}</span>
          </div>
        ) : null}
        <label className="sr-only" htmlFor="pc-fb-comment">Comment for Beeliv HR</label>
        <textarea id="pc-fb-comment" rows={3} maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Comment for Beeliv HR (optional)" className="pt-fld h-auto! min-h-[76px] w-full py-3! text-[16px]" />
      </div>
    </PtSheet>
  );
}

const MODE_LABEL = { in_person: "In person", phone: "Phone call", video: "Video call" } as const;
const whenOf = (iso: string) => new Date(iso).toLocaleString("en-GB", { timeZone: "Africa/Lagos", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/**
 * The interview the Client asked for: waiting for a time, booked (Join / Can't make it when they join), or done.
 * Place and link only reach the Client when they join (the database leaves them out otherwise).
 */
function InterviewCard({ data }: { data: CandidateDetail }) {
  const scope = useOutletScope();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const iv = data.interview ?? null;
  if (!iv && data.feedback !== "interview-requested") return null;

  async function decline() {
    if (scope === null || busy || !iv) return;
    setBusy(true);
    try {
      await service.declineCandidateInterview(scope, data.id, note);
      setOpen(false);
      setNote("");
      toast.add({ title: "Beeliv HR is told. They'll send a new time.", type: "success" });
    } catch (e) {
      toast.add({ title: errorMessage(e) || "That wasn't sent", type: "error" });
    } finally {
      setBusy(false);
    }
  }

  if (!iv)
    return (
      <div className="pt-card px-4 py-3.5">
        <b className="block text-[15px]">Interview requested</b>
        <span className="mt-0.5 block text-[14px] leading-snug text-(--pt-muted)">{data.interviewJoin ? "Beeliv is booking a time. You'll get the time and the link." : "Beeliv is booking it and will send you the summary."}</span>
      </div>
    );

  const link = iv.mode === "video" && iv.location && /^https:\/\//i.test(iv.location) ? iv.location : null;
  return (
    <section className="flex flex-col gap-1.5">
      <h2 className="pt-h2">{iv.state === "completed" ? "Interview done" : "Interview booked"}</h2>
      <div className="pt-card">
        <div className="pt-kv"><span>When</span><b>{whenOf(iv.startsAt)}</b></div>
        <div className="pt-kv"><span>How</span><b>{MODE_LABEL[iv.mode]}, {iv.durationMins} min</b></div>
        {iv.clientJoins && iv.location && !link ? <div className="pt-kv"><span>Where</span><b>{iv.location}</b></div> : null}
        <div className="pt-kv"><span>You</span><b>{iv.clientJoins ? "Joining" : "Beeliv runs it"}</b></div>
        {iv.state === "completed" ? <div className="pt-kv"><span>Result</span><b>{iv.outcome === "passed" ? "Passed" : iv.outcome === "not_passed" ? "Not passed" : "Recorded"}</b></div> : null}
      </div>
      {iv.state === "scheduled" && iv.clientJoins ? (
        iv.declined ? (
          <p role="status" className="m-0 rounded-2xl bg-[#f5ecd8] px-4 py-3 text-[14px] leading-snug text-(--pt-ink)">You said you can&apos;t make it. Beeliv will send a new time.</p>
        ) : (
          <div className="flex gap-2">
            {link ? <a href={link} target="_blank" rel="noopener noreferrer" className="pt-pbtn flex-1">Join the call</a> : null}
            <button type="button" aria-haspopup="dialog" className={`pt-gbtn h-12! rounded-3xl! ${link ? "" : "flex-1"}`} onClick={() => setOpen(true)}>Can&apos;t make it</button>
          </div>
        )
      ) : null}
      {iv.state === "scheduled" && !iv.clientJoins ? <span className="text-[13px] text-(--pt-muted)">Beeliv sends you the summary after.</span> : null}
      <PtSheet title="Can't make it?" open={open} onClose={() => setOpen(false)} foot={<button type="button" className="pt-pbtn w-full" disabled={busy} onClick={() => void decline()}>{busy ? "Sending…" : "Tell Beeliv"}</button>}>
        <div className="flex flex-col gap-2.5">
          <span className="text-[14.5px] leading-snug text-(--pt-muted)">Beeliv HR is told and picks a new time with you.</span>
          <label className="sr-only" htmlFor="pc-iv-note">A better time (optional)</label>
          <textarea id="pc-iv-note" rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="A better time (optional)" className="pt-fld h-auto! min-h-[76px] w-full py-3! text-[16px]" />
        </div>
      </PtSheet>
    </section>
  );
}
