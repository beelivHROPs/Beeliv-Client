import { RateFailure } from "@/lib/server/auth/rate";
import { enforceOrigin } from "@/lib/server/auth/service";
import { readJson } from "@/lib/server/public-enquiries/handler";
import { confirmMissedScan, readCheckinCode } from "@/lib/server/client-workspace/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const HEADERS = { "Cache-Control": "private, no-store" };
const STATUS: Record<string, number> = {
  invalid_request: 400, agreement_required: 403, no_access: 403, forbidden: 403, not_found: 404, not_started: 409, too_late: 409,
  already_recorded: 409, check_in_required: 400, invalid_time: 400, rate_limited: 429, unavailable: 503,
};

/**
 * POST /api/client/checkin/code {outletId}: the outlet's current check-in code (shown as a QR; changes every minute).
 * POST /api/client/checkin/confirm {shiftId, checkIn, checkOut}: record "Was here" for a missed scan.
 * Same-origin JSON only (attendance-scan.sql).
 */
export async function POST(request: Request, { params }: { params: Promise<{ action: string }> }) {
  try {
    enforceOrigin(request, "client");
    const { action } = await params;
    const input = await readJson(request).catch(() => null);
    if (action === "code") return Response.json({ ok: true, ...(await readCheckinCode(input)) }, { headers: HEADERS });
    if (action === "confirm") {
      await confirmMissedScan(input);
      return Response.json({ ok: true }, { headers: HEADERS });
    }
    return Response.json({ ok: false, error: { code: "invalid_request" } }, { status: 404, headers: HEADERS });
  } catch (error) {
    const code = error instanceof RateFailure ? "rate_limited" : error instanceof Error && error.message in STATUS ? error.message : "unauthenticated";
    return Response.json({ ok: false, error: { code } }, { status: STATUS[code] ?? 401, headers: HEADERS });
  }
}
