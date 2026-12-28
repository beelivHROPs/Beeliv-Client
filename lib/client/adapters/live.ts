"use client";

/**
 * LIVE Client adapter: the APPROVED Client screens for a real, signed-in client user (lead 2026-11-21: real data only,
 * approved design only, no sample, no prototype).
 * Real today (GET /api/client/portal): the user's own name/email, their outlets, and the staff placed there
 * (name, role, department, outlet, start date only - data-visibility-matrix).
 * Real since day1-assignment-client-shifts.sql (GET /api/client/shifts, ../shifts-live.ts): published shifts and check-ins,
 * so Attendance, Schedules and the Overview attendance figures. An empty week is an empty state, never an error.
 * Real since day2-warnings-requests.sql (../requests-live.ts): Workforce Requests (list, detail, new request); and Compliance
 * (document STATUS of ordinary slots only, staff_doc_completion client audience).
 * Real since payroll.sql (../payroll-live.ts): Payroll (pay periods Beeliv has sent, with amounts).
 * Real since client-recruitment.sql (../candidates-live.ts): Recruitment / Candidates.
 * Everything without a backend yet (notifications)
 * is EMPTY: the approved screens show their empty states or Coming soon (components/client/ClientLiveGate.tsx).
 * Nothing is invented. The Beeliv contact is the real support address (hello@beeliv.co, the Supabase/Resend sender).
 */
import type { ClientAnalyticsAdapter, AdapterEvent } from "../adapter";
import type {
  ActivityItem,
  ClientOverview,
  ClientSession,
  DepartmentCount,
  DepartmentId,
  OutletScope,
  PayrollEntry,
  WorkforceMember,
  WorkforceMemberDetail,
} from "../types";
import { liveCheckinCode, liveConfirmAttendance } from "../checkin-live";
import { clearLiveShifts, coverage, liveShifts, scheduleEntries, scoped, shiftBand, summary, toRecords, trend, week, type MemberLookup } from "../shifts-live";
import { addDays, startOfWeek, todayISO } from "../format";
import { errorFromReply, isKnownErrorCode, networkError, replyCode } from "../../shared/error-messages";
import {
  complianceSummary, createLiveRequest, department, DEPT_LABEL, liveCompliance, liveRequests, markLiveRequestSeen, scopedRequests,
} from "../requests-live";
import { declineCandidateInterview, liveCandidate, liveCandidates, liveRecruitment, sendCandidateFeedback } from "../candidates-live";
import { livePayroll, payrollInScope } from "../payroll-live";

type PortalOutlet = { outletId: string; outletName: string; clientId: string; clientName: string; city: string };
type PortalMember = { placementId: string; clientId: string; clientName: string; outletId: string; outletName: string; name: string; role: string; department: string; startDate: string; status: string };
type Portal = { fullName: string; email: string; outlets: PortalOutlet[]; workforce: PortalMember[]; workforceAvailable: boolean; profile: { phone: string; jobTitle: string; notifications: Record<string, boolean> } | null; team?: { clientId: string; name: string; role: string; photoUrl?: string | null }[] };

let cached: Promise<Portal> | null = null;
function portal(): Promise<Portal> {
  if (!cached) {
    cached = fetch("/api/client/portal", { credentials: "same-origin", cache: "no-store" }).catch(() => { throw networkError(); }).then(async (res) => {
      const j = (await res.json().catch(() => null)) as ({ ok?: boolean } & Portal) | null;
      if (!j || j.ok !== true) {
        const code = replyCode(j);
        throw code && code !== "unavailable" && isKnownErrorCode(code) ? errorFromReply(j) : new Error("Your account could not be loaded. Reload the page to try again.");
      }
      return j;
    });
    cached.catch(() => {
      cached = null; // a failed load can be retried
    });
  }
  return cached;
}

/** Only reachable from screens that show Coming soon in live; a calm way out, never a fake success. */
const NOT_CONNECTED = "This is coming soon. In the meantime, email Beeliv at hello@beeliv.co.";
const MANY = "Your businesses";
const TEAM = { name: "Beeliv team", role: "Your Beeliv contact", phone: null, email: "hello@beeliv.co" };
/** The HR officer in charge of this client (client-team.sql), else the general Beeliv team. Name and role only. */
function teamFor(p: Portal, clientId?: string | null) {
  // Several clients and "All outlets": only one name when it is the same HR for all of them.
  const t = clientId ? (p.team ?? []).find((x) => x.clientId === clientId) : new Set((p.team ?? []).map((x) => x.name)).size === 1 ? (p.team ?? [])[0] : undefined;
  return t ? { ...TEAM, name: t.name, role: t.role, photoUrl: t.photoUrl ?? null } : TEAM;
}
const oneClient = (p: Portal) => (new Set(p.outlets.map((o) => o.clientId)).size === 1 ? p.outlets[0]?.clientId ?? null : null);


function inScope<T extends { outletId: string }>(rows: T[], scope: OutletScope): T[] {
  return scope === "all" ? rows : rows.filter((r) => r.outletId === scope);
}

function member(m: PortalMember): WorkforceMember {
  return {
    id: m.placementId,
    staffId: "",
    name: m.name || "",
    role: m.role || "",
    departmentId: department(m.department),
    outletId: m.outletId,
    assignmentStatus: "active",
    startDate: m.startDate || "", // screens show "Not set yet" when missing
    shift: "" as WorkforceMember["shift"], // not recorded by the backend yet; screens show a dash
    photoUrl: null,
  };
}

async function session(): Promise<ClientSession> {
  const p = await portal();
  const parts = String(p.fullName ?? "").trim().split(/\s+/).filter(Boolean);
  const clients = [...new Set(p.outlets.map((o) => o.clientName))];
  return {
    accountState: p.outlets.length ? "active" : "no-outlets",
    user: { id: "", firstName: parts[0] ?? "", lastName: parts.slice(1).join(" "), salutation: null, avatarUrl: null, email: p.email ?? "" },
    clientId: p.outlets[0]?.clientId,
    clientName: clients.length === 1 ? clients[0] : clients.length ? MANY : "",
    outlets: p.outlets.map((o) => ({ id: o.outletId, name: o.outletName, location: o.city, imageUrl: null })),
    defaultScope: "all",
    team: teamFor(p, oneClient(p)),
  };
}

/**
 * A shift's person on the user's own staff list (placement id), so a record opens their staff page. Only when exactly one
 * placed person at that outlet has that name; otherwise none (the record keeps its shift id and is never guessed).
 */
async function memberLookup(): Promise<MemberLookup> {
  const p = await portal().catch(() => null);
  const byKey = new Map<string, string | null>();
  for (const m of p?.workforce ?? []) {
    const key = `${m.outletId}|${String(m.name ?? "").trim().toLowerCase()}`;
    byKey.set(key, byKey.has(key) ? null : m.placementId);
  }
  return (outletId, name) => byKey.get(`${outletId}|${name.trim().toLowerCase()}`) ?? null;
}

/** The local calendar day, the same "today" the screens use. */
const today = () => todayISO();
const listeners = new Set<(e: AdapterEvent) => void>();

export const liveClientAdapter: ClientAnalyticsAdapter = {
  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSession: session,
  async getOverview(scope): Promise<ClientOverview> {
    const day = today();
    const [s, p, shifts] = await Promise.all([session(), portal(), liveShifts(day, day)]);
    const mine = scoped(shifts, scope);
    const outlet = scope === "all" ? null : (s.outlets.find((o) => o.id === scope) ?? null);
    return {
      scope,
      scopeLabel: outlet ? outlet.name : s.clientName && s.clientName !== MANY ? `All ${s.clientName} outlets` : "All your outlets",
      greetingName: s.user.firstName || "there",
      outlet,
      metrics: { ...summary(day, mine), activeStaff: inScope(p.workforce, scope).length, openPositions: 0 },
      // Members with a recorded check-in today (present or late), as decided by the database.
      checkedIn: mine.filter((x) => x.date === day && (x.status === "present" || x.status === "late")).length,
      attention: [],
      team: teamFor(p, (scope === "all" ? null : p.outlets.find((o) => o.outletId === scope)?.clientId) ?? oneClient(p)),
    };
  },
  getAttendanceSummary: async (scope, date) => summary(date, scoped(await liveShifts(date, date), scope)),
  getAttendanceTrend: async (scope, range) => trend(range, scoped(await liveShifts(range.from, range.to), scope)),
  async getWorkforceDistribution(scope): Promise<DepartmentCount[]> {
    const counts = new Map<DepartmentId, number>();
    for (const m of inScope((await portal()).workforce, scope)) counts.set(department(m.department), (counts.get(department(m.department)) ?? 0) + 1);
    return [...counts].map(([departmentId, count]) => ({ departmentId, label: DEPT_LABEL[departmentId], count }));
  },
  getScheduleCoverage: async (scope, date) => coverage(date, scoped(await liveShifts(date, date), scope)),
  async getWeekSchedule(scope, weekOf) {
    const first = startOfWeek(weekOf);
    return week(weekOf, scoped(await liveShifts(first, addDays(first, 6)), scope));
  },
  getRecruitmentSummary: (scope) => liveRecruitment(scope),
  // Document STATUS of ordinary slots for the placed staff (GET /api/client/compliance). Same items as the list, so the numbers agree.
  getComplianceSummary: async (scope) => complianceSummary(inScope(await liveCompliance(), scope)),
  // Pay periods Beeliv has sent (GET /api/client/payroll/list, payroll.sql): not yet paid = upcoming, paid = history.
  async getPayrollVisibility(scope) {
    const entries: PayrollEntry[] = (await livePayroll()).filter((p) => payrollInScope(p, scope)).map((p) => ({
      id: p.id, outletId: p.outletId ?? "", outletName: p.outletName || p.clientName, label: p.label, periodStart: p.periodStart,
      periodEnd: p.periodEnd, scheduledDate: p.dueDate, workforceIncluded: p.staffCount, status: p.status === "paid" ? "completed" : "upcoming",
    }));
    return { upcoming: entries.filter((e) => e.status === "upcoming"), history: entries.filter((e) => e.status === "completed") };
  },
  // Recent activity = this user's own real notifications (candidate shared, request replies, payroll, documents): only
  // things that happened, linked to where they happened. Account / sign-in notices are left out.
  async getRecentActivity(): Promise<ActivityItem[]> {
    const res = await fetch("/api/client/notifications", { credentials: "same-origin", cache: "no-store" });
    const j = (await res.json().catch(() => null)) as { ok?: boolean; items?: unknown } | null;
    if (!res.ok || j?.ok !== true || !Array.isArray(j.items)) throw new Error("unavailable");
    type N = { id?: unknown; kind?: unknown; title?: unknown; body?: unknown; link?: unknown; createdAt?: unknown };
    const kindOf = (k: string): ActivityItem["kind"] => (k.startsWith("candidate.") ? "candidates" : k.startsWith("request.") || k.startsWith("support.") ? "request" : k.startsWith("document.") || k.startsWith("compliance.") ? "compliance" : "schedule");
    return (j.items as N[]).flatMap((n) => {
      const kind = typeof n.kind === "string" ? n.kind : "", link = typeof n.link === "string" ? n.link : "";
      if (!link.startsWith("/client") || kind.startsWith("account") || typeof n.id !== "string" || typeof n.createdAt !== "string") return [];
      return [{ id: n.id, title: String(n.title ?? ""), detail: String(n.body ?? ""), at: n.createdAt, href: link, kind: kindOf(kind) }];
    }).slice(0, 6);
  },
  getNotifications: async () => [],
  markNotificationRead: async () => undefined,
  markAllNotificationsRead: async () => undefined,
  deleteNotification: async () => undefined,
  getWorkforce: async (scope) => inScope((await portal()).workforce, scope).map(member),
  getCheckinCode: (outletId) => liveCheckinCode(outletId),
  async confirmAttendance(recordId, checkIn, checkOut) {
    await liveConfirmAttendance(recordId, checkIn, checkOut);
    clearLiveShifts();
    for (const l of listeners) l("notifications"); // open lists refresh quietly
  },
  async getAttendanceRecords(scope, range) {
    const [items, lookup] = await Promise.all([liveShifts(range.from, range.to), memberLookup()]);
    return toRecords(scoped(items, scope), lookup);
  },
  getCandidates: (scope) => liveCandidates(scope),
  // Staff requests (GET /api/client/requests, day2-warnings-requests.sql part B).
  getWorkforceRequests: async (scope) => scopedRequests((await liveRequests()).items, scope),
  getDocuments: async (scope) => inScope(await liveCompliance(), scope),
  async getWorkforceMemberDetail(scope, memberId): Promise<WorkforceMemberDetail | null> {
    const m = inScope((await portal()).workforce, scope).find((x) => x.placementId === memberId);
    if (!m) return null;
    // The same real data as Attendance, Schedules and Compliance, narrowed to this one person (placement id).
    const day = today(), from = addDays(day, -29), to = addDays(day, 13);
    const [items, lookup, docs] = await Promise.all([
      liveShifts(from, to).catch(() => [] as Awaited<ReturnType<typeof liveShifts>>),
      memberLookup().catch(() => (() => null) as MemberLookup),
      liveCompliance().catch(() => [] as Awaited<ReturnType<typeof liveCompliance>>),
    ]);
    const mine = scoped(items, scope).filter((x) => lookup(x.outletId, x.staffName) === memberId);
    const records = toRecords(mine.filter((x) => x.date <= day), lookup);
    const count = (st: string) => records.filter((r) => r.status === st).length;
    const scheduled = records.length, present = count("present");
    return {
      member: member(m),
      outletName: m.outletName || "",
      clientName: m.clientName || "",
      attendance: { from, to: day, scheduled, present, late: count("late"), absent: count("absent"), onLeave: count("on-leave"), attendanceRate: scheduled ? Math.round((present / scheduled) * 1000) / 10 : 0 },
      recentAttendance: records.slice(0, 5),
      upcomingSchedule: mine.filter((x) => x.date >= day && x.status === "scheduled").sort((x, y) => `${x.date}${x.start}`.localeCompare(`${y.date}${y.start}`)).slice(0, 7)
        .map((x) => ({ date: x.date, shift: shiftBand(x.start), start: x.start.slice(0, 5), end: x.end.slice(0, 5) })),
      documents: inScope(docs, scope).filter((d) => d.memberId === memberId),
      history: [],
    };
  },
  // Read-only: the Client's edit permission is a Beeliv decision that is still open.
  async getSchedule(scope, range) {
    const [items, lookup] = await Promise.all([liveShifts(range.from, range.to), memberLookup()]);
    return { canEdit: false, shifts: scheduleEntries(scoped(items, scope), lookup) };
  },
  getCandidate: (scope, id) => liveCandidate(scope, id),
  submitCandidateFeedback: async (_scope, id, input) => {
    await sendCandidateFeedback(id, input);
    listeners.forEach((l) => l("reset"));
  },
  declineCandidateInterview: async (_scope, id, note) => {
    await declineCandidateInterview(id, note);
    listeners.forEach((l) => l("reset"));
  },
  async getWorkforceRequest(scope, id) {
    const r = scopedRequests((await liveRequests()).items, scope).find((x) => x.id === id) ?? null;
    // Opening it clears the "Updated" mark on the server; this view still shows the update notice once.
    if (r?.hasUpdate) void markLiveRequestSeen(r.id);
    return r;
  },
  async createWorkforceRequest(_scope, input) {
    const created = await createLiveRequest(input);
    for (const l of listeners) l("notifications"); // open lists refresh quietly
    return created;
  },
  getWorkforceRequestReasons: async () => (await liveRequests()).reasons,
  // Setup is complete for anyone who reaches the Client screens (the real setup flow lives at /client/setup).
  // Settings shows the person's REAL name, job title, phone and preferences (client-portal-profile.sql).
  async getOnboarding() {
    const p = await portal();
    return {
      status: "complete" as const,
      currentStep: 0,
      invitedBy: TEAM,
      items: [],
      details: { fullName: p.fullName ?? "", jobTitle: p.profile?.jobTitle ?? "", phone: p.profile?.phone ?? "", preferredContact: "email" as const, avatarUrl: null },
      notifications: (p.profile?.notifications ?? {}) as import("../types").NotificationPrefs,
      agreements: [],
    };
  },
  // Settings: the person's OWN name, phone, job title and notification preferences (client-portal-profile.sql).
  async saveOnboarding(input) {
    const body: Record<string, unknown> = {};
    if (input.details) Object.assign(body, { fullName: input.details.fullName, phone: input.details.phone, jobTitle: input.details.jobTitle });
    if (input.notifications) body.notifications = Object.fromEntries(Object.entries(input.notifications).filter(([, v]) => typeof v === "boolean"));
    const res = await fetch("/api/client/profile", { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => { throw networkError(); });
    const j = (await res.json().catch(() => null)) as { ok?: boolean; reason?: string } | null;
    // phone_in_use never says whose number it is (lib/shared/error-messages.ts).
    if (!j?.ok) throw errorFromReply(j, undefined, { invalid_request: "Check the details and try again.", unavailable: "We couldn't save that. Please try again." });
    cached = null; // reload the saved values
    const saved = await this.getOnboarding();
    // Tell open screens (Settings, header name) to refetch quietly. Without this, Settings kept the details it loaded
    // first, so a saved job title looked lost when Profile was reopened (lead 2026-12-27).
    for (const l of listeners) l("notifications");
    return saved;
  },
};
