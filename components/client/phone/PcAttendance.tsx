"use client";

import Link from "next/link";
import { useState } from "react";
import { PtBell, PtChip, PtIcon, type PtTone } from "@/components/talent-phone/kit";
import { dayMonth, formatClock, todayISO, weekday } from "@/lib/client/format";
import type { AttendanceRecord, AttendanceStatus } from "@/lib/client/types";
import { PersonPhoto } from "../PersonPhoto";
import { resolveRange, type RangeValue } from "../charts";
import { CodeCard } from "../attendance/CheckinParts";
import { PcAttRecord } from "./PcAttRecord";
import { PcConfirm } from "./PcConfirm";
import { AttendanceError } from "../attendance/AttendanceStates";

/** What the bottom list shows: "checked-in" (On shift, the artifact's default) or one status picked from a tile. */
export type PcAttView = "checked-in" | AttendanceStatus;

const LIST = 5;

const minutes = (t?: string | null) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(t ?? ""));
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

/** Chip for one record, in the artifact's words: On time / Late 18m / Absent / On leave. */
function chipFor(r: AttendanceRecord): { tone: PtTone; text: string } {
  if (r.status === "late") {
    const a = minutes(r.clockIn);
    const b = minutes(r.shiftStart);
    const late = a !== null && b !== null && a > b ? a - b : null;
    return { tone: "wn", text: late ? `Late ${late >= 60 ? `${Math.floor(late / 60)}h ${late % 60}m` : `${late}m`}` : "Late" };
  }
  if (r.status === "absent") return { tone: "ro", text: "Absent" };
  if (r.status === "on-leave") return { tone: "in", text: "On leave" };
  return { tone: "ok", text: "On time" };
}

/**
 * Phone Attendance, translated 1:1 from the approved artifact screen PC_Attendance: title + day, search and bell;
 * the plum "Show check-in code" card; Today / Week / Month; four count tiles (On shift, Late, Absent, Leave);
 * "To confirm" (missed scans the manager can still fix); "On shift" with View all. A tile switches the bottom list
 * to that status. Same records and URL state as the desktop page (AttendanceBody).
 */
export function PcAttendance({
  load, retry, range, setRange, records, confirmRows, view, onView, scopeName, outletName,
}: {
  load: string;
  retry: () => void;
  range: RangeValue;
  setRange: (v: RangeValue) => void;
  /** Records in the selected period (outlet scope applied). */
  records: AttendanceRecord[];
  /** Records the To confirm list is drawn from (last 7 days). */
  confirmRows: AttendanceRecord[];
  view: PcAttView;
  onView: (v: PcAttView) => void;
  scopeName: string;
  /** Outlet name for a record ("" when one outlet is selected: rows then skip it). */
  outletName: (id: string) => string;
}) {
  const today = todayISO();
  const single = range.from === range.to;
  const [allConfirm, setAllConfirm] = useState(false);
  const [allList, setAllList] = useState(false);
  const [confirm, setConfirm] = useState<AttendanceRecord | null>(null);
  const [open, setOpen] = useState<AttendanceRecord | null>(null);

  const dayLine = single
    ? `${range.to === today ? "Today · " : ""}${weekday(range.to)} ${dayMonth(range.to)}`
    : `${dayMonth(range.from)} – ${dayMonth(range.to)}`;

  const count = (s: AttendanceStatus) => records.filter((r) => r.status === s).length;
  const onShift = records.filter((r) => r.clockIn !== null);
  const tiles: { key: PcAttView; n: number; label: string; bg: string; fg: string }[] = [
    { key: "checked-in", n: onShift.length, label: "On shift", bg: "#dcf1e4", fg: "#1d6b3f" },
    { key: "late", n: count("late"), label: "Late", bg: "#f5ecd8", fg: "#7a5d1e" },
    { key: "absent", n: count("absent"), label: "Absent", bg: "#ffe1e5", fg: "#8a0f1e" },
    { key: "on-leave", n: count("on-leave"), label: "Leave", bg: "#ebe6f7", fg: "#4f3aa8" },
  ];

  const toConfirm = confirmRows.filter((r) => r.canConfirm).sort((a, b) => b.date.localeCompare(a.date) || a.staffName.localeCompare(b.staffName));
  const listTitle = { "checked-in": "On shift", present: "On time", late: "Late", absent: "Absent", "on-leave": "On leave" }[view];
  const list = (view === "checked-in" ? onShift : records.filter((r) => r.status === view)).sort(
    (a, b) => b.date.localeCompare(a.date) || (minutes(a.clockIn) ?? 9999) - (minutes(b.clockIn) ?? 9999) || a.staffName.localeCompare(b.staffName),
  );
  const when = (r: AttendanceRecord) => (single ? "" : ` · ${weekday(r.date)} ${dayMonth(r.date)}`);
  const subFor = (r: AttendanceRecord) =>
    r.clockIn ? `Clocked in ${formatClock(r.clockIn)}${when(r)}` : `${[r.role, outletName(r.outletId)].filter(Boolean).join(" · ")}${when(r)}`;

  return (
    <div className="pt">
      <div className="pt-top">
        <h1 className="pt-h1 min-w-0 flex-1 truncate text-[26px]!">Attendance</h1>
        <Link href="/client/search" className="pt-rb" aria-label="Search">{PtIcon.search(18)}</Link>
        <PtBell />
      </div>

      <div className="pt-body" style={{ gap: 14 }}>
        <p className="-mt-2 mb-0 text-[13.5px] text-(--pt-muted)">{dayLine}</p>
        <CodeCard outletName={scopeName} />

        <div className="pt-seg" role="group" aria-label="View">
          {([["today", "Today"], ["7d", "Week"], ["30d", "Month"]] as const).map(([k, l]) => (
            <button key={k} type="button" aria-pressed={range.preset === k} onClick={() => setRange(resolveRange(k))}>{l}</button>
          ))}
        </div>

        {load === "loading" ? (
          <div role="status" aria-busy="true" aria-label="Loading attendance" className="flex flex-col gap-3.5">
            <div className="flex gap-2">{[0, 1, 2, 3].map((i) => <div key={i} className="ap-shimmer h-[66px] flex-1 rounded-2xl" />)}</div>
            <div className="ap-shimmer h-[140px] rounded-[20px]" />
            <div className="ap-shimmer h-[140px] rounded-[20px]" />
          </div>
        ) : null}
        {load === "error" || load === "restricted" ? <AttendanceError retry={retry} /> : null}
        {load === "empty" ? (
          <div className="pt-card px-5 py-7 text-center">
            <b className="block text-[16px]">No attendance for this period</b>
            <span className="mt-1 block text-[14px] text-(--pt-muted)">It appears once your staff are scheduled and clock in.</span>
          </div>
        ) : null}

        {load === "ready" ? (
          <>
            <div role="group" aria-label="Show" className="flex gap-2">
              {tiles.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  aria-pressed={view === t.key}
                  onClick={() => { setAllList(false); onView(view === t.key ? "checked-in" : t.key); }}
                  className="min-w-0 flex-1 rounded-2xl px-2.5 py-3 text-center"
                  style={{ background: t.bg, boxShadow: view === t.key && t.key !== "checked-in" ? `inset 0 0 0 2px ${t.fg}` : undefined }}
                >
                  <b className="block text-[22px] tabular-nums" style={{ color: t.fg }}>{t.n}</b>
                  <span className="mt-0.5 block text-[12.5px] font-semibold text-(--pt-ink-2)">{t.label}</span>
                </button>
              ))}
            </div>

            {toConfirm.length ? (
              <section className="flex flex-col gap-1.5" aria-labelledby="pc-confirm">
                <div className="flex items-center justify-between">
                  <h2 id="pc-confirm" className="pt-h2">To confirm</h2>
                  {toConfirm.length > LIST ? (
                    <button type="button" className="pt-link" onClick={() => setAllConfirm((v) => !v)}>{allConfirm ? "Show less" : "View all"}</button>
                  ) : null}
                </div>
                <div className="pt-card overflow-hidden">
                  {(allConfirm ? toConfirm : toConfirm.slice(0, LIST)).map((r) => (
                    <button key={r.id} type="button" className="pt-row w-full text-left" aria-label={`Confirm attendance for ${r.staffName}`} onClick={() => setConfirm(r)}>
                      <PersonPhoto pt name={r.staffName} placementId={r.memberId} size={40} />
                      <span className="min-w-0 flex-1">
                        <span className="pt-nm">{r.staffName}</span>
                        <span className="pt-sub">{[r.role, outletName(r.outletId)].filter(Boolean).join(" · ")}{r.date !== today ? ` · ${weekday(r.date)} ${dayMonth(r.date)}` : ""}</span>
                      </span>
                      {r.canConfirm === "out" ? <PtChip tone="wn">No scan out</PtChip> : <PtChip tone="ro">No scan · confirm</PtChip>}
                    </button>
                  ))}
                </div>
              </section>
            ) : null}

            <section className="flex flex-col gap-1.5" aria-labelledby="pc-list">
              <div className="flex items-center justify-between">
                <h2 id="pc-list" className="pt-h2">{listTitle}</h2>
                {list.length > LIST ? (
                  <button type="button" className="pt-link" onClick={() => setAllList((v) => !v)}>{allList ? "Show less" : "View all"}</button>
                ) : null}
              </div>
              {list.length === 0 ? (
                <div className="pt-card px-4 py-5 text-[14px] text-(--pt-muted)">
                  {view === "checked-in" ? "No one has clocked in yet." : `No one is ${listTitle.toLowerCase()} in this period.`}
                </div>
              ) : (
                <div className="pt-card overflow-hidden">
                  {(allList ? list : list.slice(0, LIST)).map((r) => {
                    const c = chipFor(r);
                    return (
                      <button key={r.id} type="button" className="pt-row w-full text-left" aria-label={`Attendance details for ${r.staffName}`} onClick={() => setOpen(r)}>
                        <PersonPhoto pt name={r.staffName} placementId={r.memberId} size={40} />
                        <span className="min-w-0 flex-1">
                          <span className="pt-nm">{r.staffName}</span>
                          <span className="pt-sub">{subFor(r)}</span>
                        </span>
                        <PtChip tone={c.tone}>{c.text}</PtChip>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
            <p className="m-0 px-1 text-[13px] leading-[1.45] text-(--pt-muted)">Tap a tile to see only those staff. Tap a person to see their times. If someone could not scan, confirm them under To confirm.</p>
          </>
        ) : null}
      </div>

      {confirm ? <PcConfirm r={confirm} outletName={outletName(confirm.outletId)} today={today} onClose={() => setConfirm(null)} /> : null}
      <PcAttRecord r={open} outletName={open ? outletName(open.outletId) : ""} today={today} onClose={() => setOpen(null)} />
    </div>
  );
}
