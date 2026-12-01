"use client";

/**
 * One conversation with Beeliv (a support message or a staff request), LIVE only: what was said, and a box to answer in the
 * same place (docs/contracts/inbox.sql, client_inbox_thread / client_inbox_send). Writing again reopens a resolved one.
 */
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { timeAgo } from "@/lib/client/format";
import { errorFromReply, errorMessage, networkError } from "@/lib/shared/error-messages";
import { toast } from "@/components/ui/toast";

type Msg = { id: string; from: "client" | "beeliv"; by: string; body: string; at: string };
type Thread = { status: "open" | "resolved"; messages: Msg[] };

async function post(action: "thread" | "send", body: Record<string, string>) {
  const res = await fetch(`/api/client/inbox/${action}`, { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => {
    throw networkError();
  });
  const j = (await res.json().catch(() => null)) as ({ ok?: boolean } & Partial<Thread>) | null;
  if (j?.ok !== true) throw errorFromReply(j, undefined, { rate_limited: "You've sent several messages in a short time. Please wait a few minutes.", invalid_request: "Write a message of up to 1,000 characters." });
  return j;
}

export function ConversationThread({ id }: { id: string }) {
  const [thread, setThread] = useState<Thread | null>(null);
  const [failed, setFailed] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const j = await post("thread", { id });
      setThread({ status: j.status === "resolved" ? "resolved" : "open", messages: Array.isArray(j.messages) ? j.messages : [] });
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [id]);
  useEffect(() => {
    const first = window.setTimeout(() => void load(), 0);
    const t = window.setInterval(() => document.visibilityState === "visible" && void load(), 20_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(t);
    };
  }, [load]);

  async function send(e: FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    try {
      await post("send", { id, body });
      setText(""); // kept when it fails, so nothing typed is lost
      await load();
    } catch (error) {
      toast.add({ title: "We couldn't send that", description: errorMessage(error), type: "error" });
    } finally {
      setBusy(false);
    }
  }

  if (!thread && failed)
    return (
      <p className="m-0 text-[14px] text-(--ap-muted)">
        We couldn&apos;t load this conversation.{" "}
        <button type="button" onClick={() => void load()} className="font-bold text-(--ap-violet)">
          Try again
        </button>
      </p>
    );
  if (!thread) return <div className="ap-shimmer h-24 rounded-xl" role="status" aria-label="Loading conversation" />;
  return (
    <div className="flex flex-col gap-3">
      <ol className="m-0 flex list-none flex-col gap-2.5 p-0">
        {thread.messages.map((m) => (
          <li key={m.id} className={`max-w-[86%] rounded-2xl px-4 py-2.5 ${m.from === "client" ? "self-end rounded-tr-md bg-(--ap-violet) text-white" : "self-start rounded-tl-md bg-(--ap-tint-soft) text-(--ap-ink)"}`}>
            <span className="block text-[15px] leading-snug whitespace-pre-wrap wrap-anywhere">{m.body}</span>
            <span className={`mt-1 block text-[12px] ${m.from === "client" ? "text-right text-white/80" : "text-(--ap-muted)"}`}>
              {m.by} · {timeAgo(m.at)}
            </span>
          </li>
        ))}
      </ol>
      {thread.status === "resolved" ? <p className="m-0 text-[13px] text-(--ap-muted)">Beeliv marked this as resolved. Write below to reopen it.</p> : null}
      <form onSubmit={(e) => void send(e)} className="flex items-end gap-2 max-[520px]:flex-col max-[520px]:items-stretch">
        <textarea aria-label="Write a reply" rows={2} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a reply" className="ap-input min-h-[52px] flex-1 resize-none" />
        <button type="submit" disabled={busy || !text.trim()} className="ap-btn ap-btn-p justify-center">
          {busy ? "Sending..." : "Send"}
        </button>
      </form>
    </div>
  );
}
