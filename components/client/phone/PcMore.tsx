"use client";

/**
 * Client phone "More" page, built like the Admin and Talent phone More pages (PA_More / PT_AMore; lead 2026-12-27:
 * "the More page of the Client doesn't match the other mobile apps"): title + search + bell; the wine person card
 * (photo, name, job title · business, chevron -> profile); one card per group under a small uppercase heading, each
 * row = 34px coloured tile, label + grey line, chevron; Sign out as a red card. Rows the pilot menu hides are left out.
 * The localhost prototype switch stays at the bottom (dev only).
 */
import Link from "next/link";
import type { ReactNode } from "react";
import { PtBell, PtIcon } from "@/components/talent-phone/kit";
import { useClientSession } from "@/lib/client/hooks";
import { usePilotHidden } from "@/lib/pilot/context";
import { useOwnPhoto } from "@/lib/shared/own-photo";
import { useClientLive } from "../ClientLiveBoot";
import { useSignOut } from "../ClientShell";

const svg = (d: ReactNode) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);

type Row = { href: string; name: string; sub: string; tile: [string, string]; icon: ReactNode };

const GROUPS: { heading: string; rows: Row[] }[] = [
  {
    heading: "Your business",
    rows: [
      { href: "/client/schedules", name: "Schedules", sub: "Who works when, by week", tile: ["#ebe6f7", "#4f3aa8"], icon: svg(<><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></>) },
      { href: "/client/requests", name: "Workforce requests", sub: "Ask Beeliv for staff", tile: ["#f3e2eb", "#6f294f"], icon: svg(<><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r="1" /><circle cx="4.5" cy="12" r="1" /><circle cx="4.5" cy="18" r="1" /></>) },
      { href: "/client/compliance", name: "Documents & compliance", sub: "Approved staff documents", tile: ["#dcf1e4", "#1d6b3f"], icon: svg(<path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z" />) },
      { href: "/client/feedback", name: "Staff feedback", sub: "Rate your staff each month", tile: ["#f3e2eb", "#6f294f"], icon: svg(<path d="M12 4l2.4 5 5.6.7-4.1 3.8 1 5.5-4.9-2.7L7.1 19l1-5.5L4 9.7 9.6 9z" />) },
    ],
  },
  {
    heading: "Money and insights",
    rows: [
      { href: "/client/payroll", name: "Payroll", sub: "Invoices and pay periods", tile: ["#f5ecd8", "#7a5d1e"], icon: svg(<><rect x="3" y="6" width="18" height="12" rx="2" /><circle cx="12" cy="12" r="2.5" /></>) },
      { href: "/client/analytics", name: "Analytics", sub: "Charts and trends", tile: ["#e0edf7", "#1f5f8b"], icon: svg(<path d="M5 19V9M12 19V5M19 19v-7" />) },
    ],
  },
  {
    heading: "Help and settings",
    rows: [
      { href: "/client/support", name: "Help & support", sub: "Message your Beeliv team", tile: ["#dcf1e4", "#1d6b3f"], icon: svg(<><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 0 1 4.8.9c0 1.6-2.3 2.1-2.3 3.6M12 17h.01" /></>) },
      { href: "/client/settings", name: "Settings", sub: "Alerts, appearance, password", tile: ["#efecf1", "#4a434c"], icon: svg(<><circle cx="12" cy="12" r="3" /><path d="M12 3v2M12 19v2M4.2 7l1.7 1M18.1 16l1.7 1M4.2 17l1.7-1M18.1 8l1.7-1" /></>) },
    ],
  },
];

function MoreRow({ row }: { row: Row }) {
  return (
    <Link href={row.href} className="pt-more-row">
      <span className="pt-more-tile" style={{ background: row.tile[0], color: row.tile[1] }}>{row.icon}</span>
      <span className="min-w-0 flex-1">
        {row.name}
        <span className="pt-more-line">{row.sub}</span>
      </span>
      <span className="text-[#a39ba6]">{PtIcon.chev(16)}</span>
    </Link>
  );
}

export function PcMore({ devTools }: { devTools?: ReactNode }) {
  const hidden = usePilotHidden();
  const session = useClientSession();
  const own = useOwnPhoto("client", useClientLive());
  const signOut = useSignOut();
  const s = session.data;
  const name = s ? `${s.user.firstName} ${s.user.lastName}`.trim() : "";
  const photo = own ?? s?.user.avatarUrl ?? null;

  return (
    <div className="pt">
      <div className="pt-top">
        <h1 className="pt-h1 min-w-0 flex-1">More</h1>
        <Link href="/client/search" className="pt-rb" aria-label="Search">{PtIcon.search(18)}</Link>
        <PtBell />
      </div>
      <div className="pt-body" style={{ gap: 18 }}>
        <Link href="/client/settings?section=s-profile" className="pt-more-me">
          <span aria-hidden="true" className="pt-more-ring" />
          <span className="pt-av relative flex-none" style={{ width: 52, height: 52 }} aria-hidden="true">
            {photo ? (
              // eslint-disable-next-line @next/next/no-img-element -- a small signed photo link
              <img src={photo} alt="" />
            ) : (
              <svg viewBox="0 0 40 40" width={52} height={52}><circle cx="20" cy="16" r="7" fill="#fff" opacity=".92" /><path d="M6 40c1.5-8.5 7-12.5 14-12.5S32.5 31.5 34 40z" fill="#fff" opacity=".92" /></svg>
            )}
          </span>
          <span className="relative min-w-0 flex-1">
            <b className="block truncate text-[17px]">{name || "Your profile"}</b>
            <span className="block truncate text-[13.5px] opacity-85">{s?.clientName || "Your account"}</span>
          </span>
          <span className="relative">{PtIcon.chev(20)}</span>
        </Link>
        {GROUPS.map((g) => {
          const rows = g.rows.filter((r) => !hidden(r.href));
          if (!rows.length) return null;
          return (
            <section key={g.heading}>
              <h2 className="pt-more-h">{g.heading}</h2>
              <div className="pt-card overflow-hidden">
                {rows.map((r) => <MoreRow key={r.href} row={r} />)}
              </div>
            </section>
          );
        })}
        <button type="button" onClick={() => void signOut()} className="pt-card pt-more-out">Sign out</button>
        {devTools}
      </div>
    </div>
  );
}
