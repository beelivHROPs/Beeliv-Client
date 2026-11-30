import { notificationRoutes } from "@/lib/server/notifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/client/notifications[?before=ISO]: the signed-in user's own bell notifications, newest first (20 per page).
 * POST /api/client/notifications { ids?: uuid[] }: mark those read (no ids = all). Same-origin JSON only.
 * App "client".
 */
const routes = notificationRoutes("client");
export const GET = routes.GET;
export const POST = routes.POST;
