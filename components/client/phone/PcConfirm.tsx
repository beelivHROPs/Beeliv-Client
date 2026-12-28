"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { PtChip, PtIcon } from "@/components/talent-phone/kit";
import { addDays, formatClock, fullDay } from "@/lib/client/format";
import { confirmAttendance } from "@/lib/client/service";
import type { AttendanceRecord } from "@/lib/client/types";
import { PersonPhoto } from "../PersonPhoto";
import {
  SENT_COLORS,
  SubmittedMark,
} from "@/components/applicant/apply/SubmittedMark";

/** HH:MM on the record's day in Lagos (+01:00); an overnight shift's early-morning times fall on the next day. */
function toIso(r: AttendanceRecord, hhmm: string): string {
  const overnight = !!(
    r.shiftStart &&
    r.shiftEnd &&
    r.shiftEnd <= r.shiftStart
  );
  const day =
    overnight && r.shiftStart && hhmm < r.shiftStart
      ? addDays(r.date, 1)
      : r.date;
  return `${day}T${hhmm}:00+01:00`;
}

/**
 * Phone "Confirm attendance", translated from the approved artifact screen PC_Confirm: back + centred title; the
 * person card (photo, name, role · outlet · shift, No scan chip); one line of what happened; a card with Arrived and
 * Left (optional); the rule line; bottom "Confirm {name} was here" and "Leave as absent". Opens over Attendance.
 */
export function PcConfirm({
  r,
  outletName,
  today,
  onClose,
}: {
  r: AttendanceRecord;
  outletName: string;
  today: string;
  onClose: () => void;
}) {
  const outOnly = r.canConfirm === "out";
  const first = r.staffName.split(" ")[0];
  const [arrived, setArrived] = useState(r.shiftStart ?? "");
  const [left, setLeft] = useState(outOnly ? (r.shiftEnd ?? "") : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const html = document.documentElement;
    const was = html.style.overflow;
    html.style.overflow = "hidden";
    const key = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    document.addEventListener("keydown", key);
    return () => {
      html.style.overflow = was;
      document.removeEventListener("keydown", key);
    };
  }, [onClose, busy]);

  async function save() {
    if (busy) return;
    if (!outOnly && !arrived) return setError("Enter the time they arrived.");
    if (outOnly && !left) return setError("Enter the time they left.");
    setBusy(true);
    setError(null);
    try {
      await confirmAttendance(
        r.id,
        outOnly ? null : toIso(r, arrived),
        left ? toIso(r, left) : null,
      );
      setBusy(false);
      setDone(true);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "That could not be saved. Please try again.",
      );
      setBusy(false);
    }
  }

  const shift =
    r.shiftStart && r.shiftEnd
      ? `${formatClock(r.shiftStart)} to ${formatClock(r.shiftEnd)}`
      : "";
  const day =
    r.date === today
      ? ""
      : r.date === addDays(today, -1)
        ? "Yesterday"
        : fullDay(r.date);
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="client-theme">
      <div
        className="pt fixed inset-0 z-50 overflow-y-auto bg-white pb-[160px]"
        role="dialog"
        aria-modal="true"
        aria-label={outOnly ? "Add time out" : "Confirm attendance"}
      >
        <div className="pt-top">
          <button
            type="button"
            className="pt-rb"
            aria-label="Back"
            onClick={() => !busy && onClose()}
          >
            {PtIcon.back(18)}
          </button>
          <div className="pt-tt">
            {outOnly ? "Add time out" : "Confirm attendance"}
          </div>
          <span className="w-10 shrink-0" />
        </div>
        {done ? (
          <>
            {/* Lead 2026-12-26: a short success moment (calm mark, Client wine). */}
            <div
              className="flex min-h-[calc(100dvh-260px)] flex-col items-center justify-center gap-2.5 px-7 text-center"
              role="status"
            >
              <SubmittedMark
                label={outOnly ? "Time out saved" : "Attendance confirmed"}
                colors={SENT_COLORS.wine}
                size={124}
              />
              <b style={{ ["--d" as string]: "700ms" } as React.CSSProperties} className="ap-seq mt-2 font-[family-name:var(--font-phone-serif)] text-[24px] font-semibold">
                {outOnly ? "Time out saved" : `${first} marked as here`}
              </b>
              <span style={{ ["--d" as string]: "780ms" } as React.CSSProperties} className="ap-seq text-[15px] text-(--pt-muted)">
                Beeliv sees it as Confirmed by manager.
              </span>
            </div>
            <div className="pt-foot">
              <button type="button" style={{ ["--d" as string]: "880ms" } as React.CSSProperties} className="ap-seq pt-pbtn" onClick={onClose}>
                Done
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="pt-body" style={{ gap: 14 }}>
              <div className="pt-card flex items-center gap-3 px-4 py-3.5">
                <PersonPhoto
                  pt
                  name={r.staffName}
                  placementId={r.memberId}
                  size={48}
                />
                <span className="min-w-0 flex-1">
                  <span className="pt-nm">{r.staffName}</span>
                  <span className="pt-sub">
                    {[r.role, outletName, day, shift]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
                {outOnly ? (
                  <PtChip tone="wn">No scan out</PtChip>
                ) : (
                  <PtChip tone="ro">No scan</PtChip>
                )}
              </div>
              <p className="m-0 text-[14px] leading-[1.45] text-(--pt-ink-2)">
                {outOnly
                  ? `${first} scanned in${r.clockIn ? ` at ${formatClock(r.clockIn)}` : ""} but didn't scan out. Enter the time they left.`
                  : `${first} didn't scan in for this shift. If they were here, enter the times. Otherwise leave it and it stays Absent.`}
              </p>
              <div className="pt-card flex flex-col gap-3.5 p-4">
                {outOnly ? null : (
                  <label className="flex flex-col gap-1.5">
                    <span className="text-[14px] font-bold text-(--pt-ink-2)">
                      Arrived
                    </span>
                    <input
                      className="pt-fld w-full"
                      type="time"
                      value={arrived}
                      onChange={(e) => setArrived(e.target.value)}
                    />
                  </label>
                )}
                <label className="flex flex-col gap-1.5">
                  <span className="text-[14px] font-bold text-(--pt-ink-2)">
                    Left{" "}
                    {outOnly ? null : (
                      <span className="font-medium text-(--pt-muted)">
                        (optional)
                      </span>
                    )}
                  </span>
                  <input
                    className="pt-fld w-full"
                    type="time"
                    value={left}
                    onChange={(e) => setLeft(e.target.value)}
                  />
                </label>
              </div>
              <p className="m-0 text-[13px] leading-[1.45] text-(--pt-muted)">
                Only confirm if you saw them working. Beeliv sees this as
                Confirmed by manager, with your name.
              </p>
              {error ? (
                <p
                  role="alert"
                  className="m-0 rounded-xl bg-[#ffe1e5] px-3.5 py-2.5 text-[14px] font-semibold text-[#8a0f1e]"
                >
                  {error}
                </p>
              ) : null}
            </div>
            <div className="pt-foot stack">
              <button
                type="button"
                className="pt-pbtn"
                onClick={save}
                disabled={busy}
              >
                {busy
                  ? "Saving…"
                  : outOnly
                    ? "Save time out"
                    : `Confirm ${first} was here`}
              </button>
              <button
                type="button"
                className="pt-link justify-center"
                onClick={onClose}
                disabled={busy}
              >
                {outOnly ? "Cancel" : "Leave as absent"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
