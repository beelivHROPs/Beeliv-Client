/**
 * Client check-in code + missed scans, LIVE (POST /api/client/checkin/*, attendance-scan.sql).
 * The code changes every minute; the database checks the outlet is in the user's scope. Only relative imports.
 */
import { errorFromReply, networkError } from "../shared/error-messages";
import type { CheckinCode } from "./types";

type Rec = Record<string, unknown>;
const rec = (v: unknown): Rec => (v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : {});

async function post(action: "code" | "confirm", body: Rec): Promise<Rec> {
  const res = await fetch(`/api/client/checkin/${action}`, { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => {
    throw networkError();
  });
  const j = rec(await res.json().catch(() => null));
  if (j.ok === true) return j;
  throw errorFromReply(j, undefined, {
    not_found: "This shift or outlet is not in your account.",
    not_started: "This shift hasn't started yet.",
    too_late: "It's more than 7 days since this shift. Ask Beeliv to correct it.",
    already_recorded: "This shift already has both times.",
    invalid_time: "Check the times: they must fall within the shift and can't be in the future.",
    rate_limited: "Too many requests. Please wait a moment.",
  });
}

export async function liveCheckinCode(outletId: string): Promise<CheckinCode> {
  const j = await post("code", { outletId });
  return { code: String(j.code ?? ""), expiresAt: String(j.expiresAt ?? ""), outletName: String(j.outletName ?? "") };
}

export async function liveConfirmAttendance(shiftId: string, checkIn: string | null, checkOut: string | null): Promise<void> {
  await post("confirm", { shiftId, checkIn, checkOut });
}
