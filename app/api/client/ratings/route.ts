import { RateFailure } from "@/lib/server/auth/rate";
import { enforceOrigin } from "@/lib/server/auth/service";
import { readJson } from "@/lib/server/public-enquiries/handler";
import { readClientRatings, saveClientRating } from "@/lib/server/client-workspace/ratings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const HEADERS = { "Cache-Control": "private, no-store" };
const STATUS: Record<string, number> = { invalid_request: 400, agreement_required: 403, no_access: 403, forbidden: 403, not_found: 404, already_rated: 409, rate_limited: 429, unavailable: 503 };

function failure(error: unknown) {
  const code = error instanceof RateFailure ? "rate_limited" : error instanceof Error && error.message in STATUS ? error.message : "unauthenticated";
  return Response.json({ ok: false, error: { code } }, { status: STATUS[code] ?? 401, headers: HEADERS });
}

/** GET /api/client/ratings: staff placed with the user this month, with this month's rating if given. */
export async function GET() {
  try {
    return Response.json({ ok: true, ...(await readClientRatings()) }, { headers: HEADERS });
  } catch (error) {
    return failure(error);
  }
}

/** POST /api/client/ratings: save (or replace) this month's rating for one staff member. Same-origin JSON only. */
export async function POST(request: Request) {
  try {
    enforceOrigin(request, "client");
    const input = await readJson(request).catch(() => null);
    return Response.json({ ok: true, ...(await saveClientRating(input)) }, { headers: HEADERS });
  } catch (error) {
    return failure(error);
  }
}
