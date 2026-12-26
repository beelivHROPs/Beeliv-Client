"use client";

/**
 * Client phone "More" page (Stage 3, artifact PC_More): title + search + bell, then two cards of rows (tile, name, one
 * line, chevron). Rows the pilot menu hides are left out. The localhost prototype switch stays at the bottom (dev only).
 */
import Link from "next/link";
import { PtBell, PtIcon } from "@/components/talent-phone/kit";
import { usePilotHidden } from "@/lib/pilot/context";

const svg = (d: React.ReactNode) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);

type Row = { href: string; name: string; sub: string; bg: string; fg: string; icon: React.ReactNode };

const MAIN: Row[] = [
  { href: "/client/schedules", name: "Schedules", sub: "Who works when, by week", bg: "#ebe6f7", fg: "#4f3aa8", icon: svg(<><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></>) },
  { href: "/client/requests", name: "Workforce requests", sub: "Ask Beeliv for staff", bg: "#f3e2eb", fg: "#6f294f", icon: svg(<><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r="1" /><circle cx="4.5" cy="12" r="1" /><circle cx="4.5" cy="18" r="1" /></>) },
  { href: "/client/compliance", name: "Documents & compliance", sub: "Approved staff documents", bg: "#dcf1e4", fg: "#1d6b3f", icon: svg(<path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z" />) },
  { href: "/client/feedback", name: "Staff feedback", sub: "Rate your staff each month", bg: "#f3e2eb", fg: "#6f294f", icon: svg(<path d="M12 4l2.4 5 5.6.7-4.1 3.8 1 5.5-4.9-2.7L7.1 19l1-5.5L4 9.7 9.6 9z" />) },
  { href: "/client/payroll", name: "Payroll", sub: "Invoices and pay periods", bg: "#f5ecd8", fg: "#7a5d1e", icon: svg(<><rect x="3" y="6" width="18" height="12" rx="2" /><circle cx="12" cy="12" r="2.5" /></>) },
  { href: "/client/analytics", name: "Analytics", sub: "Charts and trends", bg: "#e0edf7", fg: "#1f5f8b", icon: svg(<path d="M5 19V9M12 19V5M19 19v-7" />) },
];
const ACCOUNT: Row[] = [
  { href: "/client/support", name: "Support", sub: "Message your Beeliv team", bg: "#efecf1", fg: "#4a434c", icon: svg(<><circle cx="12" cy="12" r="8" /><path d="M9.8 9.5a2.3 2.3 0 0 1 4.4.8c0 1.6-2.2 2-2.2 3.4M12 16.5v.3" /></>) },
  { href: "/client/settings", name: "Account & settings", sub: "Profile, alerts, appearance", bg: "#efecf1", fg: "#4a434c", icon: svg(<><circle cx="12" cy="12" r="3" /><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1" /></>) },
];

function Card({ rows }: { rows: Row[] }) {
  if (rows.length === 0) return null;
  return (
    <div className="pt-card overflow-hidden">
      {rows.map((r) => (
        <Link key={r.href} href={r.href} className="pt-row">
          <span className="flex size-10 flex-none items-center justify-center rounded-xl" style={{ background: r.bg, color: r.fg }}>{r.icon}</span>
          <span className="min-w-0 flex-1">
            <span className="pt-nm">{r.name}</span>
            <span className="pt-sub">{r.sub}</span>
          </span>
          <span className="text-(--pt-soft)">{PtIcon.chev(16)}</span>
        </Link>
      ))}
    </div>
  );
}

export function PcMore({ devTools }: { devTools?: React.ReactNode }) {
  const hidden = usePilotHidden();
  return (
    <div className="pt">
      <div className="pt-top">
        <h1 className="pt-h1 min-w-0 flex-1 text-[26px]!">More</h1>
        <Link href="/client/search" className="pt-rb" aria-label="Search">{PtIcon.search(18)}</Link>
        <PtBell />
      </div>
      <div className="pt-body" style={{ gap: 14 }}>
        <Card rows={MAIN.filter((r) => !hidden(r.href))} />
        <Card rows={ACCOUNT.filter((r) => !hidden(r.href))} />
        {devTools}
      </div>
    </div>
  );
}
