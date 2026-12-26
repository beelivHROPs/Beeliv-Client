"use client";

/**
 * Client Support on phones (design sheets PC_Support + PC_SupportThread). Back + "Support"; the Beeliv contact card;
 * "Message Beeliv"; your conversations; quick answers (open in place). A conversation opens as its own page with the
 * bubbles and a reply box pinned at the bottom. Uses the same connection as the chat panel (ClientSupportChat), so live
 * reads and writes real messages and localhost shows the one in-memory example. Only real fields: no made-up reply times.
 */
import { PtPicker } from "@/components/talent-phone/PtSheets";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { PtBell, PtChip, PtIcon, type PtTone } from "@/components/talent-phone/kit";
import { toast } from "@/components/ui/toast";
import { dayMonth, timeAgo, weekday } from "@/lib/client/format";
import { useClientSession } from "@/lib/client/hooks";
import { errorMessage } from "@/lib/shared/error-messages";
import type { ChatStatus, ChatSummary, ChatThread } from "@/lib/shared/support-chat";
import { FAQ } from "../support/SupportBody";
import { useClientChatAdapter } from "../support/ClientSupportChat";
import Link from "next/link";

/** Photo, or the approved grey silhouette - never initials. */
function Av({ src, size }: { src: string | null | undefined; size: number }) {
  return (
    <span className="pt-av" style={{ width: size, height: size }} aria-hidden="true">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- a small signed photo link
        <img src={src} alt="" />
      ) : (
        <svg viewBox="0 0 40 40" width={size} height={size}><circle cx="20" cy="16" r="7" fill="#fff" opacity=".92" /><path d="M6 40c1.5-8.5 7-12.5 14-12.5S32.5 31.5 34 40z" fill="#fff" opacity=".92" /></svg>
      )}
    </span>
  );
}

type View = { kind: "home" } | { kind: "new" } | { kind: "thread"; c: ChatSummary };

const CHIP: Record<ChatStatus, { tone: PtTone; label: string }> = {
  open: { tone: "wn", label: "Waiting" },
  answered: { tone: "ok", label: "Answered" },
  closed: { tone: "mu", label: "Resolved" },
};
const bubble = <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 5h14v10H9l-4 4z" /></svg>;

export function PcSupport({ initialReason }: { initialReason?: string } = {}) {
  const adapter = useClientChatAdapter();
  // ?reason=<topic> (e.g. "Ask Beeliv to change access") opens a new message with that topic chosen.
  const [view, setView] = useState<View>(initialReason ? { kind: "new" } : { kind: "home" });
  const [items, setItems] = useState<ChatSummary[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      setItems(await adapter.list());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [adapter]);
  useEffect(() => {
    const t = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(t);
  }, [load]);

  const home = () => {
    setView({ kind: "home" });
    void load();
  };
  if (view.kind === "new") return <NewMessage initialTopic={initialReason} topics={adapter.topics} minLength={adapter.minLength} onBack={home} onSent={async (topic, body) => {
    const made = await adapter.create(topic, body);
    const list = await adapter.list().catch(() => null);
    if (list) setItems(list);
    const c = list?.find((x) => x.id === made.id) ?? { id: made.id, reference: made.reference, topic, status: "open" as const, updatedAt: new Date().toISOString(), replies: 0, serverUnread: 0, preview: null };
    setView({ kind: "thread", c });
  }} />;
  if (view.kind === "thread") return <Conversation c={view.c} load={adapter.thread} send={adapter.send} onBack={home} />;

  return (
    <div className="pt">
      <div className="pt-top">
        <Link href="/client/more" className="pt-rb" aria-label="Back">{PtIcon.back(18)}</Link>
        <div className="pt-tt">Support</div>
        <PtBell />
      </div>
      <div className="pt-body" style={{ gap: 14 }}>
        <Contact />
        <button type="button" className="pt-pbtn" onClick={() => setView({ kind: "new" })}>Message Beeliv</button>

        <section className="flex flex-col gap-1.5">
          <h2 className="pt-h2">Your conversations</h2>
          {items === null && !failed ? (
            <div className="pt-card h-[72px] animate-pulse" aria-busy="true" aria-label="Loading your conversations" />
          ) : failed ? (
            <p className="pt-card m-0 px-4 py-5 text-center text-[14px] text-(--pt-muted)">
              We couldn&apos;t load your conversations. <button type="button" className="font-bold text-(--pt-violet)" onClick={() => void load()}>Try again</button>
            </p>
          ) : items && items.length ? (
            <div className="pt-card overflow-hidden">
              {items.map((c) => (
                <button key={c.id} type="button" onClick={() => setView({ kind: "thread", c })} className="pt-row w-full border-x-0 border-b-0 bg-transparent text-left">
                  <span className="flex size-10 flex-none items-center justify-center rounded-xl bg-[#f3e2eb] text-(--pt-violet)">{bubble}</span>
                  <span className="min-w-0 flex-1">
                    <span className="pt-nm">{c.topic}</span>
                    <span className="pt-sub">{c.preview ? `${c.preview.mine ? "You" : c.preview.by}: ${c.preview.body}` : timeAgo(c.updatedAt)}</span>
                  </span>
                  <PtChip tone={CHIP[c.status].tone}>{CHIP[c.status].label}</PtChip>
                </button>
              ))}
            </div>
          ) : (
            <p className="pt-card m-0 px-4 py-5 text-center text-[14px] text-(--pt-muted)">No messages yet. Tap Message Beeliv to start one.</p>
          )}
        </section>

        <Faq />
        <p className="m-0 px-1 text-[13px] leading-[1.45] text-(--pt-muted)">Tap a conversation to read and reply. Tap a question to see its answer.</p>
      </div>
    </div>
  );
}

function Contact() {
  const { data, status } = useClientSession();
  const team = data?.team;
  if (status === "loading") return <div className="h-[88px] animate-pulse rounded-[22px] bg-[#f8eef3]" aria-busy="true" aria-label="Loading your Beeliv contact" />;
  if (!team) return null;
  return (
    <div className="flex items-center gap-3 rounded-[22px] bg-[#f8eef3] p-4">
      <Av src={team.photoUrl} size={56} />
      <span className="min-w-0 flex-1">
        <span className="block text-[12px] font-bold tracking-[.06em] text-[#b59a5b] uppercase">Your Beeliv contact</span>
        <b className="mt-0.5 block truncate text-[17px]">{team.name}</b>
        <span className="block text-[13.5px] text-(--pt-muted)">{team.role}</span>
      </span>
      {team.phone ? <a href={`tel:${team.phone.replace(/\s/g, "")}`} className="pt-rb" aria-label={`Call ${team.name}`}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" /></svg></a> : null}
    </div>
  );
}

function Faq() {
  const [open, setOpen] = useState<string | null>(null);
  const icon = <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8" /><path d="M9.8 9.5a2.3 2.3 0 0 1 4.4.8c0 1.6-2.2 2-2.2 3.4M12 16.5v.3" /></svg>;
  return (
    <section className="flex flex-col gap-1.5">
      <h2 className="pt-h2">Quick answers</h2>
      <div className="pt-card overflow-hidden">
        {FAQ.map((f) => {
          const on = open === f.q;
          return (
            <div key={f.q} className="border-t border-[#f3f0f5] first:border-t-0">
              <button type="button" onClick={() => setOpen(on ? null : f.q)} aria-expanded={on} className="pt-row w-full border-0 bg-transparent text-left">
                <span className="flex size-[34px] flex-none items-center justify-center rounded-[10px] bg-[#efecf1] text-[#4a434c]">{icon}</span>
                <span className="pt-nm min-w-0 flex-1 whitespace-normal!">{f.q}</span>
                <span className={`text-[#a39ba6] transition-transform ${on ? "rotate-90" : ""}`}>{PtIcon.chev(16)}</span>
              </button>
              <AnimatePresence initial={false}>
                {on ? (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ type: "spring", stiffness: 380, damping: 38 }} style={{ overflow: "hidden" }}>
                    <div className="px-4 pb-4 pl-[60px] text-[14.5px] leading-[1.55] text-(--pt-ink-2) [&_a]:font-bold [&_a]:text-(--pt-violet) [&_p]:m-0">{f.a}</div>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/** A new message: pick a topic, write, send. Then it opens as a conversation. */
function NewMessage({ initialTopic, topics, minLength, onBack, onSent }: { initialTopic?: string; topics: readonly string[]; minLength: number; onBack: () => void; onSent: (topic: string, body: string) => Promise<void> }) {
  const [topic, setTopic] = useState(initialTopic ?? "");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const ok = topic && body.trim().length >= minLength;
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!ok || busy) return;
    setBusy(true);
    try {
      await onSent(topic, body.trim());
    } catch (error) {
      toast.add({ title: "We couldn't send that", description: errorMessage(error), type: "error" });
      setBusy(false);
    }
  }
  return (
    <form className="pt" onSubmit={(e) => void submit(e)}>
      <div className="pt-top">
        <button type="button" className="pt-rb" aria-label="Back" onClick={onBack}>{PtIcon.back(18)}</button>
        <div className="pt-tt">Message Beeliv</div>
        <PtBell />
      </div>
      <div className="pt-body" style={{ gap: 16 }}>
        <div className="flex flex-col gap-1.5">
          <span className="text-[14px] font-bold text-[#4a434c]">Topic</span>
          <PtPicker label="Topic" placeholder="Choose a topic" value={topic} onChange={setTopic} options={topics.map((t) => ({ value: t, label: t }))} />
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="text-[14px] font-bold text-[#4a434c]">Message</span>
          <textarea className="pt-fld h-[150px]! py-3! leading-[1.45]" maxLength={1000} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Tell Beeliv what you need" />
          <span className="text-[12.5px] text-(--pt-muted)">At least {minLength} characters. Beeliv replies here, and you get a notification.</span>
        </label>
      </div>
      <div className="pt-foot">
        <button type="submit" className="pt-pbtn" disabled={!ok || busy}>{busy ? "Sending..." : "Send message"}</button>
      </div>
    </form>
  );
}

/** One conversation (PC_SupportThread): reference and date, bubbles, reply box pinned at the bottom. */
function Conversation({ c, load, send, onBack }: { c: ChatSummary; load: (id: string) => Promise<ChatThread>; send: (id: string, body: string) => Promise<void>; onBack: () => void }) {
  const [thread, setThread] = useState<ChatThread | null>(null);
  const [failed, setFailed] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setThread(await load(c.id));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [c.id, load]);
  useEffect(() => {
    const first = window.setTimeout(() => void refresh(), 0);
    const t = window.setInterval(() => document.visibilityState === "visible" && void refresh(), 20_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(t);
    };
  }, [refresh]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    try {
      await send(c.id, body);
      setText(""); // kept when it fails, so nothing typed is lost
      await refresh();
    } catch (error) {
      toast.add({ title: "We couldn't send that", description: errorMessage(error), type: "error" });
    } finally {
      setBusy(false);
    }
  }

  const firstAt = thread?.messages[0]?.at;
  return (
    <div className="pt">
      <div className="pt-top">
        <button type="button" className="pt-rb" aria-label="Back" onClick={onBack}>{PtIcon.back(18)}</button>
        <div className="pt-tt">{c.topic}</div>
        <PtBell />
      </div>
      <div className="pt-body" style={{ gap: 10 }}>
        {firstAt ? <div className="self-center text-[12px] font-semibold text-[#7a727c]">{[c.reference, `${weekday(firstAt.slice(0, 10))} ${dayMonth(firstAt.slice(0, 10))}`].filter(Boolean).join(" · ")}</div> : null}
        {!thread && failed ? (
          <p className="m-0 text-center text-[14px] text-(--pt-muted)">We couldn&apos;t load this conversation. <button type="button" className="font-bold text-(--pt-violet)" onClick={() => void refresh()}>Try again</button></p>
        ) : !thread ? (
          <div className="pt-card h-24 animate-pulse" aria-busy="true" aria-label="Loading conversation" />
        ) : (
          thread.messages.map((m) =>
            m.mine ? (
              <div key={m.id} className="max-w-[80%] self-end rounded-[16px_16px_4px_16px] bg-(--pt-violet) px-3 py-2.5 text-[14.5px] leading-[1.4] whitespace-pre-wrap text-white wrap-anywhere">
                {m.body}
                <div className="mt-1 text-right text-[11.5px] opacity-80">You · {timeAgo(m.at)}</div>
              </div>
            ) : (
              <div key={m.id} className="flex max-w-[86%] items-end gap-2">
                <Av src={m.photoUrl} size={28} />
                <div className="rounded-[16px_16px_16px_4px] border border-[#ece6ee] bg-white px-3 py-2.5 text-[14.5px] leading-[1.4] whitespace-pre-wrap wrap-anywhere">
                  {m.body}
                  <div className="mt-1 text-[11.5px] text-(--pt-muted)">{m.by} · Beeliv · {timeAgo(m.at)}</div>
                </div>
              </div>
            ),
          )
        )}
        {thread?.closed ? <p className="m-0 text-center text-[13px] text-(--pt-muted)">Beeliv marked this as resolved. Write below to reopen it.</p> : null}
      </div>
      <form className="pt-foot" onSubmit={(e) => void submit(e)}>
        <div className="flex items-center gap-2">
        <input className="pt-fld flex-1 rounded-[24px]!" aria-label="Write a message" placeholder="Write a message" maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} />
        <button type="submit" aria-label="Send" disabled={busy || !text.trim()} className="flex size-12 flex-none items-center justify-center rounded-full bg-(--pt-violet) text-white disabled:opacity-50">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12l16-7-6 16-3-6z" /></svg>
        </button>
        </div>
      </form>
    </div>
  );
}
