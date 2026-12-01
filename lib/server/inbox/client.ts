import "server-only";
import { adminClient } from "../auth/session";
import { verifiedClientActor } from "../client-workspace/context";

/** Client side of a conversation (docs/contracts/inbox.sql): read the messages, answer. Never notes, staff names or assignment. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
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
  return {
    ok: true,
    status: d.status === "resolved" ? "resolved" : "open",
    messages: (Array.isArray(d.messages) ? d.messages : []).flatMap((x) => {
      const m = rec(x);
      return m ? [{ id: str(m.id, 40), from: m.from === "client" ? "client" : "beeliv", by: str(m.by, 200), body: str(m.body, 4000), at: str(m.at, 40) }] : [];
    }),
  };
}
