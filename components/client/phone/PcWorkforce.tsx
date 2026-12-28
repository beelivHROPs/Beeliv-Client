"use client";

import Link from "next/link";
import { useState } from "react";
import { PtBell, PtChip, PtIcon } from "@/components/talent-phone/kit";
import { DEPARTMENT_LABEL } from "@/lib/client/labels";
import { NEW_REQUEST_HREF, staffHref } from "@/lib/client/links";
import type { WorkforceMember } from "@/lib/client/types";
import { PersonPhoto } from "../PersonPhoto";
import { PtFiltersSheet, type PtFilterGroup } from "@/components/talent-phone/PtSheets";

const ALL = "all";

/**
 * Phone "My Workforce", translated 1:1 from the approved artifact screen PC_Workforce: title + line, search and bell;
 * three count tiles (Active, Outlets, Departments); a search field; Filters + All / Active / Ended; one card of staff
 * rows (photo, name, role · outlet, status chip). Same data and URL filters as the desktop page (WorkforceBody).
 */
export function PcWorkforce({
  members, rows, shown, onMore, search, assignment, onAssignment, groups, active, onReset, outletCount, outletName, empty, filtered, onClear,
}: {
  members: WorkforceMember[];
  rows: WorkforceMember[];
  shown: number;
  onMore: () => void;
  search: { value: string; onChange: (v: string) => void };
  assignment: string;
  onAssignment: (v: string) => void;
  /** Filter sheet groups (department, role, outlet). Assignment is the pill row. */
  groups: PtFilterGroup[];
  active: number;
  onReset: () => void;
  outletCount: number;
  outletName: (id: string) => string;
  empty: boolean;
  filtered: boolean;
  onClear: () => void;
}) {
  const [open, setOpen] = useState(false);
  const activeCount = members.filter((m) => m.assignmentStatus === "active").length;
  const departments = new Set(members.map((m) => m.departmentId)).size;
  const tiles = [
    { n: activeCount, label: "Active", bg: "#dcf1e4", fg: "#1d6b3f" },
    { n: outletCount, label: outletCount === 1 ? "Outlet" : "Outlets", bg: "var(--pt-lav)", fg: "var(--pt-violet)" },
    { n: departments, label: departments === 1 ? "Department" : "Departments", bg: "#f5ecd8", fg: "#7a5d1e" },
  ];
  return (
    <div className="pt">
      <div className="pt-top">
        <h1 className="pt-h1 min-w-0 flex-1 truncate text-[26px]!">My Workforce</h1>
        <Link href="/client/search" className="pt-rb" aria-label="Search">{PtIcon.search(18)}</Link>
        <PtBell />
      </div>

      <div className="pt-body" style={{ gap: 14 }}>
        <p className="-mt-2 mb-0 text-[13.5px] text-(--pt-muted)">Staff placed at your outlets</p>
        <div className="flex gap-2">
          {tiles.map((t) => (
            <div key={t.label} className="min-w-0 flex-1 rounded-2xl px-2.5 py-3 text-center" style={{ background: t.bg }}>
              <b className="block text-[22px] tabular-nums" style={{ color: t.fg }}>{t.n}</b>
              <span className="mt-0.5 block text-[12.5px] font-semibold text-(--pt-ink-2)">{t.label}</span>
            </div>
          ))}
        </div>
        {empty ? (
          <div className="pt-card flex flex-col gap-2 px-5 py-6">
            <b className="block text-[16px]">No staff placed yet</b>
            <span className="block text-[14px] leading-[1.45] text-(--pt-muted)">When Beeliv places staff with you, they show here with their role and outlet. Need people? Tell us who you&apos;re looking for.</span>
            <Link href={NEW_REQUEST_HREF} className="pt-pbtn mt-2">Request staff</Link>
          </div>
        ) : (
          <>

            <label className="pt-search">
              {PtIcon.search(18)}
              <span className="sr-only">Search staff</span>
              <input type="search" value={search.value} onChange={(e) => search.onChange(e.target.value)} placeholder="Search name or role" />
            </label>

            <div role="group" aria-label="Filter" className="flex items-center gap-2 overflow-x-auto">
              <button type="button" className="pt-pill inline-flex items-center gap-1.5" aria-haspopup="dialog" onClick={() => setOpen(true)}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4" /></svg>
                Filters{active ? ` · ${active}` : ""}
              </button>
              {[{ v: ALL, l: "All" }, { v: "active", l: "Active" }, { v: "ended", l: "Ended" }].map((o) => (
                <button key={o.v} type="button" className="pt-pill" aria-pressed={assignment === o.v} onClick={() => onAssignment(o.v)}>{o.l}</button>
              ))}
            </div>

            {rows.length === 0 ? (
              <div className="pt-card px-5 py-7 text-center">
                <b className="block text-[16px]">No staff match these filters</b>
                <span className="mt-1 block text-[14px] text-(--pt-muted)">Try a different search, or clear the filters to see everyone.</span>
                <button type="button" onClick={onClear} className="pt-gbtn mt-3">Clear filters</button>
              </div>
            ) : (
              <>
                <div className="pt-card overflow-hidden">
                  {rows.slice(0, shown).map((m) => (
                    <Link key={m.id} href={staffHref(m.id)} className="pt-row">
                      <PersonPhoto pt name={m.name} photoUrl={m.photoUrl} placementId={m.id} size={40} />
                      <span className="min-w-0 flex-1">
                        <span className="pt-nm">{m.name}</span>
                        <span className="pt-sub">{[m.role || DEPARTMENT_LABEL[m.departmentId], outletName(m.outletId)].filter(Boolean).join(" · ")}</span>
                      </span>
                      <PtChip tone={m.assignmentStatus === "active" ? "ok" : "mu"}>{m.assignmentStatus === "active" ? "Active" : "Ended"}</PtChip>
                    </Link>
                  ))}
                </div>
                {rows.length > shown || filtered ? (
                  <div className="flex items-center justify-between gap-3 text-[13px] text-(--pt-muted)">
                    <span>Showing {Math.min(shown, rows.length)} of {rows.length}</span>
                    <span className="flex items-center gap-2">
                      {filtered ? <button type="button" onClick={onClear} className="pt-link">Clear filters</button> : null}
                      {rows.length > shown ? <button type="button" onClick={onMore} className="pt-gbtn">Show more</button> : null}
                    </span>
                  </div>
                ) : null}
              </>
            )}
            <p className="m-0 px-1 text-[13px] leading-[1.45] text-(--pt-muted)">Tap the filters to narrow the list. Tap a person to see their profile, attendance and documents.</p>
          </>
        )}
      </div>

      <PtFiltersSheet open={open} onClose={() => setOpen(false)} groups={groups} onReset={onReset} resultCount={rows.length} noun="person" />
    </div>
  );
}
