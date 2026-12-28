"use client";

import { PtPicker } from "@/components/talent-phone/PtSheets";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { PtChip, PtIcon, type PtTone } from "@/components/talent-phone/kit";
import { toast } from "@/components/ui/toast";
import { useWorkforceRequestReasons } from "@/lib/client/hooks";
import { dayMonth, todayISO } from "@/lib/client/format";
import { DEPARTMENT_LABEL, DEPARTMENT_ORDER } from "@/lib/client/labels";
import { recruitmentHref, requestHref } from "@/lib/client/links";
import { useOutletScope, useOutletState } from "@/lib/client/outlet";
import * as service from "@/lib/client/service";
import type { DepartmentId, WorkforceRequest, WorkforceRequestStatus } from "@/lib/client/types";
import { errorMessage } from "@/lib/shared/error-messages";
import { SENT_COLORS, SubmittedMark } from "@/components/applicant/apply/SubmittedMark";

/**
 * Phone Workforce requests, from the approved artifact screens PC_Requests, PC_Request, PC_RequestNew and
 * PC_RequestSent. The list groups requests as Ready to review / In progress / Completed; "Request staff" opens the
 * form page; sending shows the sent page. Desktop is untouched.
 */

type Group = "ready" | "progress" | "done";
const GROUP_OF = (s: WorkforceRequestStatus): Group => (s === "candidates-submitted" ? "ready" : s === "closed" ? "done" : "progress");
const GROUP: Record<Group, { label: string; bg: string; fg: string; tone: PtTone }> = {
  ready: { label: "Ready to review", bg: "#dcf1e4", fg: "#1d6b3f", tone: "ok" },
  progress: { label: "In progress", bg: "#f5ecd8", fg: "#7a5d1e", tone: "wn" },
  done: { label: "Completed", bg: "#efecf1", fg: "#4a434c", tone: "mu" },
};
/** The stage, in a few words, for the row's second line. */
const STAGE: Record<WorkforceRequestStatus, string> = {
  submitted: "sent to Beeliv",
  "under-review": "under review",
  "in-recruitment": "recruiting",
  "candidates-submitted": "candidates ready",
  closed: "closed",
};
const STEPS: { status: WorkforceRequestStatus; label: string }[] = [
  { status: "submitted", label: "Sent to Beeliv" },
  { status: "under-review", label: "Under review" },
  { status: "in-recruitment", label: "Recruiting" },
  { status: "candidates-submitted", label: "Candidates ready" },
];

/** "17 Jan 2027": short enough for one line. */
const shortDate = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** "3 Waiters", "1 Bartender", "2 Waitresses". */
export function headcount(count: number, role: string): string {
  if (count === 1) return `1 ${role}`;
  const r = /(s|x|ch|sh)$/i.test(role) ? `${role}es` : /[^aeiou]y$/i.test(role) ? `${role.slice(0, -1)}ies` : `${role}s`;
  return `${count} ${r}`;
}

const svg = (d: ReactNode, s = 20) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);
const LIST = svg(<><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r="1" /><circle cx="4.5" cy="12" r="1" /><circle cx="4.5" cy="18" r="1" /></>);
const PEOPLE = svg(<><circle cx="9" cy="9" r="3" /><path d="M3 19c.8-3.5 3.2-5 6-5s5.2 1.5 6 5" /><circle cx="17" cy="9" r="2.5" /></>);
const CHECK = (s = 12) => svg(<path d="M5 12l5 5 9-10" />, s);

function Top({ title, back, onBack }: { title: string; back?: string; onBack?: () => void }) {
  return (
    <div className="pt-top">
      {onBack ? (
        <button type="button" className="pt-rb" aria-label="Back" onClick={onBack}>{PtIcon.back(18)}</button>
      ) : (
        <Link href={back ?? "/client/more"} className="pt-rb" aria-label="Back">{PtIcon.back(18)}</Link>
      )}
      <div className="pt-tt">{title}</div>
      <span className="w-10 shrink-0" />
    </div>
  );
}

/* ------------------------------------------------------------------ list */

export function PcRequests({ list, initialNew, outletName }: { list: WorkforceRequest[]; initialNew: boolean; outletName: (id: string) => string }) {
  const [mode, setMode] = useState<"list" | "new">(initialNew ? "new" : "list");
  const [sent, setSent] = useState<WorkforceRequest | null>(null);
  const [only, setOnly] = useState<Group | null>(null);

  function toList() {
    setMode("list");
    setSent(null);
    if (window.location.search.includes("new=1")) window.history.replaceState(null, "", "/client/requests");
  }

  if (sent) return <PcRequestSent r={sent} outlet={outletName(sent.outletId)} onBack={toList} />;
  if (mode === "new") return <PcRequestNew onBack={toList} onSent={setSent} />;

  const count = (g: Group) => list.filter((r) => GROUP_OF(r.status) === g).length;
  const shown = only ? list.filter((r) => GROUP_OF(r.status) === only) : list;

  return (
    <div className="pt">
      <Top title="Workforce requests" back="/client/more" />
      <div className="pt-body gap-[14px]!">
        {list.length > 0 ? (
          <div className="flex gap-2">
            {(["ready", "progress", "done"] as Group[]).map((g) => (
              <button
                key={g}
                type="button"
                aria-pressed={only === g}
                onClick={() => setOnly(only === g ? null : g)}
                className={`min-w-0 flex-1 rounded-2xl px-2.5 py-3 text-center ${only === g ? "ring-2 ring-(--pt-violet)" : ""}`}
                style={{ background: GROUP[g].bg }}
              >
                <b className="block text-[22px] leading-tight" style={{ color: GROUP[g].fg }}>{count(g)}</b>
                <span className="mt-0.5 block text-[12.5px] font-semibold text-[#4a434c]">{GROUP[g].label}</span>
              </button>
            ))}
          </div>
        ) : null}

        {list.length === 0 ? (
          <div className="flex flex-col items-center gap-2.5 px-6 pt-16 text-center">
            <span className="flex size-16 items-center justify-center rounded-[20px] bg-[#f3e2eb] text-[#6f294f]">{svg(<><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r="1" /><circle cx="4.5" cy="12" r="1" /><circle cx="4.5" cy="18" r="1" /></>, 30)}</span>
            <b className="text-[18px]">No requests yet</b>
            <span className="text-[15px] text-(--pt-muted)">Need more people? Send Beeliv a request and follow it here.</span>
          </div>
        ) : shown.length === 0 ? (
          <p className="mt-6 text-center text-[14.5px] text-(--pt-muted)">Nothing {GROUP[only!].label.toLowerCase()} right now.</p>
        ) : (
          <div className="pt-card overflow-hidden">
            {shown.map((r) => {
              const g = GROUP[GROUP_OF(r.status)];
              const place = outletName(r.outletId);
              return (
                <Link key={r.id} href={requestHref(r.id)} className="pt-row">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl" style={{ background: g.bg, color: g.fg }}>{LIST}</span>
                  <span className="min-w-0 flex-1">
                    <span className="pt-nm">
                      {r.hasUpdate ? <span className="mr-1.5 inline-block size-2 rounded-full bg-(--pt-violet) align-[2px]" role="img" aria-label="Updated" /> : null}
                      {headcount(r.count, r.role)}{place ? ` · ${place}` : ""}
                    </span>
                    <span className="pt-sub">{r.status === "closed" ? `Closed ${dayMonth(r.updatedOn)}` : `Sent ${dayMonth(r.submittedOn)} · ${STAGE[r.status]}`}</span>
                  </span>
                  <PtChip tone={g.tone}>{g.label}</PtChip>
                </Link>
              );
            })}
          </div>
        )}
        {list.length > 0 ? <p className="m-0 px-1 text-[13px] leading-[1.45] text-(--pt-muted)">Tap a request to follow its progress. Need more people? Tap Request staff below.</p> : null}
      </div>
      <div className="pt-foot">
        <button type="button" className="pt-pbtn" onClick={() => setMode("new")}>Request staff</button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ new */

const MAX = 50;

function PcRequestNew({ onBack, onSent }: { onBack: () => void; onSent: (r: WorkforceRequest) => void }) {
  const scope = useOutletScope();
  const { outlets } = useOutletState();
  const reasons = useWorkforceRequestReasons();
  const [role, setRole] = useState("");
  const [n, setN] = useState(1);
  const [outletId, setOutletId] = useState(() => (scope && scope !== "all" ? scope : outlets.length === 1 ? outlets[0].id : ""));
  const [dept, setDept] = useState<DepartmentId | "">("");
  const [date, setDate] = useState("");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function send() {
    if (busy) return;
    const miss = !role.trim() ? "Enter the role you need." : !outletId ? "Choose the outlet." : !dept ? "Choose a department." : !date ? "Choose a start date." : date < todayISO() ? "The start date can't be in the past." : !reason ? "Choose a reason." : null;
    if (miss || scope === null || !dept) return setError(miss);
    setBusy(true);
    setError(null);
    try {
      const created = await service.createWorkforceRequest(scope, { outletId, role: role.trim(), departmentId: dept, count: n, resumptionDate: date, reason, notes: notes.trim() });
      onSent(created);
    } catch (e) {
      toast.add({ title: "Your request wasn't sent. Try again.", description: errorMessage(e), type: "error" });
      setBusy(false);
    }
  }

  const lbl = "text-[14px] font-bold text-(--pt-ink-2)";
  return (
    <div className="pt">
      <Top title="Request staff" onBack={onBack} />
      <div className="pt-body gap-3!">
        <label className="flex flex-col gap-1.5">
          <span className={lbl}>Role</span>
          <input className="pt-fld w-full" value={role} maxLength={80} placeholder="For example: Waiter" onChange={(e) => setRole(e.target.value)} />
        </label>
        <div className="flex flex-col gap-1.5">
          <span className={lbl} id="rq-n">Number required</span>
          <span className="flex items-center gap-2.5" role="group" aria-labelledby="rq-n">
            <button type="button" className="pt-rb" aria-label="One fewer" disabled={n <= 1} onClick={() => setN(Math.max(1, n - 1))}>{svg(<path d="M5 12h14" />, 18)}</button>
            <input className="pt-fld w-20! text-center font-bold tabular-nums" inputMode="numeric" aria-label="Number required" value={n} onChange={(e) => setN(Math.min(MAX, Math.max(1, Number(e.target.value.replace(/\D/g, "")) || 1)))} />
            <button type="button" className="pt-rb" aria-label="One more" disabled={n >= MAX} onClick={() => setN(Math.min(MAX, n + 1))}>{svg(<path d="M12 5v14M5 12h14" />, 18)}</button>
          </span>
        </div>
        {outlets.length > 1 ? (
          <div className="flex flex-col gap-1.5">
            <span className={lbl}>Outlet</span>
            <PtPicker label="Outlet" placeholder="Select an outlet" value={outletId} onChange={setOutletId} options={outlets.map((o) => ({ value: o.id, label: o.name }))} />
          </div>
        ) : null}
        <div className="flex flex-col gap-1.5">
          <span className={lbl}>Department</span>
          <PtPicker label="Department" placeholder="Select a department" value={dept} onChange={(v) => setDept(v as DepartmentId)} options={DEPARTMENT_ORDER.map((d) => ({ value: d, label: DEPARTMENT_LABEL[d] }))} />
        </div>
        <label className="flex flex-col gap-1.5">
          <span className={lbl}>Desired start date</span>
          <input className="pt-fld w-full" type="date" min={todayISO()} value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <div className="flex flex-col gap-1.5">
          <span className={lbl}>Reason</span>
          <PtPicker label="Reason" placeholder={reasons.status === "loading" ? "Loading…" : "Select a reason"} disabled={reasons.status === "loading"} value={reason} onChange={setReason} options={(reasons.data ?? []).map((o) => ({ value: o, label: o }))} />
        </div>
        <label className="flex flex-col gap-1.5">
          <span className={lbl}>Notes <span className="font-medium text-(--pt-muted)">(optional)</span></span>
          <textarea className="pt-fld h-auto! min-h-[96px] w-full py-3! leading-[1.45]" maxLength={500} placeholder="Shift pattern, skills you value" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </label>
        {error ? <p role="alert" className="m-0 rounded-xl bg-[#ffe1e5] px-3.5 py-2.5 text-[14px] font-semibold text-[#8a0f1e]">{error}</p> : null}
      </div>
      <div className="pt-foot">
        <button type="button" className="pt-pbtn" onClick={send} disabled={busy}>{busy ? "Sending…" : "Send request to Beeliv"}</button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ sent */

function PcRequestSent({ r, outlet, onBack }: { r: WorkforceRequest; outlet: string; onBack: () => void }) {
  return (
    <div className="pt">
      <div className="flex min-h-[calc(100dvh-170px)] flex-col items-center justify-center gap-3 px-7 text-center">
        <SubmittedMark label="Request sent" colors={SENT_COLORS.wine} size={124} />
        <b style={{ ["--d" as string]: "700ms" } as React.CSSProperties} className="ap-seq mt-2.5 font-[family-name:var(--font-phone-serif)] text-[25px] font-semibold">Request sent to Beeliv</b>
        <span style={{ ["--d" as string]: "780ms" } as React.CSSProperties} className="ap-seq text-[15px] text-(--pt-muted)">{headcount(r.count, r.role)}{outlet ? ` for ${outlet}` : ""}. Beeliv HR will review it and keep you updated here.</span>
      </div>
      <div className="pt-foot stack">
        <Link href={requestHref(r.id)} style={{ ["--d" as string]: "880ms" } as React.CSSProperties} className="ap-seq pt-pbtn">View request</Link>
        <button type="button" style={{ ["--d" as string]: "940ms" } as React.CSSProperties} className="ap-seq pt-gbtn w-full" onClick={onBack}>Back to requests</button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ detail */

export function PcRequest({ r, outlet, ready, live, thread }: { r: WorkforceRequest; outlet: string; ready: number; live: boolean; thread: ReactNode }) {
  const g = GROUP[GROUP_OF(r.status)];
  const closed = r.status === "closed";
  const at = closed ? STEPS.length : STEPS.findIndex((s) => s.status === r.status);
  return (
    <div className="pt">
      <Top title="Request" back="/client/requests" />
      <div className="pt-body gap-[14px]!">
        <div>
          <b className="font-[family-name:var(--font-phone-serif)] text-[23px] leading-tight font-semibold">{headcount(r.count, r.role)}{outlet ? ` · ${outlet}` : ""}</b>
          <div className="mt-1.5"><PtChip tone={g.tone}>{g.label}</PtChip></div>
        </div>

        {r.hasUpdate ? <p role="status" className="m-0 rounded-2xl bg-[#f3e2eb] px-4 py-3 text-[14px] font-semibold text-[#6f294f]">Beeliv updated this request on {dayMonth(r.updatedOn)}.</p> : null}

        <ol className="pt-card m-0 list-none px-3.5 py-3" aria-label="Progress">
          {STEPS.map((s, i) => {
            const done = i < at || closed;
            const current = i === at;
            return (
              <li key={s.status} className="flex min-h-[34px] items-center gap-2.5" aria-current={current ? "step" : undefined}>
                <span className={`flex size-[22px] shrink-0 items-center justify-center rounded-full border-2 text-white ${done ? "border-[#6f294f] bg-[#6f294f]" : current ? "border-[#6f294f] bg-white" : "border-[#d9d2dc] bg-white"}`}>{done ? CHECK(12) : null}</span>
                <span className={`text-[14.5px] ${current ? "font-bold text-(--pt-ink)" : done ? "font-medium text-(--pt-ink)" : "font-medium text-[#7a727c]"}`}>{s.label}</span>
              </li>
            );
          })}
          {closed ? <li className="mt-1 border-t border-(--pt-line) pt-2 text-[13px] text-(--pt-muted)">This request is closed.</li> : null}
        </ol>

        {ready > 0 ? (
          <div className="pt-card overflow-hidden">
            <Link href={recruitmentHref({ status: "awaiting-feedback" })} className="pt-row">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#dcf1e4] text-[#1d6b3f]">{PEOPLE}</span>
              <span className="min-w-0 flex-1">
                <span className="pt-nm">{ready} {ready === 1 ? "candidate" : "candidates"} for this request</span>
                <span className="pt-sub">Waiting for your feedback</span>
              </span>
              {PtIcon.chev(18)}
            </Link>
          </div>
        ) : null}

        <div className="pt-card overflow-hidden">
          <div className="pt-kv"><span>Desired start</span><b>{shortDate(r.resumptionDate)}</b></div>
          <div className="pt-kv"><span>Department</span><b>{DEPARTMENT_LABEL[r.departmentId]}</b></div>
          <div className="pt-kv"><span>Reason</span><b>{r.reason}</b></div>
          <div className="pt-kv"><span>Sent</span><b>{shortDate(r.submittedOn)}</b></div>
          <div className="pt-kv"><span>Reference</span><b>{r.publicId}</b></div>
        </div>

        {r.notes ? (
          <section className="flex flex-col gap-2">
            <h2 className="pt-h2 m-0">Your notes</h2>
            <p className="pt-card m-0 px-4 py-3.5 text-[14.5px] leading-[1.5] text-(--pt-ink-2)">{r.notes}</p>
          </section>
        ) : null}

        {r.message && !live ? (
          <section className="flex flex-col gap-2">
            <h2 className="pt-h2 m-0">Message from Beeliv</h2>
            <p className="pt-card m-0 px-4 py-3.5 text-[14.5px] leading-[1.5] whitespace-pre-wrap text-(--pt-ink-2)">{r.message}</p>
          </section>
        ) : null}

        {live ? (
          <section className="flex flex-col gap-2">
            <h2 className="pt-h2 m-0">Conversation with Beeliv</h2>
            <div className="pt-card px-3.5 py-3">{thread}</div>
          </section>
        ) : null}
      </div>
    </div>
  );
}
