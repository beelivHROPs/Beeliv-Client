import "server-only";
import { adminClient } from "../auth/session";
import { verifiedClientActor } from "./context";

/** Staff feedback (docs/contracts/client-staff-ratings.sql): the client rates each placed staff member once a month. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LEVELS = ["great", "good", "needs_work"] as const;
type Level = (typeof LEVELS)[number];
const str = (v: unknown) => (typeof v === "string" ? v : "");
const isLevel = (v: unknown): v is Level => typeof v === "string" && (LEVELS as readonly string[]).includes(v);
const REASONS = ["invalid_request", "agreement_required", "no_access", "not_found", "already_rated"];

export type ClientRatingRow = {
  personId: string; name: string; role: string; outletName: string; since: string;
  /** This person's current placements with this client (the workforce member ids), so a staff profile can find its row. */
  placementIds: string[];
  rating: { overall: number; punctuality: Level; service: Level; teamwork: Level; note: string; at: string } | null;
};

function refuse(data: { reason?: unknown } | null | undefined): never {
  const r = str(data?.reason);
  throw new Error(REASONS.includes(r) ? r : "unavailable");
}

export async function readClientRatings(): Promise<{ month: string; items: ClientRatingRow[] }> {
  const actor = await verifiedClientActor("client-ratings");
  const { data, error } = await adminClient("client").rpc("client_staff_ratings_list", { p_actor_uid: actor.uid, p_session_id: actor.sessionId });
  if (error) throw new Error("unavailable");
  if (data?.ok !== true || !Array.isArray(data.items)) refuse(data);
  const items = (data.items as Record<string, unknown>[]).slice(0, 1000).flatMap((m): ClientRatingRow[] => {
    if (!UUID.test(str(m.personId)) || !str(m.name)) return [];
    const r = m.rating && typeof m.rating === "object" ? (m.rating as Record<string, unknown>) : null;
    const ok = r && typeof r.overall === "number" && r.overall >= 1 && r.overall <= 5 && isLevel(r.punctuality) && isLevel(r.service) && isLevel(r.teamwork);
    return [{
      personId: str(m.personId).toLowerCase(), name: str(m.name).slice(0, 200), role: str(m.role).slice(0, 120), outletName: str(m.outletName).slice(0, 200), since: str(m.since).slice(0, 10), placementIds: [],
      rating: ok ? { overall: r.overall as number, punctuality: r.punctuality as Level, service: r.service as Level, teamwork: r.teamwork as Level, note: str(r.note).slice(0, 500), at: str(r.at) } : null,
    }];
  });
  const placements = await placementsByPerson(actor).catch(() => new Map<string, string[]>());
  for (const it of items) it.placementIds = placements.get(it.personId) ?? [];
  return { month: str(data.month).slice(0, 10), items };
}

/**
 * Person id -> this client's current placement ids, the same way Compliance does it (context.ts readClientCompliance):
 * only placements the client portal already returns for this user, so nothing outside their outlets is read. Best
 * effort: without it the list still works, only the phone staff profile can't show its Rate button.
 */
async function placementsByPerson(actor: { uid: string; sessionId: string }): Promise<Map<string, string[]>> {
  const server = adminClient("client");
  const portal = await server.rpc("client_portal_workforce", { p_actor_uid: actor.uid, p_session_id: actor.sessionId });
  if (portal.error || portal.data?.ok !== true || !Array.isArray(portal.data.items)) return new Map();
  const ids = (portal.data.items as Record<string, unknown>[]).map((m) => str(m.placementId)).filter((id) => UUID.test(id)).slice(0, 1000);
  if (!ids.length) return new Map();
  const { data, error } = await server.from("org_staff_placements").select("id, person_id").in("id", ids).is("end_date", null);
  if (error || !Array.isArray(data)) return new Map();
  const out = new Map<string, string[]>();
  for (const p of data as { id?: unknown; person_id?: unknown }[]) {
    if (!UUID.test(str(p.id)) || !UUID.test(str(p.person_id))) continue;
    const k = str(p.person_id).toLowerCase();
    out.set(k, [...(out.get(k) ?? []), str(p.id).toLowerCase()]);
  }
  return out;
}

export async function saveClientRating(input: unknown): Promise<{ month: string }> {
  const i = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  const note = str(i.note).trim();
  if (!UUID.test(str(i.personId)) || typeof i.overall !== "number" || !Number.isInteger(i.overall) || i.overall < 1 || i.overall > 5
    || !isLevel(i.punctuality) || !isLevel(i.service) || !isLevel(i.teamwork) || note.length > 500) throw new Error("invalid_request");
  const actor = await verifiedClientActor("client-ratings", "org_write");
  const { data, error } = await adminClient("client").rpc("client_staff_rating_save", {
    p_actor_uid: actor.uid, p_session_id: actor.sessionId, p_person_id: str(i.personId).toLowerCase(), p_overall: i.overall,
    p_punctuality: i.punctuality, p_service: i.service, p_teamwork: i.teamwork, p_note: note || null,
  });
  if (error) throw new Error("unavailable");
  if (data?.ok !== true) refuse(data);
  return { month: str(data.month).slice(0, 10) };
}
