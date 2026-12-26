"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { PtIcon } from "@/components/talent-phone/kit";
import { addDays, dayMonth, todayISO, weekday } from "@/lib/client/format";
import { useAttendanceRecords, useComplianceSummary, usePayrollVisibility, useRecruitmentSummary } from "@/lib/client/hooks";
import { attendanceHref, complianceHref, recruitmentHref } from "@/lib/client/links";
import { useOutletState } from "@/lib/client/outlet";
import { useWorkspacePrefs } from "@/lib/client/preferences";
import * as service from "@/lib/client/service";
import type { AttendanceRecord, ISODate, Loadable, WorkforceMember } from "@/lib/client/types";
import { useClientLive } from "../ClientLiveBoot";
import { PcBarChart, type PcBar } from "./PcBarChart";

type Preset = "7d" | "30d" | "month";
type Range = { from: ISODate; to: ISODate };

const svg = (d: ReactNode, s = 19) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);
const ICON = {
  clock: svg(<><circle cx="12" cy="12" r="8" /><path d="M12 8v4l3 2" /></>),
  star: svg(<path d="M12 4l2.4 5 5.6.7-4.1 3.8 1 5.5-4.9-2.7L7.1 19l1-5.5L4 9.7 9.6 9z" />),
  shield: svg(<path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z" />),
  cash: svg(<><rect x="3" y="6" width="18" height="12" rx="2" /><circle cx="12" cy="12" r="2.5" /></>),
  bars: svg(<path d="M5 19V9M12 19V5M19 19v-7" />, 20),
  list: svg(<><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r="1" /><circle cx="4.5" cy="12" r="1" /><circle cx="4.5" cy="18" r="1" /></>, 20),
  chev: svg(<path d="M9 6l6 6-6 6" />, 15),
};

/** The period for a seg choice, and the one just before it (for "Up 2% on last month"). */
function periods(p: Preset, today: ISODate): { cur: Range; prev: Range } {
  if (p === "month") {
    const first = `${today.slice(0, 8)}01` as ISODate;
    const prevTo = addDays(first, -1);
    return { cur: { from: first, to: today }, prev: { from: `${prevTo.slice(0, 8)}01` as ISODate, to: prevTo } };
  }
  const n = p === "7d" ? 7 : 30;
  const from = addDays(today, -(n - 1));
  return { cur: { from, to: today }, prev: { from: addDays(from, -n), to: addDays(from, -1) } };
}

type Count = { present: number; late: number; absent: number; leave: number; all: number };
const count = (rows: AttendanceRecord[]): Count => {
  const c = { present: 0, late: 0, absent: 0, leave: 0, all: rows.length };
  for (const r of rows) {
    if (r.status === "present") c.present++;
    else if (r.status === "late") c.late++;
    else if (r.status === "absent") c.absent++;
    else c.leave++;
  }
  return c;
};
/** The same rule as the desktop report: live = came (on time or late) of those due; sample = present of scheduled. Null = nobody due. */
const rateOf = (c: Count, live: boolean): number | null => {
  const of = live ? c.present + c.late + c.absent : c.all;
  if (!of) return null;
  return Math.round(((live ? c.present + c.late : c.present) / of) * 1000) / 10;
};
const pct = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)}%`;

/** Attendance rate bars: each day for 7 days, each week (from the period start) for 30 days or the month. Buckets with nobody due are left out, never drawn as 0. */
function buckets(rows: AttendanceRecord[], r: Range, daily: boolean, live: boolean): PcBar[] {
  const out: PcBar[] = [];
  for (let start = r.from; start <= r.to; start = addDays(start, daily ? 1 : 7)) {
    const end = daily ? start : addDays(start, 6) > r.to ? r.to : addDays(start, 6);
    const v = rateOf(count(rows.filter((x) => x.date >= start && x.date <= end)), live);
    if (v !== null) out.push({ key: start, label: daily ? weekday(start) : dayMonth(start), value: v, title: daily ? dayMonth(start) : `${dayMonth(start)} – ${dayMonth(end)}` });
  }
  return out;
}

/** Records for every outlet the user may see (not the current outlet scope): Compare is outlets side by side. */
function useAllOutlets<T>(load: () => Promise<T>, deps: unknown[]): Loadable<T> {
  const [res, setRes] = useState<{ key: string; data: T | null; failed: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const key = `${deps.join("|")}:${attempt}`;
  useEffect(() => {
    let off = false;
    load().then((data) => !off && setRes({ key, data, failed: false }), () => !off && setRes({ key, data: null, failed: true }));
    return () => { off = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` carries the inputs
  }, [key]);
  const retry = () => setAttempt((a) => a + 1);
  if (!res || res.key !== key) return { data: null, status: "loading", retry };
  if (res.failed) return { data: null, status: "error", retry };
  return { data: res.data, status: "ready", retry };
}

function Seg<K extends string>({ value, onChange, items }: { value: K; onChange: (k: K) => void; items: [K, string][] }) {
  return (
    <div className="pt-seg" role="group" aria-label="View">
      {items.map(([k, l]) => (
        <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)}>{l}</button>
      ))}
    </div>
  );
}

function Top({ title, back }: { title: string; back: string | (() => void) }) {
  return (
    <div className="pt-top">
      {typeof back === "string" ? (
        <Link href={back} className="pt-rb" aria-label="Back">{PtIcon.back(18)}</Link>
      ) : (
        <button type="button" className="pt-rb" aria-label="Back" onClick={back}>{PtIcon.back(18)}</button>
      )}
      <div className="pt-tt">{title}</div>
      <span style={{ width: 40 }} />
    </div>
  );
}

const SEG: [Preset, string][] = [["7d", "7 days"], ["30d", "30 days"], ["month", "Month"]];

/**
 * Phone Analytics, translated 1:1 from the approved sheets PC_Analytics, PC_AnalyticsAttendance and PC_Compare:
 * four big tiles (Attendance → its own page; Awaiting feedback, Docs complete, Not paid yet → their pages, as the sheet
 * links them), then Compare outlets when there is more than one outlet. Real figures only, from the same hooks the
 * desktop report and the operational pages use. Sub-pages are ?view=attendance / ?view=compare, so Back works.
 */
export function PcAnalytics() {
  const view = useSearchParams().get("view");
  const go = (v: string | null) => window.history.pushState(null, "", v ? `/client/analytics?view=${v}` : "/client/analytics");
  const [preset, setPreset] = useState<Preset>(useWorkspacePrefs().defaultRange);
  if (view === "compare") return <Compare back={() => go(null)} />;
  if (view === "attendance") return <Attendance preset={preset} setPreset={setPreset} back={() => go(null)} />;
  return <Overview preset={preset} setPreset={setPreset} open={go} />;
}

function Tile({ href, onClick, bg, fg, icon, value, label }: { href?: string; onClick?: () => void; bg: string; fg: string; icon: ReactNode; value: ReactNode; label: string }) {
  const cls = `pc-tile flex min-h-[118px] flex-col justify-between rounded-[22px] p-3.5 text-left text-[#1f1a20] ${bg}`;
  const inner = (
    <>
      <span className="flex size-[38px] items-center justify-center rounded-xl bg-white shadow-[0_2px_6px_rgba(40,20,30,.08)]" style={{ color: fg }}>{icon}</span>
      <span className="block">
        <b className="block text-[28px] leading-none tracking-[-.01em] tabular-nums">{value}</b>
        <span className="mt-1.5 flex items-center justify-between text-[13.5px] font-semibold text-[#4a434c]">{label}{ICON.chev}</span>
      </span>
    </>
  );
  return href ? <Link href={href} className={cls}>{inner}</Link> : <button type="button" onClick={onClick} className={cls}>{inner}</button>;
}

function Overview({ preset, setPreset, open }: { preset: Preset; setPreset: (p: Preset) => void; open: (v: string) => void }) {
  const live = useClientLive();
  const today = todayISO();
  const { cur } = periods(preset, today);
  const att = useAttendanceRecords(cur.from, cur.to);
  const rec = useRecruitmentSummary();
  const comp = useComplianceSummary();
  const pay = usePayrollVisibility();
  const { outlets } = useOutletState();

  const show = (l: Loadable<unknown>, v: () => ReactNode) => (l.status === "loading" ? "…" : l.status === "error" || l.status === "restricted" ? "-" : v());
  const rate = att.status === "ready" && att.data ? rateOf(count(att.data), live) : null;
  const names = outlets.map((o) => o.name);

  return (
    <div className="pt">
      <Top title="Analytics" back="/client/more" />
      <div className="pt-body" style={{ gap: 14 }}>
        <Seg value={preset} onChange={setPreset} items={SEG} />
        <div className="grid grid-cols-2 gap-3">
          <Tile onClick={() => open("attendance")} bg="bg-[#dcf1e4]" fg="#1d6b3f" icon={ICON.clock} value={show(att, () => (rate === null ? "-" : pct(rate)))} label="Attendance" />
          <Tile href={recruitmentHref({ status: "awaiting-feedback" })} bg="bg-[#f3e2eb]" fg="#6f294f" icon={ICON.star} value={show(rec, () => rec.data?.awaitingFeedback ?? 0)} label="Awaiting feedback" />
          <Tile href={complianceHref()} bg="bg-[#e0edf7]" fg="#1f5f8b" icon={ICON.shield} value={show(comp, () => (comp.data?.total ? `${comp.data.percentComplete}%` : "-"))} label="Docs complete" />
          <Tile href="/client/payroll" bg="bg-[#f5ecd8]" fg="#7a5d1e" icon={ICON.cash} value={show(pay, () => pay.data?.upcoming.length ?? 0)} label="Not paid yet" />
        </div>
        {outlets.length > 1 ? (
          <div className="pt-card overflow-hidden">
            <button type="button" onClick={() => open("compare")} className="pt-row w-full border-0 bg-transparent text-left">
              <span className="pt-ic bg-[#ebe6f7] text-[#4f3aa8]">{ICON.bars}</span>
              <span className="min-w-0 flex-1">
                <span className="pt-nm">Compare outlets</span>
                <span className="pt-sub">{names.length === 2 ? `${names[0]} and ${names[1]} side by side` : `All ${names.length} outlets side by side`}</span>
              </span>
              {PtIcon.chev(16)}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function Attendance({ preset, setPreset, back }: { preset: Preset; setPreset: (p: Preset) => void; back: () => void }) {
  const live = useClientLive();
  const { cur, prev } = periods(preset, todayISO());
  const now = useAttendanceRecords(cur.from, cur.to);
  const before = useAttendanceRecords(prev.from, prev.to);
  const rows = useMemo(() => now.data ?? [], [now.data]);
  const c = count(rows);
  const rate = rateOf(c, live);
  const was = before.data ? rateOf(count(before.data), live) : null;
  const bars = useMemo(() => buckets(rows, cur, preset === "7d", live), [rows, cur.from, cur.to, preset, live]); // eslint-disable-line react-hooks/exhaustive-deps
  const word = preset === "month" ? "last month" : preset === "7d" ? "the 7 days before" : "the 30 days before";
  const diff = rate !== null && was !== null ? Math.round((rate - was) * 10) / 10 : null;
  const line = diff === null ? `${c.all} staff-days in this period` : diff === 0 ? `Same as ${word}` : `${diff > 0 ? "Up" : "Down"} ${pct(Math.abs(diff))} on ${word}`;

  const tiles = [
    { k: "present" as const, n: c.present, l: "Present", bg: "#dcf1e4", fg: "#1d6b3f" },
    { k: "late" as const, n: c.late, l: "Late", bg: "#f5ecd8", fg: "#7a5d1e" },
    { k: "absent" as const, n: c.absent, l: "Absent", bg: "#ffe1e5", fg: "#8a0f1e" },
  ];

  return (
    <div className="pt">
      <Top title="Attendance" back={back} />
      <div className="pt-body" style={{ gap: 14 }}>
        <Seg value={preset} onChange={setPreset} items={SEG} />
        {now.status === "loading" ? (
          <div className="pt-card h-[216px] animate-pulse" aria-busy="true" aria-label="Loading attendance" />
        ) : now.status === "error" || now.status === "restricted" ? (
          <div className="pt-card px-4 py-6 text-center">
            <p className="m-0 text-[14px] text-(--pt-muted)">We couldn&apos;t load attendance.</p>
            <button type="button" className="pt-gbtn mt-3" onClick={now.retry}>Try again</button>
          </div>
        ) : rate === null ? (
          <p className="pt-card m-0 px-4 py-6 text-center text-[14px] text-(--pt-muted)">No attendance in this period yet. It shows here once staff are due on shift.</p>
        ) : (
          <>
            <PcBarChart
              caption="Attendance rate"
              value={pct(rate)}
              line={line}
              lineTone={diff === null || diff === 0 ? undefined : diff > 0 ? "good" : "bad"}
              bars={bars}
              summary={`Attendance rate ${pct(rate)} from ${dayMonth(cur.from)} to ${dayMonth(cur.to)}.${bars.length ? ` Latest: ${pct(bars[bars.length - 1].value)}.` : ""}`}
            />
            <div className="flex gap-2">
              {tiles.map((t) => (
                <Link key={t.k} href={attendanceHref({ status: t.k })} className="min-w-0 flex-1 rounded-2xl px-2.5 py-3 text-center" style={{ background: t.bg }}>
                  <b className="block text-[22px] tabular-nums" style={{ color: t.fg }}>{t.n}</b>
                  <span className="mt-0.5 block text-[12.5px] font-semibold text-[#4a434c]">{t.l}</span>
                </Link>
              ))}
            </div>
          </>
        )}
        <div className="pt-card overflow-hidden">
          <Link href={attendanceHref()} className="pt-row">
            <span className="pt-ic bg-[#efecf1] text-[#4a434c]">{ICON.list}</span>
            <span className="min-w-0 flex-1">
              <span className="pt-nm">See the records</span>
              <span className="pt-sub">Every staff-day in this period</span>
            </span>
            {PtIcon.chev(16)}
          </Link>
        </div>
      </div>
    </div>
  );
}

type Metric = "attendance" | "hours" | "staff";
const FILL = ["#6f294f", "#b59a5b"];
const mins = (t?: string | null) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(t ?? ""));
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

function Compare({ back }: { back: () => void }) {
  const live = useClientLive();
  const [metric, setMetric] = useState<Metric>("attendance");
  const { outlets } = useOutletState();
  const today = todayISO();
  const from = addDays(today, -29);
  const att = useAllOutlets<AttendanceRecord[]>(() => service.getAttendanceRecords("all", { from, to: today }), [from, today]);
  const staff = useAllOutlets<WorkforceMember[]>(() => service.getWorkforce("all"), ["staff"]);
  const src = metric === "staff" ? staff : att;

  const rows = useMemo(() => {
    return outlets.map((o) => {
      if (metric === "staff") {
        const n = (staff.data ?? []).filter((m) => m.outletId === o.id && m.assignmentStatus === "active").length;
        return { id: o.id, name: o.name, value: n, text: String(n) };
      }
      const mine = (att.data ?? []).filter((r) => r.outletId === o.id);
      if (metric === "hours") {
        let m = 0;
        for (const r of mine) {
          const a = mins(r.clockIn);
          const b = mins(r.clockOut);
          if (a !== null && b !== null) m += b >= a ? b - a : b + 1440 - a; // a night shift ends after midnight
        }
        const h = Math.round(m / 60);
        return { id: o.id, name: o.name, value: h, text: `${h.toLocaleString("en-NG")} h` };
      }
      const r = rateOf(count(mine), live);
      return { id: o.id, name: o.name, value: r ?? 0, text: r === null ? "-" : pct(r) };
    });
  }, [outlets, metric, att.data, staff.data, live]);
  const max = metric === "attendance" ? 100 : Math.max(1, ...rows.map((r) => r.value));
  const none = metric === "hours" ? rows.every((r) => r.value === 0) : metric === "attendance" ? rows.every((r) => r.text === "-") : rows.every((r) => r.value === 0);
  const hint = metric === "attendance" ? "Attendance rate, last 30 days." : metric === "hours" ? "Hours worked from check-in to check-out, last 30 days." : "Staff assigned now.";

  return (
    <div className="pt">
      <Top title="Compare outlets" back={back} />
      <div className="pt-body" style={{ gap: 14 }}>
        <Seg value={metric} onChange={setMetric} items={[["attendance", "Attendance"], ["hours", "Hours"], ["staff", "Staff"]]} />
        {src.status === "loading" ? (
          <div className="pt-card h-[140px] animate-pulse" aria-busy="true" aria-label="Loading" />
        ) : src.status === "error" ? (
          <div className="pt-card px-4 py-6 text-center">
            <p className="m-0 text-[14px] text-(--pt-muted)">We couldn&apos;t load this.</p>
            <button type="button" className="pt-gbtn mt-3" onClick={src.retry}>Try again</button>
          </div>
        ) : none ? (
          <p className="pt-card m-0 px-4 py-6 text-center text-[14px] text-(--pt-muted)">{metric === "hours" ? "No hours recorded in the last 30 days yet." : metric === "staff" ? "No staff assigned yet." : "No attendance in the last 30 days yet."}</p>
        ) : (
          <div className="pt-card flex flex-col gap-3.5" style={{ padding: 16 }}>
            {rows.map((r, i) => (
              <div key={r.id}>
                <div className="flex justify-between gap-3 text-[14.5px] font-bold">
                  <span className="min-w-0 truncate">{r.name}</span>
                  <span className="tabular-nums">{r.text}</span>
                </div>
                <div className="pc-track mt-1.5 h-3 rounded-md bg-[#f1eef3]" aria-hidden="true">
                  <div className="h-3 rounded-md" style={{ width: `${Math.min(100, (r.value / max) * 100)}%`, background: FILL[i % 2] }} />
                </div>
              </div>
            ))}
          </div>
        )}
        <p className="m-0 px-1 text-[13px] leading-[1.45] text-(--pt-muted)">{hint}</p>
      </div>
    </div>
  );
}
