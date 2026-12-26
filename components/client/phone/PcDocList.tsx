"use client";

import { useState } from "react";
import { PtChip, PtIcon, type PtTone } from "@/components/talent-phone/kit";
import { DocumentPreviewDialog } from "@/components/shared/documents/DocumentPreview";
import { clientFileKey, isSensitiveForClient } from "@/lib/client/document-access";
import { useDemoFilesEnabled } from "@/lib/demo-files/hooks";

export interface PcDoc {
  name: string;
  sub: string;
  chip?: { tone: PtTone; label: string };
  /** Outstanding documents have no file to open. */
  noFile?: boolean;
}

const FILE = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 3h7l5 5v13H7z" /><path d="M14 3v5h5M10 13h6M10 17h4" /></svg>
);
const LOCK = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
);

/**
 * Phone documents, in the approved Admin list pattern (PA_StaffDocs): one card of rows (file icon tile, name, one
 * short line, status chip, chevron). A row opens the shared phone document preview (the same viewer Admin and Talent
 * use). Sensitive types never open: they say "Held securely by Beeliv". When files are not available yet, rows show
 * the status only.
 */
export function PcDocList({ ownerId, ownerName, docs }: { ownerId: string; ownerName: string; docs: PcDoc[] }) {
  const enabled = useDemoFilesEnabled();
  const [open, setOpen] = useState<string | null>(null);
  return (
    <>
      <div className="pt-card overflow-hidden">
        {docs.map((d) => {
          const locked = isSensitiveForClient(d.name);
          const canOpen = enabled && !locked && !d.noFile;
          const inner = (
            <>
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#f4efe3] text-(--pt-violet)">{locked ? LOCK : FILE}</span>
              <span className="min-w-0 flex-1">
                <span className="pt-nm whitespace-normal! leading-[1.3] [overflow:visible]!">{d.name}</span>
                <span className="pt-sub">{locked ? "Held securely by Beeliv" : d.sub}</span>
              </span>
              {d.chip && !locked ? <PtChip tone={d.chip.tone}>{d.chip.label}</PtChip> : null}
              {canOpen ? PtIcon.chev(18) : null}
            </>
          );
          return canOpen ? (
            <button key={d.name} type="button" className="pt-row w-full text-left" aria-label={`Open ${d.name}`} onClick={() => setOpen(d.name)}>{inner}</button>
          ) : (
            <div key={d.name} className="pt-row">{inner}</div>
          );
        })}
      </div>
      {open ? <DocumentPreviewDialog fileKey={clientFileKey(ownerId, open)} title={`${open}, ${ownerName}`} ownerName={ownerName} label={open} onClose={() => setOpen(null)} /> : null}
    </>
  );
}
