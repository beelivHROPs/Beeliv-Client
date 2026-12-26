"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { PtBell, PtChip, PtIcon, type PtTone } from "@/components/talent-phone/kit";
import { dayMonth, formatClock, formatPercent, isDate, NOT_SET, todayISO, weekday } from "@/lib/client/format";
import { DEPARTMENT_LABEL, SHIFTS } from "@/lib/client/labels";
import { useUrlParams } from "@/lib/client/url-state";
import type { AttendanceStatus, ComplianceState, WorkforceMemberDetail } from "@/lib/client/types";
import { PersonPhoto } from "../PersonPhoto";
import { PcDocList } from "./PcDocList";
import { isSampleClient } from "@/lib/client/service";
import { monthName, sampleRowFor, useRatings, type Row } from "../feedback/ratings";
import { PcRateSheet, PcStars } from "./PcRate";

/** "8am" / "4:30pm", the artifact's short clock. */
const short = (t: string) => formatClock(t).replace(":00", "").replace(" AM", "am").replace(" PM", "pm");
const day = (d: string, today: string) => (d === today ? "Today" : isDate(d) ? `${weekday(d)} ${dayMonth(d)}` : "—");
const monthYear = (d: string) => (isDate(d) ? `${dayMonth(d)} ${d.slice(0, 4)}` : NOT_SET);

const DOC: Record<ComplianceState, { tone: PtTone; label: string; line: string }> = {
  complete: { tone: "ok", label: "Complete", line: "All checked" },
  expiring: { tone: "wn", label: "Expiring soon", line: "A document expires soon" },
  "update-required": { tone: "wn", label: "Update required", line: "A document needs an update" },
  outstanding: { tone: "ro", label: "Outstanding", line: "A document is still missing" },
};
const ATT: Record<AttendanceStatus, { tone: PtTone; label: string }> = {
  present: { tone: "ok", label: "On time" },
  late: { tone: "wn", label: "Late" },
  absent: { tone: "ro", label: "Absent" },
  "on-leave": { tone: "in", label: "On leave" },
};

const ico = (d: ReactNode) => (
  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#f4efe3] text-(--pt-violet)" aria-hidden="true">
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{d}</svg>
  </span>
);
const ICON = {
  pin: ico(<><path d="M12 21s-6-5.3-6-10a6 6 0 0 1 12 0c0 4.7-6 10-6 10z" /><circle cx="12" cy="11" r="2.2" /></>),
  clock: ico(<><circle cx="12" cy="12" r="8" /><path d="M12 8v4l3 2" /></>),
  cal: ico(<><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M8 3v4M16 3v4M4 10h16" /></>),
  doc: ico(<><path d="M7 3h7l5 5v13H7z" /><path d="M14 3v5h5" /></>),
  hist: ico(<><path d="M4 12a8 8 0 1 0 2.3-5.6L4 8.7" /><path d="M4 4v4.7h4.7M12 8v4l3 2" /></>),
  star: ico(<path d="M12 4l2.4 5 5.6.7-4.1 3.8 1 5.5-4.9-2.7L7.1 19l1-5.5L4 9.7 9.6 9z" />),
};

type View = "assignment" | "attendance" | "shifts" | "documents" | "history";
const TITLE: Record<View, string> = { assignment: "Current assignment", attendance: "Attendance", shifts: "Upcoming shifts", documents: "Documents", history: "Assignment history" };

/**
 * Phone staff member in the Admin layout (approved PA_StaffRec, lead 2026-12-26: "use the admin's layout while keeping
 * the colors"): back; big photo (tap for the full-screen photo), serif name, role · outlet, chips; three tiles for the
 * last 30 days; one card of rows that each open their own page (assignment, attendance, upcoming shifts, documents,
 * history); the one action, "Contact Beeliv about …", at the bottom. Client colours throughout.
 */
export function PcStaff({ data }: { data: WorkforceMemberDetail }) {
  const url = useUrlParams();
  const raw = url.get("view");
  const view = (raw in TITLE ? raw : null) as View | null;
  const { member: m, attendance: a } = data;
  const today = todayISO();
  const first = m.name.trim().split(/\s+/)[0] || "this person";
  const s = SHIFTS[m.shift];
  const next = data.upcomingSchedule[0];
  const docState = (["outstanding", "update-required", "expiring"] as const).find((st) => data.documents.some((d) => d.state === st)) ?? (data.documents.length ? "complete" : null);
  const ratings = useRatings();
  const [rating, setRating] = useState(false);
  // This person's row in this month's staff feedback (PC_Rate). Prototype: any sample profile gets one.
  const rateRow: Row | null = ratings.status !== "ready" ? null : isSampleClient() ? sampleRowFor(m, data.outletName) : ratings.items.find((r) => r.placementIds?.includes(m.id)) ?? null;
  const month = ratings.status === "ready" ? monthName(ratings.month) : "";
  const open = (v: View | null) => {
    url.set({ view: v ?? undefined });
    window.scrollTo(0, 0);
  };

  if (view) {
    return (
      <div className="pt">
        <div className="pt-top">
          <button type="button" className="pt-rb" aria-label="Back" onClick={() => open(null)}>{PtIcon.back(18)}</button>
          <div className="pt-tt">{TITLE[view]}</div>
          <PtBell />
        </div>
        <div className="pt-body" style={{ gap: 14 }}>
          {view === "assignment" ? (
            <div className="pt-card">
              {([
                ["Client", data.clientName || NOT_SET],
                ["Outlet", data.outletName || NOT_SET],
                ["Role", m.role || NOT_SET],
                ["Department", DEPARTMENT_LABEL[m.departmentId] ?? NOT_SET],
                ["Start date", monthYear(m.startDate)],
                ["Usual shift", s ? `${s.label} · ${short(s.start)} to ${short(s.end)}` : NOT_SET],
              ] as const).map(([k, v]) => <div key={k} className="pt-kv"><span>{k}</span><b>{v}</b></div>)}
              <div className="pt-kv"><span>Status</span><b><PtChip tone={m.assignmentStatus === "active" ? "ok" : "mu"}>{m.assignmentStatus === "active" ? "Active" : "Ended"}</PtChip></b></div>
            </div>
          ) : null}

          {view === "attendance" ? (
            <>
              <p className="m-0 text-[13px] text-(--pt-muted)">{isDate(a.from) && isDate(a.to) ? `Last 30 days, ${dayMonth(a.from)} – ${dayMonth(a.to)}` : "Last 30 days"}{a.scheduled ? ` · ${formatPercent(a.attendanceRate)} present` : ""}</p>
              {data.recentAttendance.length === 0 ? (
                <div className="pt-card px-4 py-5 text-[14px] text-(--pt-muted)">No attendance recorded for this period yet.</div>
              ) : (
                <div className="pt-card overflow-hidden">
                  {data.recentAttendance.map((r) => (
                    <div key={r.id} className="pt-row">
                      <span className="min-w-0 flex-1">
                        <span className="pt-nm">{day(r.date, today)}</span>
                        <span className="pt-sub">{r.clockIn ? `Clocked in ${formatClock(r.clockIn)}` : "No clock-in"}</span>
                      </span>
                      <PtChip tone={ATT[r.status].tone}>{ATT[r.status].label}</PtChip>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : null}

          {view === "shifts" ? (
            data.upcomingSchedule.length === 0 ? (
              <div className="pt-card px-4 py-5 text-[14px] text-(--pt-muted)">No upcoming shifts are scheduled.</div>
            ) : (
              <div className="pt-card overflow-hidden">
                {data.upcomingSchedule.map((x) => (
                  <div key={x.date} className="pt-row">
                    <span className="min-w-0 flex-1">
                      <span className="pt-nm">{day(x.date, today)}</span>
                      <span className="pt-sub">{SHIFTS[x.shift]?.label ?? "Shift"} · {short(x.start)} to {short(x.end)}</span>
                    </span>
                  </div>
                ))}
              </div>
            )
          ) : null}

          {view === "documents" ? (
            <>
              {data.documents.length === 0 ? (
                <div className="pt-card px-4 py-5 text-[14px] text-(--pt-muted)">No operational documents are shared with you for {first}.</div>
              ) : (
                <PcDocList ownerId={m.id} ownerName={m.name} docs={data.documents.map((d) => ({ name: d.document, sub: isDate(d.expiresOn) ? `Expires ${dayMonth(d.expiresOn)}` : "No expiry", chip: { tone: DOC[d.state].tone, label: DOC[d.state].label }, noFile: d.state === "outstanding" }))} />
              )}
              <p className="m-0 text-[13px] leading-[1.45] text-(--pt-muted)">Approved operational documents only. Identity and banking details are held by Beeliv.</p>
            </>
          ) : null}

          {view === "history" ? (
            data.history.length === 0 ? (
              <div className="pt-card px-4 py-5 text-[14px] text-(--pt-muted)">No assignment history shared yet.</div>
            ) : (
              <div className="pt-card overflow-hidden">
                {data.history.map((h) => (
                  <div key={h.id} className="pt-row">
                    <span className="min-w-0 flex-1">
                      <span className="pt-nm">{h.role} · {h.outletName}</span>
                      <span className="pt-sub">{monthYear(h.from)} – {h.to && isDate(h.to) ? monthYear(h.to) : "Present"}</span>
                    </span>
                    {h.to === null ? <PtChip tone="ok">Current</PtChip> : null}
                  </div>
                ))}
              </div>
            )
          ) : null}
        </div>
      </div>
    );
  }

  const tiles = [
    { n: a.scheduled ? formatPercent(a.attendanceRate) : "—", label: "Attendance", bg: "#dcf1e4", fg: "#1d6b3f" },
    { n: String(a.late), label: "Late", bg: "#f5ecd8", fg: "#7a5d1e" },
    { n: String(a.absent), label: "Absent", bg: "#ffe1e5", fg: "#8a0f1e" },
  ];
  const rows: { v: View; icon: ReactNode; title: string; sub: string; chip?: ReactNode }[] = [
    { v: "assignment", icon: ICON.pin, title: "Current assignment", sub: [data.outletName, s ? `${s.label} ${short(s.start)} to ${short(s.end)}` : ""].filter(Boolean).join(" · ") || NOT_SET },
    { v: "attendance", icon: ICON.clock, title: "Attendance", sub: a.scheduled ? `${a.present} present of ${a.scheduled} days` : "Nothing recorded yet" },
    { v: "shifts", icon: ICON.cal, title: "Upcoming shifts", sub: next ? `Next ${day(next.date, today)} · ${short(next.start)}` : "None scheduled" },
    { v: "documents", icon: ICON.doc, title: "Documents", sub: docState ? DOC[docState].line : "None shared yet", chip: docState && docState !== "complete" ? <PtChip tone={DOC[docState].tone}>{DOC[docState].label}</PtChip> : undefined },
    { v: "history", icon: ICON.hist, title: "Assignment history", sub: `Since ${monthYear(m.startDate)}` },
  ];
  return (
    <div className="pt">
      <div className="pt-top">
        <Link href="/client/workforce" className="pt-rb" aria-label="Back">{PtIcon.back(18)}</Link>
        <div className="pt-tt" />
        <PtBell />
      </div>
      <div className="pt-body pb-[110px]" style={{ gap: 14 }}>
        <div className="flex flex-col items-center gap-1 text-center">
          <PersonPhoto pt name={m.name} photoUrl={m.photoUrl} placementId={m.id} size={84} />
          <h1 className="mt-2 font-(family-name:--font-phone-serif) text-[24px] leading-tight font-semibold">{m.name}</h1>
          <span className="text-[14px] text-(--pt-muted)">{[m.role, data.outletName].filter(Boolean).join(" · ")}</span>
          <span className="mt-1.5 flex flex-wrap justify-center gap-1.5">
            <PtChip tone={m.assignmentStatus === "active" ? "ok" : "mu"}>{m.assignmentStatus === "active" ? "Active" : "Ended"}</PtChip>
            {docState && docState !== "complete" ? <PtChip tone={DOC[docState].tone}>{DOC[docState].label}</PtChip> : null}
          </span>
        </div>

        <div className="flex gap-2">
          {tiles.map((t) => (
            <button key={t.label} type="button" onClick={() => open("attendance")} className="min-w-0 flex-1 rounded-2xl px-2.5 py-3 text-center" style={{ background: t.bg }}>
              <b className="block text-[22px] tabular-nums" style={{ color: t.fg }}>{t.n}</b>
              <span className="mt-0.5 block text-[12.5px] font-semibold text-(--pt-ink-2)">{t.label}</span>
            </button>
          ))}
        </div>

        <div className="pt-card overflow-hidden">
          {rows.map((r) => (
            <button key={r.v} type="button" className="pt-row w-full text-left" onClick={() => open(r.v)}>
              {r.icon}
              <span className="min-w-0 flex-1">
                <span className="pt-nm">{r.title}</span>
                <span className="pt-sub">{r.sub}</span>
              </span>
              {r.chip}
              {PtIcon.chev(18)}
            </button>
          ))}
          {rateRow ? (
            <button type="button" className="pt-row w-full text-left" onClick={() => setRating(true)}>
              {ICON.star}
              <span className="min-w-0 flex-1">
                <span className="pt-nm">Staff feedback</span>
                <span className="pt-sub">{rateRow.rating ? `Rated for ${month}` : `Rate ${first} for ${month}`}</span>
              </span>
              {rateRow.rating ? <PcStars n={rateRow.rating.overall} size={14} /> : <PtChip tone="wn">Rate</PtChip>}
              {PtIcon.chev(18)}
            </button>
          ) : null}
        </div>
      </div>
      {rating && rateRow ? <PcRateSheet key={rateRow.personId} row={rateRow} month={month} onClose={() => setRating(false)} onSaved={() => { setRating(false); ratings.reload(); }} /> : null}
      <div className="pt-foot">
        <Link href="/client/support?reason=Staff%20concern" className="pt-pbtn flex items-center justify-center text-white!">Contact Beeliv about {first}</Link>
      </div>
    </div>
  );
}
