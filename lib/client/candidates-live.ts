/** Candidates and open roles, LIVE (POST /api/client/candidates/*, docs/contracts/client-recruitment.sql). Reshapes only. */
import { errorFromReply, networkError } from "../shared/error-messages";
import { toISODate } from "./format";
import type { CandidateDetail, CandidateFeedback, CandidateInterview, CandidateFeedbackInput, OutletScope, RecruitmentPosition, RecruitmentSummary } from "./types";

type Rec = Record<string, unknown>;
const rec = (v: unknown): Rec => (v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : {});
const str = (v: unknown) => (typeof v === "string" ? v : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const day = (v: unknown) => { const t = Date.parse(str(v)); return Number.isNaN(t) ? "" : toISODate(new Date(t)); };
const FEEDBACK: CandidateFeedback[] = ["interested", "not-suitable", "interview-requested"];

async function post(action: string, body: Rec): Promise<Rec> {
  const res = await fetch(`/api/client/candidates/${action}`, { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => {
    throw networkError();
  });
  const j = rec(await res.json().catch(() => null));
  if (j.ok === true) return j;
  throw errorFromReply(j, undefined, { not_found: "Beeliv is no longer sharing this candidate.", invalid_transition: "This candidate's application is closed.", rate_limited: "Too many comments. Please wait a little." });
}

function toCandidate(raw: unknown): CandidateDetail {
  const c = rec(raw);
  const years = str(c.experience);
  return {
    id: str(c.id), name: str(c.name) || "Candidate", position: str(c.position), outletId: str(c.outletId), submittedOn: day(c.sharedAt), experienceSummary: years ? `Experience: ${years}` : "",
    skills: arr(c.skills).map(str).filter(Boolean), feedback: FEEDBACK.find((f) => f === c.feedback) ?? null, profileSummary: str(c.profileSummary), interviewSummary: str(c.interviewSummary) || "Beeliv has not added one yet.",
    documents: arr(c.documents).map(str).filter(Boolean), comments: arr(c.comments).map((x) => { const m = rec(x); return { id: str(m.id), text: str(m.text), createdOn: day(m.at) }; }),
    interviewJoin: typeof c.interviewJoin === "boolean" ? c.interviewJoin : null, interview: toInterview(c.interview),
  };
}

const MODES = ["in_person", "phone", "video"] as const;
function toInterview(raw: unknown): CandidateInterview | null {
  const i = rec(raw);
  const state = i.state === "scheduled" || i.state === "completed" ? i.state : null;
  const mode = MODES.find((m) => m === i.mode);
  if (!str(i.id) || !state || !mode || Number.isNaN(Date.parse(str(i.startsAt)))) return null;
  return {
    id: str(i.id), state, startsAt: str(i.startsAt), durationMins: num(i.durationMins) || 45, mode, location: str(i.location) || null, clientJoins: i.clientJoins === true,
    declined: i.declined === true, outcome: i.outcome === "passed" || i.outcome === "not_passed" ? i.outcome : null,
  };
}

/** A job for the whole business has no outlet: it shows in every outlet's view. */
const within = <T extends { outletId: string }>(items: T[], scope: OutletScope) => (scope === "all" ? items : items.filter((i) => !i.outletId || i.outletId === scope));

async function load(): Promise<{ candidates: CandidateDetail[]; positions: RecruitmentPosition[] }> {
  const j = await post("list", {});
  return {
    candidates: arr(j.items).map(toCandidate).filter((c) => c.id),
    positions: arr(j.positions).map((x) => {
      const p = rec(x), ready = num(p.ready), screening = num(p.screening);
      return { id: str(p.id), title: str(p.title), outletId: str(p.outletId), outletName: str(p.outletName) || "All outlets", state: ready ? ("candidates-ready" as const) : screening ? ("screening" as const) : ("in-progress" as const), candidatesReady: ready, candidatesScreening: screening, openings: num(p.openings) || 1, requestId: null };
    }),
  };
}

export const liveCandidates = async (scope: OutletScope): Promise<CandidateDetail[]> => within((await load()).candidates, scope);
export const liveCandidate = async (scope: OutletScope, id: string): Promise<CandidateDetail | null> => (await liveCandidates(scope)).find((c) => c.id === id) ?? null;
export async function liveRecruitment(scope: OutletScope): Promise<RecruitmentSummary> {
  const d = await load();
  const positions = within(d.positions, scope);
  return { awaitingFeedback: within(d.candidates, scope).filter((c) => c.feedback === null).length, openPositions: positions.reduce((n, p) => n + p.openings, 0), positions };
}
export async function sendCandidateFeedback(id: string, input: CandidateFeedbackInput): Promise<void> {
  await post("feedback", { id, ...(input.feedback ? { feedback: input.feedback } : {}), ...(input.comment?.trim() ? { comment: input.comment.trim() } : {}), ...(input.feedback === "interview-requested" && typeof input.join === "boolean" ? { join: input.join } : {}) });
}
/** "Can't make it": Beeliv HR is told and picks a new time. */
export async function declineCandidateInterview(id: string, note: string): Promise<void> {
  await post("interview-decline", { id, ...(note.trim() ? { note: note.trim() } : {}) });
}
