import "server-only";
import { adminClient } from "../auth/session";
import { verifiedClientActor } from "../client-workspace/context";

/**
 * Client side of a conversation (docs/contracts/inbox.sql): read the messages, answer. Never notes or assignment.
 * support-chat.sql: a Beeliv reply carries the replier's first name and profile photo key; the key is signed here
 * (private bucket "profile-photos", one hour) and never leaves the server. A signing failure just means initials.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PHOTO_KEY = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/photo\.(jpg|png|webp)$/;
const REASONS = ["no_access", "agreement_required", "invalid_request", "rate_limited"];
type Rec = Record<string, unknown>;
const rec = (v: unknown): Rec | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : null);
const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

export async function clientInbox(action: string, input: unknown): Promise<Rec> {
  const r = rec(input);
  const keys = r ? Object.keys(r).sort().join() : "";
  if (!r || typeof r.id !== "string" || !UUID.test(r.id)) throw new Error("invalid_request");
  const body = typeof r.body === "string" ? r.body.trim() : "";
  const fine = action === "send" ? keys === "body,id" && body.length >= 1 && body.length <= 1000 : action === "thread" && keys === "id";
  if (!fine) throw new Error("invalid_request");
  const actor = await verifiedClientActor("inbox", action === "send" ? "org_write" : "org_read");
  const args = { p_actor_uid: actor.uid, p_session_id: actor.sessionId, p_case: r.id.toLowerCase() };
  const { data, error } = action === "send" ? await adminClient("client").rpc("client_inbox_send", { ...args, p_body: body }) : await adminClient("client").rpc("client_inbox_thread", args);
  const d = rec(data);
  if (error || !d) throw new Error("unavailable");
  if (d.ok !== true) throw new Error(REASONS.includes(str(d.reason, 40)) ? str(d.reason, 40) : "unavailable");
  if (action === "send") return { ok: true };
  const raw = (Array.isArray(d.messages) ? d.messages : []).flatMap((x) => (rec(x) ? [rec(x) as Rec] : []));
  const photoKeys = [...new Set(raw.map((m) => str(m.photoKey, 120)).filter((k) => PHOTO_KEY.test(k)))];
  const urls = await signPhotos(photoKeys);
  return {
    ok: true,
    status: d.status === "resolved" ? "resolved" : "open",
    messages: raw.map((m) => ({
      id: str(m.id, 40), from: m.from === "client" ? "client" : "beeliv", by: str(m.by, 200), body: str(m.body, 4000), at: str(m.at, 40),
      photoUrl: m.from === "client" ? null : (urls.get(str(m.photoKey, 120)) ?? null),
    })),
  };
}

/** One-hour read links for the repliers' photos. Never throws: a failure is no photos (initials show instead). */
async function signPhotos(keys: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (!keys.length) return out;
  try {
    const signed = await adminClient("client").storage.from("profile-photos").createSignedUrls(keys, 3600);
    if (signed.error || !Array.isArray(signed.data)) return out;
    for (const s of signed.data) if (!s.error && typeof s.path === "string" && typeof s.signedUrl === "string" && /^https:\/\//.test(s.signedUrl)) out.set(s.path, s.signedUrl);
  } catch {
    /* initials instead */
  }
  return out;
}
