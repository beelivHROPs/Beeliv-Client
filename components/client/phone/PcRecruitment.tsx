"use client";

import Link from "next/link";
import { useState } from "react";
import { PtBell, PtChip, PtIcon, type PtTone } from "@/components/talent-phone/kit";
import { daysBetween, todayISO } from "@/lib/client/format";
import { requestHref } from "@/lib/client/links";
import type { CandidateReview } from "@/lib/client/types";
import { PersonPhoto } from "../PersonPhoto";
import type { CandidateFilter } from "../recruitment/filters";

/** The artifact's four pills. "To review" = no feedback yet. */
const PILLS: [CandidateFilter, string][] = [["awaiting-feedback", "To review"], ["interested", "Interested"], ["interview-requested", "Interview"], ["not-suitable", "Not suitable"]];
const matches = (c: CandidateReview, f: CandidateFilter) => (f === "all" ? true : f === "awaiting-feedback" ? c.feedback === null : c.feedback === f);

export function candidateChip(c: { feedback: CandidateReview["feedback"]; submittedOn: string }, today: string): { tone: PtTone; text: string } {
  if (c.feedback === "interested") return { tone: "ok", text: "Interested" };
  if (c.feedback === "interview-requested") return { tone: "in", text: "Interview requested" };
  if (c.feedback === "not-suitable") return { tone: "mu", text: "Not suitable" };
  return daysBetween(c.submittedOn, today) <= 3 ? { tone: "in", text: "New" } : { tone: "wn", text: "Awaiting you" };
}

/**
 * Phone Recruitment, translated 1:1 from the approved artifact screen PC_Recruitment: title + line, search and bell;
 * To review / Interview / Open roles tiles; To review / Interested / Interview / Not suitable pills; candidates grouped
 * by role · outlet, each row opening the candidate.
 */
export function PcRecruitment({ list, openRoles, filter, onFilter, outletName }: {
  list: CandidateReview[];
  openRoles: number;
  filter: CandidateFilter;
  onFilter: (f: CandidateFilter) => void;
  outletName: (id: string) => string;
}) {
  const today = todayISO();
  const [all, setAll] = useState(false);
  const shown = list.filter((c) => matches(c, filter)).sort((a, b) => b.submittedOn.localeCompare(a.submittedOn));
  const groups = new Map<string, CandidateReview[]>();
  for (const c of all ? shown : shown.slice(0, 12)) {
    const k = [c.position, outletName(c.outletId)].filter(Boolean).join(" · ");
    groups.set(k, [...(groups.get(k) ?? []), c]);
  }
  const tiles: { key: CandidateFilter | null; n: number; label: string; bg: string; fg: string }[] = [
    { key: "awaiting-feedback", n: list.filter((c) => c.feedback === null).length, label: "To review", bg: "#f3e2eb", fg: "#6f294f" },
    { key: "interview-requested", n: list.filter((c) => c.feedback === "interview-requested").length, label: "Interview", bg: "#ebe6f7", fg: "#4f3aa8" },
    { key: null, n: openRoles, label: openRoles === 1 ? "Open role" : "Open roles", bg: "#f5ecd8", fg: "#7a5d1e" },
  ];
  return (
    <div className="pt">
      <div className="pt-top">
        <h1 className="pt-h1 min-w-0 flex-1 truncate text-[26px]!">Recruitment</h1>
        <Link href="/client/search" className="pt-rb" aria-label="Search">{PtIcon.search(18)}</Link>
        <PtBell />
      </div>
      <div className="pt-body" style={{ gap: 14 }}>
        <p className="-mt-2 mb-0 text-[13.5px] text-(--pt-muted)">Candidates Beeliv has shortlisted for you</p>
        <div className="flex gap-2">
          {tiles.map((t) =>
            t.key ? (
              <button key={t.label} type="button" aria-pressed={filter === t.key} onClick={() => onFilter(t.key!)} className="min-w-0 flex-1 rounded-2xl px-2.5 py-3 text-center" style={{ background: t.bg }}>
                <b className="block text-[22px] tabular-nums" style={{ color: t.fg }}>{t.n}</b>
                <span className="mt-0.5 block text-[12.5px] font-semibold text-(--pt-ink-2)">{t.label}</span>
              </button>
            ) : (
              <Link key={t.label} href={requestHref()} className="min-w-0 flex-1 rounded-2xl px-2.5 py-3 text-center" style={{ background: t.bg }}>
                <b className="block text-[22px] tabular-nums" style={{ color: t.fg }}>{t.n}</b>
                <span className="mt-0.5 block text-[12.5px] font-semibold text-(--pt-ink-2)">{t.label}</span>
              </Link>
            ),
          )}
        </div>

        <div role="group" aria-label="Filter" className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]">
          {PILLS.map(([k, l]) => (
            <button key={k} type="button" className="pt-pill shrink-0 whitespace-nowrap" aria-pressed={filter === k} onClick={() => { setAll(false); onFilter(k); }}>{l}</button>
          ))}
        </div>

        {list.length === 0 ? (
          <div className="pt-card px-5 py-7 text-center">
            <b className="block text-[16px]">No candidates yet</b>
            <span className="mt-1 block text-[14px] text-(--pt-muted)">Beeliv shortlists and screens first. When candidates are ready for you, they appear here.</span>
          </div>
        ) : shown.length === 0 ? (
          <div className="pt-card px-4 py-5 text-[14px] text-(--pt-muted)">No candidates in this view.</div>
        ) : (
          <>
            {[...groups].map(([title, rows]) => (
              <section key={title} className="flex flex-col gap-1.5">
                <h2 className="pt-h2">{title}</h2>
                <div className="pt-card overflow-hidden">
                  {rows.map((c) => {
                    const chip = candidateChip(c, today);
                    return (
                      <Link key={c.id} href={`/client/recruitment/${c.id}`} className="pt-row">
                        <PersonPhoto pt name={c.name} staff={false} placementId={c.id} size={40} />
                        <span className="min-w-0 flex-1">
                          <span className="pt-nm">{c.name}</span>
                          <span className="pt-sub">{c.skills.length ? c.skills.slice(0, 2).join(" · ") : c.experienceSummary}</span>
                        </span>
                        <PtChip tone={chip.tone}>{chip.text}</PtChip>
                      </Link>
                    );
                  })}
                </div>
              </section>
            ))}
            {shown.length > 12 ? <button type="button" className="pt-link" onClick={() => setAll((v) => !v)}>{all ? "Show less" : `Show all ${shown.length}`}</button> : null}
            <p className="m-0 px-1 text-[13px] leading-[1.45] text-(--pt-muted)">Tap a candidate to see their profile and give Beeliv your answer.</p>
          </>
        )}
      </div>
    </div>
  );
}
