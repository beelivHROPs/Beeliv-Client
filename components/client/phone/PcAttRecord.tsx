"use client";

import Link from "next/link";
import { PtChip, type PtTone } from "@/components/talent-phone/kit";
import { PtSheet } from "@/components/talent-phone/PtSheets";
import { formatClock, fullDay } from "@/lib/client/format";
import { SHIFTS } from "@/lib/client/labels";
import { staffHref } from "@/lib/client/links";
import type { AttendanceRecord } from "@/lib/client/types";
import { PersonPhoto } from "../PersonPhoto";

/** The artifact's tile colours, reused for the note under the details (no new colours). */
const NOTE: Record<AttendanceRecord["status"], { text: string; bg: string; fg: string; chip: PtTone; label: string }> = {
  present: { text: "Clocked in on time for this shift.", bg: "#dcf1e4", fg: "#1d6b3f", chip: "ok", label: "On time" },
  late: { text: "Clocked in after the shift start time.", bg: "#f5ecd8", fg: "#7a5d1e", chip: "wn", label: "Late" },
  absent: { text: "No check-in was recorded for this shift.", bg: "#ffe1e5", fg: "#8a0f1e", chip: "ro", label: "Absent" },
  "on-leave": { text: "On approved leave for this day.", bg: "#ebe6f7", fg: "#4f3aa8", chip: "in", label: "On leave" },
};

const mins = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + (m || 0);
};
/** "3h 42m" between two clock times (overnight wraps past midnight). */
function span(a: string, b: string): string {
  let d = mins(b) - mins(a);
  if (d < 0) d += 24 * 60;
  return `${Math.floor(d / 60)}h ${d % 60}m`;
}
function nowClock(): string {
  const p = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Africa/Lagos" }).format(new Date());
  return p;
}

/**
 * Phone attendance record, translated from the approved artifact screen PC_AttRecord: a bottom sheet with the
 * person (photo, name, role · outlet, status chip), one card of Shift / Clock-in / Clock-out / Time worked, and a
 * coloured note. Read-only: Beeliv owns corrections.
 */
export function PcAttRecord({ r, outletName, today, onClose }: { r: AttendanceRecord | null; outletName: string; today: string; onClose: () => void }) {
  if (!r) return null;
  const n = NOTE[r.status];
  const band = SHIFTS[r.shift]?.label ?? "";
  const shift = r.shiftStart && r.shiftEnd ? [band, `${formatClock(r.shiftStart)} to ${formatClock(r.shiftEnd)}`].filter(Boolean).join(" · ") : band || "—";
  const onShiftNow = !!r.clockIn && !r.clockOut && r.date === today && r.note !== "incomplete";
  const out = r.clockOut ? formatClock(r.clockOut) : onShiftNow ? "Still on shift" : "Not recorded";
  const worked = r.clockIn && r.clockOut ? span(r.clockIn, r.clockOut) : r.clockIn && onShiftNow ? span(r.clockIn, nowClock()) : null;
  return (
    <PtSheet title="Attendance details" open onClose={onClose}>
      <div className="flex flex-col gap-3 pb-2">
        <div className="flex items-center gap-3">
          <PersonPhoto pt name={r.staffName} placementId={r.memberId} size={48} />
          <span className="min-w-0 flex-1">
            <b className="block truncate text-[16px]">{r.staffName}</b>
            <span className="block truncate text-[13.5px] text-(--pt-muted)">{[r.role, outletName].filter(Boolean).join(" · ")}</span>
          </span>
          <PtChip tone={n.chip}>{n.label}</PtChip>
        </div>
        <div className="pt-card">
          {r.date !== today ? <div className="pt-kv"><span>Date</span><b>{fullDay(r.date)}</b></div> : null}
          <div className="pt-kv"><span>Shift</span><b>{shift}</b></div>
          <div className="pt-kv"><span>Clock-in</span><b>{r.clockIn ? formatClock(r.clockIn) : "Not recorded"}</b></div>
          <div className="pt-kv"><span>Clock-out</span><b>{out}</b></div>
          {worked ? <div className="pt-kv"><span>Time worked</span><b>{worked}</b></div> : null}
        </div>
        <div className="flex items-start gap-2.5 rounded-2xl px-3.5 py-3 text-[13.5px] leading-snug" style={{ background: n.bg, color: n.fg }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-px shrink-0"><circle cx="12" cy="12" r="8" /><path d="M12 8v4l3 2" /></svg>
          <span className="text-(--pt-ink-2)">
            {n.text}
            {r.note === "left-early" ? " Left before the end of the shift." : ""}
            {r.note === "incomplete" ? " No check-out was recorded. Beeliv will correct it." : ""}
          </span>
        </div>
        <Link href={staffHref(r.memberId)} className="pt-link justify-center">View staff profile</Link>
      </div>
    </PtSheet>
  );
}
