import { RateFailure } from "@/lib/server/auth/rate";
import { enforceOrigin } from "@/lib/server/auth/service";
import { readJson } from "@/lib/server/public-enquiries/handler";
import { readClientPayroll, reportClientPayrollPaid } from "@/lib/server/client-workspace/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const HEADERS = { "Cache-Control": "private, no-store" };
const STATUS: Record<string, number> = {
  invalid_request: 400, agreement_required: 403, no_access: 403, forbidden: 403, not_found: 404, stale: 409, invalid_transition: 409,
  rate_limited: 429, unavailable: 503,
};

function failure(error: unknown) {
  const code = error instanceof RateFailure ? "rate_limited" : error instanceof Error && error.message in STATUS ? error.message : "unauthenticated";
  return Response.json({ ok: false, error: { code } }, { status: STATUS[code] ?? 401, headers: HEADERS });
}

/**
 * GET /api/client/payroll/list: the pay periods Beeliv has sent to the signed-in client user's outlets, with each staff
 * member's pay, the Beeliv service fee and the total (docs/contracts/payroll.sql). 401 when not a verified, active client user.
 */
export async function GET(_request: Request, context: { params: Promise<{ action: string }> }) {
  try {
    const { action } = await context.params;
    if (action !== "list") throw new Error("not_found");
    return Response.json({ ok: true, items: await readClientPayroll() }, { headers: HEADERS });
  } catch (error) {
    return failure(error);
  }
}

/** POST /api/client/payroll/report-paid { id, expectedRevision }: "I've paid" (tells Beeliv to confirm). Same-origin JSON only. */
export async function POST(request: Request, context: { params: Promise<{ action: string }> }) {
  try {
    const { action } = await context.params;
    if (action !== "report-paid") throw new Error("not_found");
    enforceOrigin(request, "client");
    const input = await readJson(request).catch(() => null);
    return Response.json({ ok: true, item: await reportClientPayrollPaid(input) }, { headers: HEADERS });
  } catch (error) {
    return failure(error); // a cross-origin call fails enforceOrigin with "forbidden" (403)
  }
}
