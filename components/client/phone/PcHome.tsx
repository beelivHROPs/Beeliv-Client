"use client";

/**
 * Client phone Home (Stage 3, artifact PC_Home). Top: photo, greeting + name, search, bell. Then the scope line, the wine
 * "needs you" hero, four day tiles (On shift / Late / Absent / On leave), Today's workforce (segmented, rows), Today's
 * schedule, Recruitment & staffing needs, the payroll + documents tiles, Staff by department and Recent activity.
 * Real data only, from the same hooks the desktop Overview cards use. A section whose backend is not live yet is left out
 * (never a fake number). Desktop keeps the approved Overview unchanged.
 */
import Link from "next/link";
import { useMemo, useState } from "react";
import { PtAvatar, PtBell, PtChip, PtIcon, type PtTone } from "@/components/talent-phone/kit";
import { useAttendanceRecords, useClientSession, useComplianceSummary, usePayrollVisibility, useRecentActivity, useRecruitmentSummary, useScheduleCoverage, useWorkforceDistribution } from "@/lib/client/hooks";
import { dayMonth, formatClockRange, fullDate, greetingForNow, timeAgo, todayISO } from "@/lib/client/format";
import { attendanceHref, complianceHref, NEW_REQUEST_HREF, recruitmentHref, requestHref, SCHEDULES_HREF, staffHref } from "@/lib/client/links";
import { SHIFTS } from "@/lib/client/labels";
import type { AttendanceRecord, AttendanceStatus, ClientOverview } from "@/lib/client/types";
import { usePilotHidden } from "@/lib/pilot/context";
import { useOwnPhoto } from "@/lib/shared/own-photo";
import { useClientLive, useLiveNoData } from "../ClientLiveBoot";
import { PersonPhoto } from "../PersonPhoto";

const svg = (d: React.ReactNode, size = 20) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);
const ICON = {
  star: svg(<path d="M12 4l2.4 5 5.6.7-4.1 3.8 1 5.5-4.9-2.7L7.1 19l1-5.5L4 9.7 9.6 9z" />, 15),
  chev: svg(<path d="M9 6l6 6-6 6" />, 16),
  sun: svg(<><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4" /></>),
  clock: svg(<><circle cx="12" cy="12" r="8" /><path d="M12 8v4l3 2" /></>),
  moon: svg(<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />),
  bag: svg(<><rect x="4" y="7" width="16" height="12" rx="2" /><path d="M9 7V5h6v2" /></>),
  cash: svg(<><rect x="3" y="6" width="18" height="12" rx="2" /><circle cx="12" cy="12" r="2.5" /></>, 19),
  shield: svg(<path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z" />, 19),
  send: svg(<path d="M4 12l16-7-6 16-3-6z" />, 18),
  check: svg(<path d="M5 12l5 5 9-10" />, 18),
  cal: svg(<><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></>, 18),
};

const ATT: Record<AttendanceStatus, { tone: PtTone; label: string }> = {
  present: { tone: "ok", label: "Present" },
  late: { tone: "wn", label: "Late" },
  absent: { tone: "ro", label: "Absent" },
  "on-leave": { tone: "in", label: "On leave" },
};

type Tab = "on-shift" | "absent" | "on-leave";
const inTab = (r: AttendanceRecord, t: Tab) => (t === "on-shift" ? r.clockIn !== null : t === "absent" ? r.status === "absent" : r.status === "on-leave");

function Head({ title, href, link }: { title: string; href?: string; link?: string }) {
  return (
    <div className="flex items-center justify-between">
      <h2 className="pt-h2">{title}</h2>
      {href && link ? <Link href={href} className="pt-link">{link}</Link> : null}
    </div>
  );
}

function Tile({ bg, fg, icon }: { bg: string; fg: string; icon: React.ReactNode }) {
  return <span className="flex size-10 flex-none items-center justify-center rounded-xl" style={{ background: bg, color: fg }}>{icon}</span>;
}

export function PcHome({ ov }: { ov: ClientOverview }) {
  const hidden = usePilotHidden();
  const noData = useLiveNoData();
  const { data: session } = useClientSession();
  const live = useClientLive();
  const own = useOwnPhoto("client", live);
  const today = todayISO();
  const att = useAttendanceRecords(today, today);
  const cover = useScheduleCoverage(today);
  const rec = useRecruitmentSummary();
  const comp = useComplianceSummary();
  const pay = usePayrollVisibility();
  const dist = useWorkforceDistribution();
  const act = useRecentActivity();
  const [tab, setTab] = useState<Tab>("on-shift");

  const items = ov.attention.filter((i) => !hidden(i.href));
  const first = items[0];
  const records = useMemo(() => att.data ?? [], [att.data]);
  const counts = useMemo(() => ({ "on-shift": records.filter((r) => inTab(r, "on-shift")).length, absent: records.filter((r) => inTab(r, "absent")).length, "on-leave": records.filter((r) => inTab(r, "on-leave")).length }), [records]);
  const rows = records.filter((r) => inTab(r, tab)).slice(0, 4);

  const attOff = hidden(attendanceHref()) || noData(attendanceHref());
  const recOff = hidden(recruitmentHref()) || noData("/client/recruitment");
  const payOff = hidden("/client/payroll") || noData("/client/payroll");
  const compOff = hidden("/client/compliance") || noData("/client/compliance");
  const nextPay = pay.data?.upcoming[0] ?? null;
  const depts = (dist.data ?? []).filter((d) => d.count > 0);
  const maxDept = Math.max(1, ...depts.map((d) => d.count));
  const positions = (rec.data?.positions ?? []).slice(0, 3);
  const activity = (act.data ?? []).filter((a) => !hidden(a.href)).slice(0, 3);

  return (
    <div className="pt">
      <div className="pt-top gap-3">
        <Link href="/client/settings" aria-label="Your account">
          <PtAvatar size={48} src={own ?? session?.user.avatarUrl ?? null} />
        </Link>
        <div className="min-w-0 flex-1">
          <span className="block text-[13.5px] text-(--pt-muted)">{greetingForNow()}</span>
          <h1 className="pt-h1 truncate text-[25px]!">{ov.greetingName}</h1>
        </div>
        <Link href="/client/search" className="pt-rb" aria-label="Search">{PtIcon.search(18)}</Link>
        <PtBell />
      </div>

      <div className="pt-body" style={{ gap: 14 }}>
        <span className="-mt-1 text-[13.5px] font-bold text-(--pt-ink-2)">{ov.scopeLabel}</span>

        <div className="relative overflow-hidden rounded-[24px] bg-[#6f294f] p-[18px] text-white shadow-[0_18px_34px_-18px_rgba(74,24,52,.55)]">
          <span aria-hidden="true" className="absolute -top-10 -right-10 size-[150px] rounded-full border-[1.5px] border-[rgba(214,190,130,.45)]" />
          <span aria-hidden="true" className="absolute top-[22px] -right-1.5 size-20 rounded-full bg-[rgba(214,190,130,.16)]" />
          <div className="relative flex items-center gap-2 text-[12px] font-bold tracking-[.07em] text-[#e9d7a6] uppercase">
            {ICON.star}
            {items.length === 0 ? "All clear" : items.length === 1 ? "1 thing needs you" : `${items.length} things need you`}
          </div>
          <div className="relative mt-2 text-[20px] leading-tight font-bold text-white">{first ? first.title : "You're all caught up"}</div>
          <p className="relative mt-1 mb-0 text-[14px] text-white/90">{first?.detail || "Nothing needs your attention right now."}</p>
          {first ? (
            <Link href={first.href} className="relative mt-3.5 inline-flex h-11 items-center gap-1.5 rounded-full bg-white px-5 text-[14.5px] font-bold text-[#6f294f]!">
              Review {ICON.chev}
            </Link>
          ) : null}
        </div>

        {attOff ? null : (
          <div className="flex gap-2">
            {([
              ["On shift", ov.checkedIn, "#dcf1e4", "#1d6b3f", attendanceHref({ date: "today", status: "checked-in" })],
              ["Late", ov.metrics.late, "#f5ecd8", "#7a5d1e", attendanceHref({ date: "today", status: "late" })],
              ["Absent", ov.metrics.absent, "#ffe1e5", "#8a0f1e", attendanceHref({ date: "today", status: "absent" })],
              ["On leave", ov.metrics.onLeave, "#e0edf7", "#1f5f8b", attendanceHref({ date: "today", status: "on-leave" })],
            ] as const).map(([label, n, bg, fg, href]) => (
              <Link key={label} href={href} className="min-w-0 flex-1 rounded-2xl px-2.5 py-3 text-center" style={{ background: bg }}>
                <b className="block text-[22px] tabular-nums" style={{ color: fg }}>{n}</b>
                <span className="mt-0.5 block text-[12.5px] font-semibold text-[#4a434c]">{label}</span>
              </Link>
            ))}
          </div>
        )}

        {attOff || att.status !== "ready" ? null : (
          <section className="flex flex-col gap-1.5">
            <Head title="Today's workforce" href={attendanceHref({ date: "today" })} link="View all" />
            <div className="pt-seg" role="group" aria-label="Today">
              <button type="button" aria-pressed={tab === "on-shift"} onClick={() => setTab("on-shift")}>On shift {counts["on-shift"]}</button>
              <button type="button" aria-pressed={tab === "absent"} onClick={() => setTab("absent")}>Absent {counts.absent}</button>
              <button type="button" aria-pressed={tab === "on-leave"} onClick={() => setTab("on-leave")}>On leave {counts["on-leave"]}</button>
            </div>
            <div className="pt-card overflow-hidden">
              {rows.length === 0 ? (
                <p className="m-0 px-4 py-5 text-center text-[14px] text-(--pt-muted)">{tab === "absent" ? "No one is recorded absent today." : tab === "on-leave" ? "No one is on leave today." : "No one has clocked in yet."}</p>
              ) : (
                rows.map((r) => (
                  <Link key={r.id} href={staffHref(r.memberId)} className="pt-row">
                    <PersonPhoto pt name={r.staffName} placementId={r.memberId} size={40} />
                    <span className="min-w-0 flex-1">
                      <span className="pt-nm">{r.staffName}</span>
                      <span className="pt-sub">{r.role} · {SHIFTS[r.shift]?.label ?? "Shift"}</span>
                    </span>
                    <PtChip tone={ATT[r.status].tone}>{ATT[r.status].label}</PtChip>
                  </Link>
                ))
              )}
            </div>
          </section>
        )}

        {hidden(SCHEDULES_HREF) || cover.status !== "ready" || (cover.data ?? []).length === 0 ? null : (
          <section className="flex flex-col gap-1.5">
            <Head title="Today's schedule" href={SCHEDULES_HREF} link="Week" />
            <div className="pt-card overflow-hidden">
              {(cover.data ?? []).map((s) => (
                <Link key={s.shift} href={SCHEDULES_HREF} className="pt-row">
                  {s.shift === "morning" ? <Tile bg="#f4efe3" fg="#4a434c" icon={ICON.sun} /> : s.shift === "night" ? <Tile bg="var(--pt-lav)" fg="var(--pt-violet)" icon={ICON.moon} /> : <Tile bg="var(--pt-lav)" fg="var(--pt-violet)" icon={ICON.clock} />}
                  <span className="min-w-0 flex-1">
                    <span className="pt-nm">{s.label} · {formatClockRange(s.start, s.end).replace(/ - /g, " to ")}</span>
                    <span className="pt-sub">{s.assigned} staff{s.required ? ` of ${s.required} needed` : ""}</span>
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {recOff || rec.status !== "ready" || positions.length === 0 ? null : (
          <section className="flex flex-col gap-1.5">
            <Head title="Recruitment & staffing needs" href={requestHref()} link="All" />
            <div className="pt-card overflow-hidden">
              {positions.map((p) => {
                const ready = p.candidatesReady > 0;
                return (
                  <Link key={p.id} href={ready ? recruitmentHref({ status: "awaiting-feedback" }) : p.requestId ? requestHref(p.requestId) : recruitmentHref()} className="pt-row">
                    <Tile bg={ready ? "#f3e2eb" : "#efecf1"} fg={ready ? "#6f294f" : "#4a434c"} icon={ICON.bag} />
                    <span className="min-w-0 flex-1">
                      <span className="pt-nm">{p.openings} {p.title.toLowerCase()} · {p.outletName}</span>
                      <span className="pt-sub">{ready ? `${p.candidatesReady} candidate${p.candidatesReady === 1 ? "" : "s"} ready for you` : "Beeliv is shortlisting"}</span>
                    </span>
                    {ready ? <PtChip tone="wn">Review</PtChip> : <PtChip tone="in">In progress</PtChip>}
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {(payOff || !nextPay) && (compOff || comp.status !== "ready") ? null : (
          <div className="grid grid-cols-2 gap-3">
            {payOff || !nextPay ? null : (
              <Link href="/client/payroll" className={`flex min-h-[118px] flex-col justify-between rounded-[22px] bg-[#f5ecd8] p-3.5 ${compOff || comp.status !== "ready" ? "col-span-2" : ""}`}>
                <span className="flex size-[38px] items-center justify-center rounded-xl bg-white text-(--pt-violet) shadow-[0_2px_6px_rgba(40,20,30,.08)]">{ICON.cash}</span>
                <span>
                  <b className="block text-[28px] leading-none tracking-[-.01em]">{dayMonth(nextPay.scheduledDate)}</b>
                  <span className="mt-1.5 flex items-center justify-between text-[13.5px] font-semibold text-[#4a434c]">Next payroll · {nextPay.workforceIncluded} staff {ICON.chev}</span>
                </span>
              </Link>
            )}
            {compOff || comp.status !== "ready" || !comp.data ? null : (
              <Link href={complianceHref()} className={`flex min-h-[118px] flex-col justify-between rounded-[22px] bg-[#dcf1e4] p-3.5 ${payOff || !nextPay ? "col-span-2" : ""}`}>
                <span className="flex size-[38px] items-center justify-center rounded-xl bg-white text-(--pt-violet) shadow-[0_2px_6px_rgba(40,20,30,.08)]">{ICON.shield}</span>
                <span>
                  <b className="block text-[28px] leading-none tracking-[-.01em]">{comp.data.percentComplete}%</b>
                  <span className="mt-1.5 flex items-center justify-between text-[13.5px] font-semibold text-[#4a434c]">Documents complete {ICON.chev}</span>
                </span>
              </Link>
            )}
          </div>
        )}

        {depts.length === 0 ? null : (
          <section className="flex flex-col gap-1.5">
            <Head title="Staff by department" />
            <div className="pt-card flex flex-col gap-3 px-4 py-3.5">
              {depts.map((d) => (
                <span key={d.departmentId} className="flex items-center gap-2.5 text-[14px]">
                  <span className="w-[92px] flex-none truncate font-semibold text-[#4a434c]">{d.label}</span>
                  <span className="h-2.5 flex-1 rounded-[5px] bg-[#f3eef1]">
                    <span className="block h-2.5 rounded-[5px] bg-[#6f294f]" style={{ width: `${Math.round((d.count / maxDept) * 100)}%` }} />
                  </span>
                  <b className="w-[22px] text-right tabular-nums">{d.count}</b>
                </span>
              ))}
            </div>
          </section>
        )}

        {activity.length === 0 ? null : (
          <section className="flex flex-col gap-1.5">
            <Head title="Recent activity" />
            <div className="pt-card overflow-hidden">
              {activity.map((a) => {
                const t = a.kind === "candidates" ? { bg: "#f3e2eb", fg: "#6f294f", i: ICON.send } : a.kind === "compliance" ? { bg: "#f4efe3", fg: "#4a434c", i: ICON.check } : a.kind === "schedule" ? { bg: "var(--pt-lav)", fg: "var(--pt-violet)", i: ICON.cal } : { bg: "#efecf1", fg: "#4a434c", i: ICON.bag };
                return (
                  <Link key={a.id} href={a.href} className="pt-row">
                    <span className="flex size-9 flex-none items-center justify-center rounded-[11px]" style={{ background: t.bg, color: t.fg }}>{t.i}</span>
                    <span className="min-w-0 flex-1">
                      <span className="pt-nm">{a.title}</span>
                      <span className="pt-sub">{a.detail} · {timeAgo(a.at)}</span>
                    </span>
                    <span className="text-(--pt-soft)">{ICON.chev}</span>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

const NEXT_STEPS = [
  { title: "Beeliv assigns your staff", sub: "Your Beeliv team places people at your outlet", bg: "#f3e2eb", fg: "#6f294f", icon: svg(<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.6c1.9.6 3.2 2.4 3.5 5.4" /></>, 19) },
  { title: "Schedules appear", sub: "Shifts show up as soon as they are planned", bg: "#ebe6f7", fg: "#4f3aa8", icon: ICON.cal },
  { title: "Attendance starts showing", sub: "See who is on shift, late or away", bg: "#dcf1e4", fg: "#1d6b3f", icon: ICON.clock },
] as const;

/**
 * Phone Home for a client with no staff placed yet (the desktop FreshBanner + What happens next + Beeliv team, on the
 * PC_Home frame): same top bar, the wine hero with the one action (Request staff), the three next steps as one card of
 * rows, and the Beeliv contact as a row that opens Support. Desktop keeps its approved fresh-account Overview.
 */
export function PcFreshHome({ ov }: { ov: ClientOverview }) {
  const { data: session } = useClientSession();
  const live = useClientLive();
  const own = useOwnPhoto("client", live);
  const meta = [fullDate(todayISO()), ov.outlet?.location].filter(Boolean).join(" · ");
  return (
    <div className="pt">
      <div className="pt-top gap-3">
        <Link href="/client/settings" aria-label="Your account">
          <PtAvatar size={48} src={own ?? session?.user.avatarUrl ?? null} />
        </Link>
        <div className="min-w-0 flex-1">
          <span className="block text-[13.5px] text-(--pt-muted)">{greetingForNow()}</span>
          <h1 className="pt-h1 truncate text-[25px]!">{ov.greetingName}</h1>
        </div>
        <Link href="/client/search" className="pt-rb" aria-label="Search">{PtIcon.search(18)}</Link>
        <PtBell />
      </div>

      <div className="pt-body" style={{ gap: 14 }}>
        <span className="-mt-1 text-[13.5px] font-bold text-(--pt-ink-2)">{ov.scopeLabel}</span>

        <div className="relative overflow-hidden rounded-[24px] bg-[#6f294f] p-[18px] text-white shadow-[0_18px_34px_-18px_rgba(74,24,52,.55)]">
          <span aria-hidden="true" className="absolute -top-10 -right-10 size-[150px] rounded-full border-[1.5px] border-[rgba(214,190,130,.45)]" />
          <span aria-hidden="true" className="absolute top-[22px] -right-1.5 size-20 rounded-full bg-[rgba(214,190,130,.16)]" />
          <div className="relative flex items-center gap-2 text-[12px] font-bold tracking-[.07em] text-[#e9d7a6] uppercase">{ICON.star}Welcome to Beeliv</div>
          <div className="relative mt-2 text-[20px] leading-tight font-bold text-white">Beeliv is getting {ov.scopeLabel} ready</div>
          <p className="relative mt-1 mb-0 text-[14px] text-white/90">Your team and their records will appear here as soon as they are assigned.</p>
          {meta ? <p className="relative mt-2 mb-0 text-[12.5px] text-white/75">{meta}</p> : null}
          <Link href={NEW_REQUEST_HREF} className="relative mt-3.5 inline-flex h-11 items-center rounded-full bg-white px-5 text-[14.5px] font-bold text-[#6f294f]!">
            Request staff
          </Link>
        </div>

        <section className="flex flex-col gap-1.5">
          <Head title="What happens next" />
          <div className="pt-card overflow-hidden">
            {NEXT_STEPS.map((s) => (
              <div key={s.title} className="pt-row">
                <Tile bg={s.bg} fg={s.fg} icon={s.icon} />
                <span className="min-w-0 flex-1">
                  <span className="pt-nm">{s.title}</span>
                  <span className="pt-sub whitespace-normal!">{s.sub}</span>
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="flex flex-col gap-1.5">
          <Head title="Your Beeliv team" />
          <div className="pt-card overflow-hidden">
            <Link href="/client/support" className="pt-row">
              <PtAvatar size={40} src={ov.team.photoUrl ?? null} />
              <span className="min-w-0 flex-1">
                <span className="pt-nm">{ov.team.name}</span>
                <span className="pt-sub">{ov.team.role} · your main contact</span>
              </span>
              <span className="text-(--pt-muted)">{ICON.chev}</span>
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
