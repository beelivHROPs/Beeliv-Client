"use client";

/**
 * Verified attendance on the Client app (prototype DK_CAttendance / DK_CConfirm / PC_Attendance, lead 2026-12-13):
 * - CodeButton: "Show check-in code" (opens the full-screen code staff scan with the Talent app).
 * - ToConfirm: missed scans from the last 7 days; the manager records "Was here" times or leaves it Absent.
 * - VerifiedText: how a clock-in was verified, for the records table.
 */
import Link from "next/link";
import { useEffect, useState } from "react";
import { X } from "@/components/applicant/icons";
import { addDays, formatClock, fullDay } from "@/lib/client/format";
import { confirmAttendance } from "@/lib/client/service";
import type { AttendanceRecord } from "@/lib/client/types";
import { PersonPhoto } from "../PersonPhoto";

export const CODE_HREF = "/client/attendance/code";

function QrIcon({ className = "size-[18px]" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16M8 8h3v3H8zM13 13h3v3h-3zM13 8h3M8 16h3" />
    </svg>
  );
}

/** Desktop: the plum pill beside the page title. */
export function CodeButton() {
  return (
    <Link href={CODE_HREF} className="inline-flex h-12 items-center gap-2.5 rounded-full bg-(--ap-violet) px-[22px] text-[15px] font-extrabold text-white! shadow-[0_12px_24px_-14px_#4a1834] transition-transform hover:brightness-110 active:scale-[.98]">
      <QrIcon className="size-[19px]" />
      Show check-in code
    </Link>
  );
}

/** Phones: the prototype's plum card at the top of Attendance. */
export function CodeCard({ outletName }: { outletName: string }) {
  return (
    <Link href={CODE_HREF} className="flex items-center gap-3 rounded-[20px] bg-[linear-gradient(135deg,#4a1834,#6f294f)] px-4 py-3.5 text-white! shadow-[0_14px_26px_-16px_#4a1834]">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-white/14">
        <QrIcon className="size-[22px]" />
      </span>
      <span className="min-w-0 flex-1 leading-tight">
        <b className="block text-[15.5px]">Show check-in code</b>
        <span className="mt-0.5 block truncate text-[13px] opacity-80">Staff scan it to clock in{outletName ? ` at ${outletName}` : ""}</span>
      </span>
      <svg className="size-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M9 6l6 6-6 6" />
      </svg>
    </Link>
  );
}

export function VerifiedText({ r }: { r: AttendanceRecord }) {
  if (r.verifiedBy === "scan") return <span className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#1d6b3f] dark:text-[#4ade80]"><QrIcon className="size-[15px]" />Scanned</span>;
  if (r.verifiedBy === "manager") return <span className="inline-flex items-center gap-1.5 text-[13px] font-bold text-(--ap-violet)" title={r.confirmedBy ? `Confirmed by ${r.confirmedBy}` : undefined}>Confirmed{r.confirmedBy ? ` by ${r.confirmedBy.split(" ")[0]}` : ""}</span>;
  return r.clockIn ? <span className="text-[13px] text-(--ap-muted)">Before scanning</span> : <span className="text-(--ap-faint)">-</span>;
}

function Chip({ kind }: { kind: "in" | "out" }) {
  return kind === "in" ? (
    <span className="inline-flex h-[26px] items-center gap-1.5 rounded-full bg-[#ffc9cf] px-2.5 text-[12.5px] font-extrabold whitespace-nowrap text-[#8a0f1e]"><span className="size-[7px] rounded-full bg-[#e11d48]" aria-hidden="true" />No scan</span>
  ) : (
    <span className="inline-flex h-[26px] items-center gap-1.5 rounded-full bg-[#ffe07a] px-2.5 text-[12.5px] font-extrabold whitespace-nowrap text-[#5c3d00]"><span className="size-[7px] rounded-full bg-[#d97706]" aria-hidden="true" />No scan out</span>
  );
}

const dayLabel = (d: string, today: string) => (d === today ? "Today" : d === addDays(today, -1) ? "Yesterday" : fullDay(d));
const shiftTimes = (r: AttendanceRecord) => (r.shiftStart && r.shiftEnd ? `${formatClock(r.shiftStart)} – ${formatClock(r.shiftEnd)}` : "");

/** Missed scans the manager can still fix. Nothing renders when there are none. */
export function ToConfirm({ rows, today }: { rows: AttendanceRecord[]; today: string }) {
  const [open, setOpen] = useState<AttendanceRecord | null>(null);
  const [all, setAll] = useState(false);
  const items = rows.filter((r) => r.canConfirm).sort((a, b) => b.date.localeCompare(a.date) || a.staffName.localeCompare(b.staffName));
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="to-confirm" className="rounded-[18px] border border-(--ap-line) bg-(--ap-surface) px-5 pt-4 pb-1 shadow-[inset_4px_0_0_var(--ap-violet)] max-[767px]:px-4">
      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
        <h2 id="to-confirm" className="m-0 text-[17px] font-bold text-(--ap-ink)">To confirm</h2>
        <span className="text-[13.5px] text-(--ap-muted)">Missed scans in the last 7 days. Only confirm people you saw working.</span>
      </div>
      <ul className="m-0 mt-1.5 list-none p-0">
        {(all ? items : items.slice(0, 4)).map((r) => (
          <li key={r.id} className="flex items-center gap-3.5 border-t border-(--ap-line-2) py-2.5 max-[767px]:flex-wrap">
            <PersonPhoto name={r.staffName} placementId={r.memberId} size={34} />
            <span className="min-w-0 flex-1 leading-tight min-[768px]:max-w-[260px]">
              <b className="block truncate text-[14.5px] text-(--ap-ink)">{r.staffName}</b>
              <span className="block truncate text-[13px] text-(--ap-muted)">{r.role}</span>
            </span>
            <span className="flex-1 text-[14px] text-(--ap-ink-2) max-[767px]:hidden">
              {dayLabel(r.date, today)}
              {shiftTimes(r) ? ` · ${shiftTimes(r)}` : ""}
            </span>
            <Chip kind={r.canConfirm!} />
            <button type="button" onClick={() => setOpen(r)} className="inline-flex h-[38px] items-center rounded-full border border-(--ap-line) bg-(--ap-surface) px-4 text-[14px] font-extrabold text-(--ap-ink) hover:bg-(--ap-tint-soft) max-[767px]:ml-auto">
              {r.canConfirm === "out" ? "Add time out" : "Confirm"}
            </button>
          </li>
        ))}
      </ul>
      {items.length > 4 ? (
        <button type="button" onClick={() => setAll((v) => !v)} className="mb-2 flex h-10 items-center text-[14px] font-bold text-(--ap-violet)">
          {all ? "Show less" : `Show all ${items.length}`}
        </button>
      ) : null}
      {open ? <ConfirmSheet r={open} today={today} onClose={() => setOpen(null)} /> : null}
    </section>
  );
}

/** HH:MM on the record's day in Lagos (+01:00); an overnight shift's early-morning times fall on the next day. */
function toIso(r: AttendanceRecord, hhmm: string): string {
  const overnight = !!(r.shiftStart && r.shiftEnd && r.shiftEnd <= r.shiftStart);
  const day = overnight && r.shiftStart && hhmm < r.shiftStart ? addDays(r.date, 1) : r.date;
  return `${day}T${hhmm}:00+01:00`;
}

function ConfirmSheet({ r, today, onClose }: { r: AttendanceRecord; today: string; onClose: () => void }) {
  const outOnly = r.canConfirm === "out";
  const [arrived, setArrived] = useState(r.shiftStart ?? "");
  const [left, setLeft] = useState(outOnly ? (r.shiftEnd ?? "") : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const first = r.staffName.split(" ")[0];
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose, busy]);

  async function save() {
    if (busy) return;
    if (!outOnly && !arrived) return setError("Enter the time they arrived.");
    if (outOnly && !left) return setError("Enter the time they left.");
    setBusy(true);
    setError(null);
    try {
      await confirmAttendance(r.id, outOnly ? null : toIso(r, arrived), left ? toIso(r, left) : null);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "That could not be saved. Please try again.");
      setBusy(false);
    }
  }

  const field = "h-12 w-full rounded-xl border border-(--ap-line) bg-(--ap-surface) px-3.5 text-[16px] text-(--ap-ink) tabular-nums focus-visible:outline-2 focus-visible:outline-(--ap-violet)";
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-labelledby="confirm-att-title">
      <button type="button" aria-label="Close" onClick={() => !busy && onClose()} className="absolute inset-0 bg-black/40" />
      <div className="absolute inset-y-0 right-0 flex w-[min(480px,100vw)] flex-col bg-(--ap-surface) text-(--ap-ink) shadow-2xl max-[767px]:inset-x-0 max-[767px]:top-auto max-[767px]:max-h-[90dvh] max-[767px]:w-full max-[767px]:rounded-t-[24px] max-[767px]:pb-[env(safe-area-inset-bottom,0px)]">
        <span className="mx-auto mt-2 hidden h-1 w-10 rounded-full bg-(--ap-line) max-[767px]:block" aria-hidden="true" />
        <div className="flex items-center justify-between px-7 pt-6 pb-2 max-[767px]:px-5 max-[767px]:pt-3">
          <h2 id="confirm-att-title" className="ap-serif m-0 text-[28px] font-medium max-[767px]:text-[24px]">{outOnly ? "Add time out" : "Confirm attendance"}</h2>
          <button type="button" autoFocus onClick={() => !busy && onClose()} className="inline-flex size-11 items-center justify-center rounded-full hover:bg-(--ap-line-2)" aria-label="Close">
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-7 py-2 max-[767px]:px-5">
          <div className="flex items-center gap-3 rounded-2xl bg-(--ap-tint-soft) p-3.5">
            <PersonPhoto name={r.staffName} placementId={r.memberId} size={46} />
            <span className="min-w-0 flex-1 leading-tight">
              <b className="block truncate text-[16px]">{r.staffName}</b>
              <span className="block text-[13.5px] text-(--ap-muted)">
                {r.role} · {dayLabel(r.date, today)}
                {shiftTimes(r) ? ` ${shiftTimes(r)}` : ""}
              </span>
            </span>
            <Chip kind={r.canConfirm ?? "in"} />
          </div>
          <p className="mt-4 text-[14.5px] leading-normal text-(--ap-ink-2)">
            {outOnly
              ? `${first} scanned in${r.clockIn ? ` at ${formatClock(r.clockIn)}` : ""} but didn't scan out. Enter the time they left.`
              : `${first} didn't scan in for this shift. If they were here, enter the times. Otherwise leave it and it stays Absent.`}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3.5">
            {outOnly ? null : (
              <label className="flex flex-col gap-1.5">
                <span className="text-[14px] font-bold text-(--ap-ink-2)">Arrived</span>
                <input type="time" value={arrived} onChange={(e) => setArrived(e.target.value)} className={field} />
              </label>
            )}
            <label className={`flex flex-col gap-1.5 ${outOnly ? "col-span-2" : ""}`}>
              <span className="text-[14px] font-bold text-(--ap-ink-2)">
                Left {outOnly ? null : <span className="font-medium text-(--ap-muted)">(optional)</span>}
              </span>
              <input type="time" value={left} onChange={(e) => setLeft(e.target.value)} className={field} />
            </label>
          </div>
          <p className="mt-3.5 text-[13.5px] leading-normal text-(--ap-muted)">
            Beeliv sees this as <b className="text-(--ap-violet)">Confirmed by manager</b>, with your name. You can confirm up to 7 days after the shift.
          </p>
          {error ? <p role="alert" className="mt-3 rounded-xl bg-(--ap-rose-bg,#ffe1e5) px-3.5 py-2.5 text-[14px] font-semibold text-(--ap-rose,#8a0f1e)">{error}</p> : null}
        </div>
        <div className="flex gap-3 border-t border-(--ap-line) px-7 py-4 max-[767px]:px-5">
          <button type="button" onClick={onClose} disabled={busy} className="h-[50px] flex-1 rounded-full border border-(--ap-line) text-[15px] font-extrabold text-(--ap-ink) hover:bg-(--ap-tint-soft)">
            {outOnly ? "Cancel" : "Leave as absent"}
          </button>
          <button type="button" onClick={save} disabled={busy} className="h-[50px] flex-[1.4] rounded-full bg-(--ap-violet) text-[15px] font-extrabold text-white shadow-[0_12px_24px_-14px_#4a1834] disabled:opacity-60">
            {busy ? "Saving…" : outOnly ? "Save time out" : `Confirm ${first} was here`}
          </button>
        </div>
      </div>
    </div>
  );
}
