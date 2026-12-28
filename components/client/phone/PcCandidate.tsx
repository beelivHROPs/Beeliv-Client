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
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const changed = pick !== null && pick !== candidate.feedback;
  const text = comment.trim();

  async function send() {
    if (scope === null || busy || (!changed && !text)) return;
    setBusy(true);
    try {
      await service.submitCandidateFeedback(scope, candidate.id, { feedback: changed ? pick! : undefined, comment: text || undefined });
      // Lead 2026-12-26: a short success moment (calm mark, Client wine) instead of a toast; the sound stays.
      if (changed && pick === "interested") playAdminSound("approved");
      else if (changed && pick === "not-suitable") playAdminSound("rejected");
      setComment("");
      setDone(changed ? SENT[pick!] : "Comment sent");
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
    <PtSheet title="Your feedback" open={open} onClose={close} foot={<button type="button" className="pt-pbtn w-full" disabled={busy || (!changed && !text)} onClick={() => void send()}>{busy ? "Sending…" : "Send feedback"}</button>}>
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
        <label className="sr-only" htmlFor="pc-fb-comment">Comment for Beeliv HR</label>
        <textarea id="pc-fb-comment" rows={3} maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Comment for Beeliv HR (optional)" className="pt-fld h-auto! min-h-[76px] w-full py-3! text-[16px]" />
      </div>
    </PtSheet>
  );
}
