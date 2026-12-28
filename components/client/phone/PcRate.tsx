"use client";

/**
 * Phone staff feedback, translated from the approved sheet PC_Rate: a bottom sheet with the person (photo, "Rate Chioma ·
 * December", role · outlet), five gold stars with a word, Punctuality / Guest service / Teamwork as Great / Good / Needs
 * work, and "Save rating". The optional note and the "Beeliv sees this" line come from the desktop sheet (desktop parity).
 * A saved rating opens view-only: this month's rating can't be changed. Data and saving: ../feedback/ratings.ts.
 * PcFeedback is the phone Staff feedback page (More > Staff feedback): this month's progress, then everyone to rate.
 */
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { PtChip, PtIcon } from "@/components/talent-phone/kit";
import { toast } from "@/components/ui/toast";
import { AREAS, LEVELS, STAR, WORD, monthName, saveRating, shortDate, useRatings, type Level, type Row } from "../feedback/ratings";
import { PersonPhoto } from "../PersonPhoto";
import { X } from "@/components/applicant/icons";

export function PcStars({ n, size = 16 }: { n: number; size?: number }) {
  return (
    <span className="inline-flex gap-[3px]" role="img" aria-label={`${n} out of 5`}>
      {[0, 1, 2, 3, 4].map((i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill={i < n ? "#c9a24a" : "#e6dfdb"} className={i < n ? "" : "pc-star-off"}><path d={STAR} /></svg>
      ))}
    </span>
  );
}

export function PcRateSheet({ row, month, onClose, onSaved }: { row: Row; month: string; onClose: () => void; onSaved: () => void }) {
  const r = row.rating;
  const locked = !!r;
  const first = row.name.trim().split(/\s+/)[0] || "this person";
  const [overall, setOverall] = useState(r?.overall ?? 0);
  const [areas, setAreas] = useState<Record<string, Level | null>>({ punctuality: r?.punctuality ?? null, service: r?.service ?? null, teamwork: r?.teamwork ?? null });
  const [note, setNote] = useState(r?.note ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ready = overall > 0 && AREAS.every((a) => areas[a.key]);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const html = document.documentElement;
    const was = html.style.overflow;
    html.style.overflow = "hidden";
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      html.style.overflow = was;
      back?.focus?.();
    };
  }, [onClose]);

  const save = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setError("");
    const failed = await saveRating(row.personId, { overall, punctuality: areas.punctuality as Level, service: areas.service as Level, teamwork: areas.teamwork as Level, note });
    if (failed === null) {
      toast.add({ title: `Rating saved for ${first}`, type: "success" });
      onSaved();
    } else { setError(failed); setBusy(false); }
  };

  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="client-theme">
      <div className="pt pt-sheet-wrap">
        <div className="pt-sheet-dim" onClick={onClose} aria-hidden="true" />
        <div ref={panel} role="dialog" aria-modal="true" aria-label={`Rate ${row.name}`} tabIndex={-1} className="pt-sheet">
          <span className="pt-sheet-grab" aria-hidden="true" />
          <div className="pt-sheet-body flex flex-col gap-4" style={{ paddingTop: 6 }}>
            <div className="flex items-center gap-3">
              <PersonPhoto pt name={row.name} placementId={row.placementIds?.[0]} size={44} />
              <span className="min-w-0 flex-1">
                <b className="block truncate text-[16px]">{locked ? `${first}'s rating · ${month}` : `Rate ${first} · ${month}`}</b>
                <span className="block truncate text-[13px] text-(--pt-muted)">{[row.role, row.outletName].filter(Boolean).join(" · ")}</span>
              </span>
              <button type="button" aria-label="Close" onClick={onClose} className="-mr-2 flex size-10 shrink-0 items-center justify-center rounded-full text-(--pt-muted)">
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex items-center gap-3" role="radiogroup" aria-label="Overall rating">
              <span className="inline-flex gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" role="radio" aria-checked={overall === n} aria-label={`${n} star${n === 1 ? "" : "s"}`} disabled={locked} onClick={() => setOverall(n)} className="rounded-md p-0 disabled:cursor-default">
                    <svg width="36" height="36" viewBox="0 0 24 24" aria-hidden="true" fill={n <= overall ? "#c9a24a" : "#e6dfdb"} className={n <= overall ? "" : "pc-star-off"}><path d={STAR} /></svg>
                  </button>
                ))}
              </span>
              <b className="text-[15px]">{WORD[overall]}</b>
            </div>

            {AREAS.map((a) => (
              <div key={a.key} className="flex flex-col gap-2">
                <span className="text-[14px] font-bold text-[#4a434c]">{a.label}</span>
                <div className="flex gap-2" role="radiogroup" aria-label={a.label}>
                  {LEVELS.map((l) => {
                    const on = areas[a.key] === l.key;
                    return (
                      <button key={l.key} type="button" role="radio" aria-checked={on} disabled={locked} onClick={() => setAreas((s) => ({ ...s, [a.key]: l.key }))}
                        className={`pc-lvl h-10 flex-1 rounded-xl text-[14px] font-extrabold disabled:cursor-default ${on ? "bg-[#6f294f] text-white" : "bg-[#faf6f8] text-[#1f1a20]"}`} data-on={on ? "1" : undefined}>
                        {l.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            {locked ? (
              r?.note ? (
                <div className="flex flex-col gap-2">
                  <span className="text-[14px] font-bold text-[#4a434c]">Your note</span>
                  <p className="m-0 rounded-2xl bg-[#faf6f8] p-3.5 text-[15px] leading-relaxed whitespace-pre-line pc-lvl">{r.note}</p>
                </div>
              ) : null
            ) : (
              <label className="flex flex-col gap-2">
                <span className="text-[14px] font-bold text-[#4a434c]">Anything to add? <span className="font-medium text-(--pt-muted)">(optional)</span></span>
                <textarea rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder={`What is ${first} doing well, or what could be better?`} className="pt-fld min-h-[88px] resize-none py-3" />
              </label>
            )}
            <p className="m-0 px-1 text-[13px] leading-[1.45] text-(--pt-muted)">
              {locked ? `Rated ${shortDate(r?.at ?? "")}. Saved ratings can't be changed. Beeliv sees this; ${first} doesn't.` : `Beeliv sees this; ${first} doesn't. Once saved, this month's rating can't be changed.`}
            </p>
            {error ? <p role="alert" className="m-0 text-[14px] font-semibold text-[#b4233c]">{error}</p> : null}
          </div>
          {locked ? null : (
            <div className="pt-sheet-foot">
              <button type="button" className="pt-pbtn w-full disabled:opacity-50" disabled={!ready || busy} onClick={save}>{busy ? "Saving…" : "Save rating"}</button>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Phone Staff feedback page: this month's progress, then each person (not rated first) with Rate or their stars. */
export function PcFeedback() {
  const data = useRatings();
  const [open, setOpen] = useState<Row | null>(null);

  return (
    <div className="pt">
      <div className="pt-top">
        <Link href="/client/more" className="pt-rb" aria-label="Back">{PtIcon.back(18)}</Link>
        <div className="pt-tt">Staff feedback</div>
        <span style={{ width: 40 }} />
      </div>
      <div className="pt-body" style={{ gap: 14 }}>
        {data.status === "loading" ? (
          <>
            <div className="pt-card h-[120px] animate-pulse" aria-busy="true" aria-label="Loading staff feedback" />
            <div className="pt-card h-[220px] animate-pulse" />
          </>
        ) : data.status === "error" ? (
          <div className="pt-card px-4 py-6 text-center">
            <p className="m-0 text-[14px] text-(--pt-muted)">We couldn&apos;t load your staff.</p>
            <button type="button" className="pt-gbtn mt-3" onClick={data.reload}>Try again</button>
          </div>
        ) : data.items.length === 0 ? (
          <p className="pt-card m-0 px-4 py-6 text-center text-[14px] text-(--pt-muted)">When Beeliv places staff with you, they show here for you to rate.</p>
        ) : (
          (() => {
            const month = monthName(data.month);
            const rated = data.items.filter((r) => r.rating);
            const left = data.items.length - rated.length;
            const avg = rated.length ? rated.reduce((n, r) => n + (r.rating?.overall ?? 0), 0) / rated.length : null;
            const ordered = [...data.items].sort((a, b) => Number(!!a.rating) - Number(!!b.rating) || a.name.localeCompare(b.name));
            return (
              <>
                <div className="rounded-[24px] bg-[#6f294f] p-[18px] text-white">
                  <span className="text-[12px] font-bold tracking-[.07em] text-[#e9d7a6] uppercase">{month}</span>
                  <b className="mt-1 block text-[26px] leading-tight">{rated.length} of {data.items.length} rated</b>
                  <span className="mt-0.5 block text-[14px] text-white/85">{left === 0 ? "All done for this month. Thank you." : `${left} still to rate`}{avg === null ? "" : ` · average ${avg.toFixed(1)}`}</span>
                </div>
                <div className="pt-card overflow-hidden">
                  {ordered.map((r) => (
                    <button key={r.personId} type="button" onClick={() => setOpen(r)} className="pt-row w-full border-x-0 border-b-0 bg-transparent text-left">
                      <PersonPhoto pt name={r.name} placementId={r.placementIds?.[0]} size={40} />
                      <span className="min-w-0 flex-1">
                        <span className="pt-nm">{r.name}</span>
                        <span className="pt-sub">{r.rating ? `Rated ${shortDate(r.rating.at)}` : [r.role, r.outletName].filter(Boolean).join(" · ")}</span>
                      </span>
                      {r.rating ? <PcStars n={r.rating.overall} size={14} /> : <PtChip tone="wn">Rate</PtChip>}
                    </button>
                  ))}
                </div>
                <p className="m-0 px-1 text-[13px] leading-[1.45] text-(--pt-muted)">Rate your staff once a month. Beeliv uses it to support and coach them; your staff don&apos;t see it.</p>
              </>
            );
          })()
        )}
      </div>
      {open && data.status === "ready" ? <PcRateSheet key={open.personId} row={open} month={monthName(data.month)} onClose={() => setOpen(null)} onSaved={() => { setOpen(null); data.reload(); }} /> : null}
    </div>
  );
}
