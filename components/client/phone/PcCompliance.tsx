"use client";

import Link from "next/link";
import { useState } from "react";
import { PtBell, PtChip, PtIcon, type PtTone } from "@/components/talent-phone/kit";
import { dayMonth } from "@/lib/client/format";
import { staffHref } from "@/lib/client/links";
import type { ComplianceItem, ComplianceState } from "@/lib/client/types";
import { PersonPhoto } from "../PersonPhoto";
import type { ComplianceFilter } from "../compliance/filters";

const CHIP: Record<ComplianceState, { tone: PtTone; label: string }> = {
  complete: { tone: "ok", label: "Complete" },
  expiring: { tone: "wn", label: "Expiring soon" },
  "update-required": { tone: "wn", label: "Update required" },
  outstanding: { tone: "ro", label: "Outstanding" },
};
const RANK: Record<ComplianceState, number> = { outstanding: 0, "update-required": 1, expiring: 2, complete: 3 };
const LIST = 8;

/**
 * Phone Documents & compliance, translated 1:1 from the approved artifact screen PC_Compliance: back + title;
 * Complete / Expiring / Outstanding tiles; Needs attention / Complete / All pills; one card of document rows
 * (photo, name, document · expiry, status chip) opening the staff member; the note that identity and banking stay
 * with Beeliv. A tile narrows the list to that status.
 */
export function PcCompliance({ items, counts, filter, onFilter, outletName, empty }: {
  items: ComplianceItem[];
  counts: { complete: number; expiring: number; outstanding: number };
  filter: ComplianceFilter;
  onFilter: (f: ComplianceFilter) => void;
  outletName: (id: string) => string;
  /** No records yet ("none") or not allowed ("restricted"): same header and note, one message card, no tiles or pills. */
  empty?: "none" | "restricted";
}) {
  const [all, setAll] = useState(false);
  const match = (i: ComplianceItem) => (filter === "all" ? true : filter === "attention" ? i.state !== "complete" : i.state === filter);
  const rows = items.filter(match).sort((a, b) => RANK[a.state] - RANK[b.state] || a.staffName.localeCompare(b.staffName));
  const tiles: { key: ComplianceFilter; n: number; label: string; bg: string; fg: string }[] = [
    { key: "complete", n: counts.complete, label: "Complete", bg: "#dcf1e4", fg: "#1d6b3f" },
    { key: "expiring", n: counts.expiring, label: "Expiring", bg: "#f5ecd8", fg: "#7a5d1e" },
    { key: "outstanding", n: counts.outstanding, label: "Outstanding", bg: "#ffe1e5", fg: "#8a0f1e" },
  ];
  const pick = (f: ComplianceFilter) => { setAll(false); onFilter(f); };
  return (
    <div className="pt">
      <div className="pt-top">
        <Link href="/client/more" className="pt-rb" aria-label="Back">{PtIcon.back(18)}</Link>
        <div className="pt-tt">Documents &amp; compliance</div>
        <PtBell />
      </div>
      <div className="pt-body" style={{ gap: 14 }}>
        {empty ? (
          <div className="pt-card flex flex-col gap-1.5 px-5 py-6">
            <b className="block text-[16px]">{empty === "restricted" ? "Compliance isn't shared with you" : "No documents yet"}</b>
            <span className="block text-[14px] leading-[1.45] text-(--pt-muted)">{empty === "restricted" ? "Ask your account owner or Beeliv if you need to see staff documents." : "When Beeliv places staff with you, their work documents, like food handler certificates, show here."}</span>
          </div>
        ) : (
        <>
        <div role="group" aria-label="Show" className="flex gap-2">
          {tiles.map((t) => (
            <button key={t.key} type="button" aria-pressed={filter === t.key} onClick={() => pick(filter === t.key ? "attention" : t.key)} className="min-w-0 flex-1 rounded-2xl px-2.5 py-3 text-center" style={{ background: t.bg, boxShadow: filter === t.key ? `inset 0 0 0 2px ${t.fg}` : undefined }}>
              <b className="block text-[22px] tabular-nums" style={{ color: t.fg }}>{t.n}</b>
              <span className="mt-0.5 block text-[12.5px] font-semibold text-(--pt-ink-2)">{t.label}</span>
            </button>
          ))}
        </div>

        <div role="group" aria-label="Filter" className="flex gap-2 overflow-x-auto">
          {([["attention", "Needs attention"], ["complete", "Complete"], ["all", "All"]] as const).map(([k, l]) => (
            <button key={k} type="button" className="pt-pill" aria-pressed={filter === k} onClick={() => pick(k)}>{l}</button>
          ))}
        </div>

        {rows.length === 0 ? (
          <div className="pt-card px-4 py-5 text-[14px] text-(--pt-muted)">{filter === "attention" ? "Nothing needs attention. All documents are complete." : "No documents in this view."}</div>
        ) : (
          <>
            <div className="pt-card overflow-hidden">
              {(all ? rows : rows.slice(0, LIST)).map((i) => (
                <Link key={i.id} href={staffHref(i.memberId)} className="pt-row">
                  <PersonPhoto pt name={i.staffName} placementId={i.memberId} size={40} />
                  <span className="min-w-0 flex-1">
                    <span className="pt-nm">{i.staffName}</span>
                    <span className="pt-sub">{[i.document, outletName(i.outletId), i.expiresOn ? `expires ${dayMonth(i.expiresOn)}` : ""].filter(Boolean).join(" · ")}</span>
                  </span>
                  <PtChip tone={CHIP[i.state].tone}>{CHIP[i.state].label}</PtChip>
                </Link>
              ))}
            </div>
            {rows.length > LIST ? <button type="button" className="pt-link" onClick={() => setAll((v) => !v)}>{all ? "Show less" : `Show all ${rows.length}`}</button> : null}
          </>
        )}

        {rows.length ? <p className="m-0 px-1 text-[13px] leading-[1.45] text-(--pt-muted)">Tap a tile or filter to change the list. Tap a person to open their documents.</p> : null}
        </>
        )}

        <div className="flex items-start gap-2.5 rounded-2xl bg-[#f5ecd8] px-3.5 py-3 text-[13.5px] leading-snug text-[#7a5d1e]">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-px shrink-0"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
          <span className="text-(--pt-ink-2)">You only see approved operational documents. Identity and banking details are held by Beeliv and never shown to clients.</span>
        </div>
      </div>
    </div>
  );
}
