"use client";

/**
 * LIVE: the shared candidate's work profile (docs/contracts/applicant-profile-views.sql). The database sends only work fields
 * (title, summary, past roles, skills, certifications, availability, shifts / weekends, preferred locations); never contact or
 * personal details. Hidden when the candidate has not filled in a profile.
 */
import { useEffect, useState } from "react";
import { AnalyticsPanel } from "../charts";

type Rec = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const strs = (v: unknown) => (Array.isArray(v) ? v.map(str).filter(Boolean) : []);
const yesNo = (v: unknown) => (v === true ? "Yes" : v === false ? "No" : "");

export function CandidateProfile({ candidateId }: { candidateId: string }) {
  const [p, setP] = useState<Rec | null>(null);
  useEffect(() => {
    let gone = false;
    fetch("/api/client/candidate-profile", { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ candidateId }) })
      .then((r) => r.json())
      .then((j) => !gone && setP(j?.ok === true ? ((j.profile ?? {}) as Rec) : {}))
      .catch(() => !gone && setP({}));
    return () => {
      gone = true;
    };
  }, [candidateId]);
  if (!p || Object.keys(p).length === 0) return null;

  const history = (Array.isArray(p.employmentHistory) ? p.employmentHistory : []) as Rec[];
  const skills = Object.values((p.skills ?? {}) as Record<string, unknown>).flatMap(strs);
  const facts = [
    { label: "Title", value: str(p.title) },
    { label: "Availability", value: str(p.availability) },
    { label: "Works shifts", value: yesNo(p.willingShifts) },
    { label: "Weekends and holidays", value: yesNo(p.willingWeekendsHolidays) },
    { label: "Preferred locations", value: strs(p.preferredLocations).join(", ") },
    { label: "Certifications", value: strs(p.certifications).join(", ") },
  ].filter((f) => f.value);

  return (
    <AnalyticsPanel title="Candidate profile" subtitle="Filled in by the candidate">
      {str(p.professionalSummary) ? <p className="text-[15px] leading-[1.6] text-(--ap-ink-2)">{str(p.professionalSummary)}</p> : null}
      {facts.length ? (
        <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-3 min-[560px]:grid-cols-2">
          {facts.map((f) => (
            <div key={f.label} className="min-w-0">
              <dt className="text-[12px] font-bold tracking-wide text-(--ap-muted) uppercase">{f.label}</dt>
              <dd className="mt-0.5 text-[15px] break-words text-(--ap-ink)">{f.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {history.length ? (
        <ul className="m-0 mt-4 flex list-none flex-col gap-2.5 p-0" aria-label="Past roles">
          {history.map((e, i) => (
            <li key={i} className="min-w-0 border-l-2 border-(--ap-tint) pl-3">
              <b className="block text-[15px] break-words">{str(e.role)}</b>
              <span className="text-[14px] break-words text-(--ap-muted)">{[str(e.company), str(e.period)].filter(Boolean).join(" · ")}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {skills.length ? (
        <ul className="m-0 mt-3 flex list-none flex-wrap gap-1.5 p-0" aria-label="Skills">
          {skills.map((s) => (
            <li key={s} className="rounded-full bg-(--ap-tint) px-3 py-1 text-[13px] font-semibold text-(--ap-violet)">{s}</li>
          ))}
        </ul>
      ) : null}
    </AnalyticsPanel>
  );
}
