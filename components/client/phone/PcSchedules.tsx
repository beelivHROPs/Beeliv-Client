"use client";

/**
 * Client Schedules on phones (design sheets PC_Schedules + PC_Shift). Back + "Schedules"; Week / Month toggle with the
 * outlet picker beside it; a strip of days (week) or a small month grid; then the chosen day's shifts as rows with a
 * colour bar, time, staff count and a filled / open chip. Tapping a shift opens it as its own page (no drawers on
 * phones): who is assigned and any open position Beeliv is filling. Read-only: schedules are prepared by Beeliv.
 */
import Link from "next/link";
import { useState } from "react";
import { PtBell, PtChip, PtIcon } from "@/components/talent-phone/kit";
import { addDays, dayMonth, formatClock, fullDay, monthYear, parseDate, plural, startOfWeek, todayISO, weekday } from "@/lib/client/format";
import type { ISODate, ScheduleShiftEntry, ShiftKey } from "@/lib/client/types";
import { PersonPhoto } from "../PersonPhoto";

const BAR: Record<ShiftKey, string> = { morning: "#1d6b3f", evening: "#7a5d1e", night: "#4f3aa8" };
const ALL = "all";

const range = (s: ScheduleShiftEntry) => `${formatClock(s.start)} to ${formatClock(s.end)}`;
const open = (s: ScheduleShiftEntry) => Math.max(0, s.required - s.assigned);

export function PcSchedules({
  shifts,
  status,
  view,
  anchor,
  onView,
  onDate,
  outlets,
  outletId,
  onOutlet,
  showOutlet,
}: {
  shifts: ScheduleShiftEntry[];
  status: string;
  view: "week" | "month";
  anchor: ISODate;
  onView: (v: "week" | "month") => void;
  onDate: (d: ISODate) => void;
  outlets: { id: string; name: string }[] | null;
  outletId: string;
  onOutlet: (id: string) => void;
  showOutlet: boolean;
}) {
  const [shift, setShift] = useState<ScheduleShiftEntry | null>(null);
  const today = todayISO();

  if (shift) return <PcShift s={shift} showOutlet={showOutlet} onBack={() => setShift(null)} />;

  const week = startOfWeek(anchor);
  const day = shifts.filter((s) => s.date === anchor).sort((a, b) => a.start.localeCompare(b.start));
  const has = (d: ISODate) => shifts.some((s) => s.date === d);
  const step = (dir: 1 | -1) => {
    if (view === "week") return onDate(addDays(anchor, dir * 7));
    const x = parseDate(anchor);
    const first = new Date(x.getFullYear(), x.getMonth() + dir, 1);
    onDate(`${first.getFullYear()}-${String(first.getMonth() + 1).padStart(2, "0")}-01`);
  };
  const period = view === "week" ? `${dayMonth(week)} - ${dayMonth(addDays(week, 6))}` : monthYear(anchor);

  return (
    <div className="pt">
      <div className="pt-top">
        <Link href="/client/more" className="pt-rb" aria-label="Back">{PtIcon.back(18)}</Link>
        <div className="pt-tt">Schedules</div>
        <PtBell />
      </div>
      <div className="pt-body" style={{ gap: 14 }}>
        <div className="flex items-center gap-2">
          <div className="pt-seg flex-1" role="group" aria-label="View">
            <button type="button" aria-pressed={view === "week"} onClick={() => onView("week")}>Week</button>
            <button type="button" aria-pressed={view === "month"} onClick={() => onView("month")}>Month</button>
          </div>
          {outlets && outlets.length > 1 ? (
            <label className="pt-pill relative inline-flex max-w-[45%] items-center">
              <span className="sr-only">Outlet</span>
              <span className="truncate">{outletId === ALL ? "All outlets" : (outlets.find((o) => o.id === outletId)?.name ?? "Outlet")} ▾</span>
              <select value={outletId} onChange={(e) => onOutlet(e.target.value)} className="absolute inset-0 opacity-0">
                <option value={ALL}>All outlets</option>
                {outlets.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </select>
            </label>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          <button type="button" className="pt-rb size-9!" aria-label={`Previous ${view}`} onClick={() => step(-1)}>{PtIcon.back(16)}</button>
          <b className="min-w-0 flex-1 text-center text-[15px]" aria-live="polite">{period}</b>
          <button type="button" className="pt-rb size-9!" aria-label={`Next ${view}`} onClick={() => step(1)}>{PtIcon.chev(16)}</button>
        </div>

        {view === "week" ? (
          <div className="flex gap-1.5">
            {Array.from({ length: 7 }, (_, i) => addDays(week, i)).map((d) => {
              const on = d === anchor;
              return (
                <button key={d} type="button" onClick={() => onDate(d)} aria-pressed={on} aria-label={fullDay(d)} className={`relative min-w-0 flex-1 rounded-[14px] py-2 text-center ${on ? "bg-(--pt-violet) text-white" : "border border-[#ece6ee] bg-white text-(--pt-ink)"}`}>
                  <span className="block text-[11.5px] font-bold uppercase opacity-80">{weekday(d)}</span>
                  <b className="block text-[17px]">{parseDate(d).getDate()}</b>
                  {has(d) && !on ? <span className="absolute bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full bg-(--pt-violet)" aria-hidden="true" /> : null}
                </button>
              );
            })}
          </div>
        ) : (
          <MonthGrid anchor={anchor} has={has} onDate={onDate} today={today} />
        )}

        {status === "loading" ? (
          <div className="pt-card h-[180px] animate-pulse" aria-busy="true" aria-label="Loading the schedule" />
        ) : (
          <section className="flex flex-col gap-1.5">
            <h2 className="pt-h2">{anchor === today ? "Today" : `${weekday(anchor)} ${dayMonth(anchor)}`}</h2>
            {day.length === 0 ? (
              <p className="pt-card m-0 px-4 py-5 text-center text-[14.5px] text-(--pt-muted)">No shifts this day.</p>
            ) : (
              <div className="pt-card overflow-hidden">
                {day.map((s) => {
                  const gap = open(s);
                  return (
                    <button key={s.id} type="button" onClick={() => setShift(s)} className="pt-row w-full items-stretch! border-x-0 border-b-0 bg-transparent text-left" aria-label={`${s.label} shift, ${range(s)}`}>
                      <span className="w-[5px] flex-none rounded-[3px]" style={{ background: BAR[s.shift] }} aria-hidden="true" />
                      <span className="min-w-0 flex-1 self-center">
                        <span className="pt-nm">{s.label}</span>
                        <span className="pt-sub">{range(s)} · {gap ? `${s.assigned} of ${s.required}` : plural(s.assigned, "staff", "staff")}{showOutlet ? ` · ${s.outletName}` : ""}</span>
                      </span>
                      <span className="self-center"><PtChip tone={gap ? "wn" : "ok"}>{gap ? `${s.assigned}/${s.required} · open` : `${s.assigned}/${s.required} filled`}</PtChip></span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        )}

        <Note />
      </div>
    </div>
  );
}

function MonthGrid({ anchor, has, onDate, today }: { anchor: ISODate; has: (d: ISODate) => boolean; onDate: (d: ISODate) => void; today: ISODate }) {
  const x = parseDate(anchor);
  const month = x.getMonth();
  const first = `${x.getFullYear()}-${String(month + 1).padStart(2, "0")}-01`;
  const start = startOfWeek(first);
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const weeks = days.findIndex((d, i) => i % 7 === 0 && parseDate(d).getMonth() !== month && i > 0);
  const shown = weeks > 0 ? days.slice(0, weeks) : days;
  return (
    <div className="pt-card p-2.5">
      <div className="grid grid-cols-7 pb-1 text-center text-[11px] font-bold text-(--pt-muted) uppercase">
        {shown.slice(0, 7).map((d) => <span key={d}>{weekday(d).slice(0, 2)}</span>)}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {shown.map((d) => {
          const inMonth = parseDate(d).getMonth() === month;
          const on = d === anchor;
          return (
            <button key={d} type="button" onClick={() => onDate(d)} aria-pressed={on} aria-label={fullDay(d)} className={`relative h-10 rounded-xl text-[14px] font-semibold ${on ? "bg-(--pt-violet) text-white" : d === today ? "bg-(--pt-tint) text-(--pt-violet)" : inMonth ? "text-(--pt-ink)" : "text-[#b9b1bb]"}`}>
              {parseDate(d).getDate()}
              {has(d) && !on ? <span className="absolute bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full bg-(--pt-violet)" aria-hidden="true" /> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Note() {
  return (
    <div className="flex items-start gap-2.5 rounded-2xl bg-[#f3e2eb] px-3.5 py-3 text-[13.5px] leading-snug text-(--pt-violet)">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-px shrink-0"><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></svg>
      <span className="text-(--pt-ink-2)">Schedules are prepared by your Beeliv team. Need a change? <Link href="/client/support" className="font-bold text-(--pt-violet)">Message Beeliv</Link></span>
    </div>
  );
}

/** One shift as its own page (PC_Shift content): who is assigned, and any open position Beeliv is filling. */
function PcShift({ s, showOutlet, onBack }: { s: ScheduleShiftEntry; showOutlet: boolean; onBack: () => void }) {
  const gap = open(s);
  return (
    <div className="pt">
      <div className="pt-top">
        <button type="button" className="pt-rb" aria-label="Back" onClick={onBack}>{PtIcon.back(18)}</button>
        <div className="pt-tt">{s.label} shift</div>
        <PtBell />
      </div>
      <div className="pt-body" style={{ gap: 14 }}>
        <p className="-mt-1 mb-0 text-[13.5px] text-(--pt-muted)">{weekday(s.date)} {dayMonth(s.date)} · {range(s)} · {s.outletName}</p>
        <div className="pt-card overflow-hidden">
          {s.staff.map((p) => (
            <Link key={p.memberId} href={`/client/workforce/${p.memberId}`} className="pt-row">
              <PersonPhoto pt name={p.name} photoUrl={p.photoUrl} placementId={p.memberId} size={40} />
              <span className="min-w-0 flex-1">
                <span className="pt-nm">{p.name}</span>
                <span className="pt-sub">{[p.role, showOutlet ? s.outletName : ""].filter(Boolean).join(" · ")}</span>
              </span>
              <PtChip tone="ok">Assigned</PtChip>
            </Link>
          ))}
          {Array.from({ length: gap }, (_, i) => (
            <div key={`open-${i}`} className="pt-row">
              <span className="flex size-10 flex-none items-center justify-center rounded-xl bg-[#f5ecd8] text-[#7a5d1e]">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="9" cy="9" r="3" /><path d="M3 19c.8-3.5 3.2-5 6-5s5.2 1.5 6 5" /><circle cx="17" cy="9" r="2.5" /></svg>
              </span>
              <span className="min-w-0 flex-1">
                <span className="pt-nm">Open position</span>
                <span className="pt-sub">Beeliv is filling this</span>
              </span>
              <PtChip tone="wn">Not yet filled</PtChip>
            </div>
          ))}
          {s.staff.length === 0 && gap === 0 ? <p className="m-0 px-4 py-5 text-center text-[14.5px] text-(--pt-muted)">No one is assigned yet.</p> : null}
        </div>
        <p className="m-0 px-1 text-[13px] leading-[1.45] text-(--pt-muted)">Tap a person to see their profile. Need a change to this shift? Message Beeliv from Support.</p>
      </div>
    </div>
  );
}
