import { RateFailure } from "@/lib/server/auth/rate";
import { enforceOrigin } from "@/lib/server/auth/service";
import { readJson } from "@/lib/server/public-enquiries/handler";
import { clientInbox } from "@/lib/server/inbox/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const HEADERS = { "Cache-Control": "private, no-store" };
const STATUS: Record<string, number> = { invalid_request: 400, agreement_required: 403, no_access: 403, forbidden: 403, rate_limited: 429, unavailable: 503 };

/** POST /api/client/inbox/thread { id } and /send { id, body }. Same-origin JSON only. */
export async function POST(request: Request, context: { params: Promise<{ action: string }> }) {
  try {
    const { action } = await context.params;
    enforceOrigin(request, "client");
    return Response.json(await clientInbox(action, await readJson(request).catch(() => null)), { headers: HEADERS });
  } catch (error) {
    const code = error instanceof RateFailure ? "rate_limited" : error instanceof Error && error.message in STATUS ? error.message : "unauthenticated";
    return Response.json({ ok: false, error: { code } }, { status: STATUS[code] ?? 401, headers: HEADERS });
  }
}
