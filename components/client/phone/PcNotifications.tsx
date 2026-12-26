"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { PtIcon } from "@/components/talent-phone/kit";
import type { SharedNotification } from "@/lib/notifications/types";

/**
 * Phone notifications (artifact PC_Notifications): back + title, All / Unread switch with "Mark all read",
 * then "Needs you" (unread items asking for action), "Today" and "Earlier". Each row: coloured icon tile, title,
 * time (+ unread dot), one line, chevron. Opening marks read and follows the link.
 */

const svg = (d: ReactNode) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);
const PEOPLE = svg(<><circle cx="9" cy="9" r="3" /><path d="M3 19c.8-3.5 3.2-5 6-5s5.2 1.5 6 5" /><circle cx="17" cy="9" r="2.5" /></>);
const CLOCK = svg(<><circle cx="12" cy="12" r="8" /><path d="M12 8v4l3 2" /></>);
const LIST = svg(<><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r="1" /><circle cx="4.5" cy="12" r="1" /><circle cx="4.5" cy="18" r="1" /></>);
const CAL = svg(<><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></>);
const FILE = svg(<><path d="M7 3h7l5 5v13H7z" /><path d="M14 3v5h5M10 13h6M10 17h4" /></>);
const BELL = svg(<><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" /><path d="M10 20a2 2 0 0 0 4 0" /></>);

/** Tile colour + icon by event: the artifact's tile colours only. */
function tileFor(kind: string): { bg: string; fg: string; icon: ReactNode } {
  if (/candidates_ready|feedback|recruitment|application|interview|placement/.test(kind)) return { bg: "#dcf1e4", fg: "#1d6b3f", icon: PEOPLE };
  if (/attendance/.test(kind)) return { bg: "#ffe1e5", fg: "#8a0f1e", icon: CLOCK };
  if (/request/.test(kind)) return { bg: "#ebe6f7", fg: "#4f3aa8", icon: LIST };
  if (/shift|assignment|leave/.test(kind)) return { bg: "#efecf1", fg: "#4a434c", icon: CAL };
  if (/compliance|document|payroll|agreement/.test(kind)) return { bg: "#f5ecd8", fg: "#7a5d1e", icon: FILE };
  return { bg: "#f3e2eb", fg: "#6f294f", icon: BELL };
}

function ago(iso: string, now: number): string {
  const m = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
  if (m < 1) return "Now";
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d}d`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

const isToday = (iso: string) => new Date(iso).toDateString() === new Date().toDateString();
const needsYou = (n: SharedNotification) => n.readAt === null && (n.severity === "attention" || n.severity === "urgent");

export function PcNotifications({
  items,
  onOpen,
  onMarkAllRead,
  hasMore,
  loadingMore,
  onLoadMore,
}: {
  items: SharedNotification[];
  onOpen: (n: SharedNotification) => void;
  onMarkAllRead: () => void;
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
}) {
  const router = useRouter();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [now] = useState(() => Date.now());
  const unread = items.filter((n) => n.readAt === null).length;
  const shown = unreadOnly ? items.filter((n) => n.readAt === null) : items;
  const groups: [string, SharedNotification[]][] = [
    ["Needs you", shown.filter(needsYou)],
    ["Today", shown.filter((n) => !needsYou(n) && isToday(n.createdAt))],
    ["Earlier", shown.filter((n) => !needsYou(n) && !isToday(n.createdAt))],
  ];

  function open(n: SharedNotification) {
    onOpen(n);
    if (n.href) router.push(n.href);
  }

  return (
    <div className="pt">
      <div className="pt-top">
        <Link href="/client" className="pt-rb" aria-label="Back">{PtIcon.back(18)}</Link>
        <div className="pt-tt">Notifications</div>
        <span className="w-10" />
      </div>
      <div className="pt-body gap-[14px]!">
        <div className="flex items-center gap-3">
          <div className="pt-seg flex-1" role="group" aria-label="View">
            <button type="button" aria-pressed={!unreadOnly} onClick={() => setUnreadOnly(false)}>All {items.length}</button>
            <button type="button" aria-pressed={unreadOnly} onClick={() => setUnreadOnly(true)}>Unread {unread}</button>
          </div>
          {unread > 0 ? (
            <button type="button" className="pt-link shrink-0 text-[14px] font-bold" onClick={onMarkAllRead}>Mark all read</button>
          ) : null}
        </div>

        {shown.length === 0 ? (
          <p className="mt-10 text-center text-[14.5px] text-(--pt-muted)">
            {unreadOnly ? "You're all caught up." : "Updates about candidates, workforce requests and documents will show up here."}
          </p>
        ) : null}

        {groups.map(([label, list]) =>
          list.length === 0 ? null : (
            <section key={label} className="flex flex-col gap-2">
              <div className="text-[12px] font-bold tracking-[.06em] text-(--pt-muted) uppercase">{label}</div>
              <div className="pt-card overflow-hidden">
                {list.map((n, i) => {
                  const t = tileFor(n.kind);
                  const isUnread = n.readAt === null;
                  return (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => open(n)}
                      className={`flex w-full items-start gap-3 px-[14px] py-3 text-left ${i ? "border-t border-[#f3f0f5]" : ""}`}
                    >
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl" style={{ background: t.bg, color: t.fg }}>{t.icon}</span>
                      <span className="min-w-0 flex-1">
                        <span className="flex gap-2">
                          <b className={`min-w-0 flex-1 truncate text-[15px] ${isUnread ? "font-bold" : "font-semibold"}`}>{n.title}</b>
                          <span className="shrink-0 text-[12.5px] text-[#7a727c]">
                            {isUnread ? <span className="mr-1.5 inline-block size-2 rounded-full bg-(--pt-violet) align-[2px]" aria-label="Unread" /> : null}
                            {ago(n.createdAt, now)}
                          </span>
                        </span>
                        <span className="mt-0.5 block text-[13.5px] text-(--pt-muted)">{n.body}</span>
                      </span>
                      {n.href ? <span className="self-center text-[#9a929c]">{PtIcon.chev(16)}</span> : null}
                    </button>
                  );
                })}
              </div>
            </section>
          ),
        )}

        {groups.some(([, list]) => list.length > 0) ? <p className="m-0 px-1 text-[13px] leading-[1.45] text-(--pt-muted)">Tap an update to open it. Opening it marks it as read.</p> : null}

        {hasMore ? (
          <button type="button" className="pt-gbtn self-center" disabled={loadingMore} onClick={onLoadMore}>
            {loadingMore ? "Loading…" : "Show older"}
          </button>
        ) : null}
      </div>
    </div>
  );
}
