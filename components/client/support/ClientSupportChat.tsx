"use client";

/**
 * The Client's support chat: the shared panel (components/shared/support-chat) on the Client's own server.
 * LIVE: the list and new messages use /api/client/support (client-support-messages.sql); a conversation and replies use
 * /api/client/inbox (inbox.sql, support-chat.sql adds the replier's first name and photo). Never sample data on live.
 * Prototype (localhost only, not live): one example conversation kept in memory, so the panel can be tried.
 */
import { useMemo } from "react";
import { SupportChat } from "@/components/shared/support-chat/SupportChat";
import { liveSupportMessages, sendLiveSupportMessage } from "@/lib/client/support-live";
import { useOutletState } from "@/lib/client/outlet";
import { errorFromReply, networkError } from "@/lib/shared/error-messages";
import type { ChatAdapter, ChatMessage, ChatSummary } from "@/lib/shared/support-chat";
import { useClientLive } from "../ClientLiveBoot";

/** The exact topics client_support_create accepts (client-support-messages.sql). */
export const CLIENT_SUPPORT_TOPICS = ["Staffing request", "Recruitment question", "Staff concern", "Document / compliance issue", "Schedule issue", "Access change request", "Report a problem", "Other"] as const;

type Rec = Record<string, unknown>;
const rec = (v: unknown): Rec => (v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : {});
const str = (v: unknown) => (typeof v === "string" ? v : "");

async function inbox(action: "thread" | "send", body: Rec): Promise<Rec> {
  const res = await fetch(`/api/client/inbox/${action}`, { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => {
    throw networkError();
  });
  const j = rec(await res.json().catch(() => null));
  if (j.ok !== true) throw errorFromReply(j, undefined, { rate_limited: "You've sent several messages in a short time. Please wait a few minutes.", invalid_request: "Write a message of up to 1,000 characters." });
  return j;
}

function liveAdapter(outletId: string | null): ChatAdapter {
  return {
    live: true,
    topics: CLIENT_SUPPORT_TOPICS,
    minLength: 10,
    async list() {
      return (await liveSupportMessages()).map((m): ChatSummary => {
        const last = m.replies[m.replies.length - 1];
        return {
          id: m.id, reference: m.reference, topic: m.topic, status: m.status, updatedAt: m.updatedAt, replies: m.replies.length,
          serverUnread: m.hasUpdate && m.replies.length ? 1 : 0,
          preview: last ? { mine: false, by: last.by, body: last.body } : { mine: true, by: "You", body: m.message },
        };
      });
    },
    async thread(id) {
      const j = await inbox("thread", { id });
      const messages = (Array.isArray(j.messages) ? j.messages : []).map((x): ChatMessage => {
        const m = rec(x);
        return { id: str(m.id), mine: m.from === "client", by: str(m.by) || (m.from === "client" ? "You" : "Beeliv team"), body: str(m.body), at: str(m.at), photoUrl: str(m.photoUrl) || null };
      });
      return { closed: j.status === "resolved", messages };
    },
    async send(id, body) {
      await inbox("send", { id, body });
    },
    create: (topic, body) => sendLiveSupportMessage({ topic, message: body, outletId }),
  };
}

/* ---------- prototype only (never used on live): one example conversation in memory ---------- */
const now = Date.now();
const sample: { items: ChatSummary[]; threads: Record<string, ChatMessage[]> } = {
  items: [{ id: "00000000-0000-4000-8000-00000000c0a1", reference: "BLV-MSG-000001", topic: "Report a problem", status: "answered", updatedAt: new Date(now - 36e5).toISOString(), replies: 1, serverUnread: 1, preview: { mine: false, by: "Blessing", body: "Thanks for flagging this. We've fixed the sign-in step." } }],
  threads: {
    "00000000-0000-4000-8000-00000000c0a1": [
      { id: "s1", mine: true, by: "You", body: "The staff sign-in at our outlet isn't going through.", at: new Date(now - 72e5).toISOString(), photoUrl: null },
      { id: "s2", mine: false, by: "Blessing", body: "Thanks for flagging this. We've fixed the sign-in step; please try again and tell us if anything still stops you.", at: new Date(now - 36e5).toISOString(), photoUrl: null },
    ],
  },
};
const sampleAdapter: ChatAdapter = {
  live: false,
  topics: CLIENT_SUPPORT_TOPICS,
  minLength: 10,
  list: async () => sample.items.map((c) => ({ ...c })),
  thread: async (id) => ({ closed: false, messages: [...(sample.threads[id] ?? [])] }),
  async send(id, body) {
    (sample.threads[id] ??= []).push({ id: `s${Date.now()}`, mine: true, by: "You", body, at: new Date().toISOString(), photoUrl: null });
    sample.items = sample.items.map((c) => (c.id === id ? { ...c, status: "open", updatedAt: new Date().toISOString(), preview: { mine: true, by: "You", body } } : c));
  },
  async create(topic, body) {
    const id = `00000000-0000-4000-8000-${String(Date.now()).slice(-12).padStart(12, "0")}`;
    sample.threads[id] = [{ id: `s${Date.now()}`, mine: true, by: "You", body, at: new Date().toISOString(), photoUrl: null }];
    sample.items = [{ id, reference: "", topic, status: "open", updatedAt: new Date().toISOString(), replies: 0, serverUnread: 0, preview: { mine: true, by: "You", body } }, ...sample.items];
    return { id, reference: "" };
  },
};

/** The same message connection the chat panel uses (live server on live, the in-memory example on localhost). */
export function useClientChatAdapter(): ChatAdapter {
  const live = useClientLive();
  const outlet = useOutletState();
  // A single selected outlet is sent along with a new message; "All outlets" sends none (the server picks the client).
  const outletId = outlet.scope && outlet.scope !== "all" ? outlet.scope : null;
  return useMemo(() => (live ? liveAdapter(outletId) : sampleAdapter), [live, outletId]);
}

export function ClientSupportChat({ raised }: { raised?: boolean }) {
  const adapter = useClientChatAdapter();
  return <SupportChat adapter={adapter} raised={raised} note="Urgent? Call your Beeliv contact." />;
}
