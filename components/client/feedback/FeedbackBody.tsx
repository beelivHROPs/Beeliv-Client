"use client";

/**
 * Staff feedback (approved boards DK_CFeedback / DK_CRate / PC_Rate; database docs/contracts/client-staff-ratings.sql).
 * Once a month the client rates each staff member placed with them: Overall 1-5 stars, Punctuality / Guest service /
 * Teamwork (Great, Good, Needs work) and an optional note. Saving again this month replaces it. Beeliv sees it; staff don't.
 * Live: /api/client/ratings. Localhost prototype: sample staff, saved in memory only.
 */
import { useState, type KeyboardEvent } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { PageHeading } from "@/components/applicant/primitives";
import { useIsPhone } from "@/components/talent-phone/kit";
import { PersonPhoto } from "../PersonPhoto";
import { PcFeedback } from "../phone/PcRate";
import { PageError, PageSkeleton } from "../recruitment/states";
import { AREAS, LEVELS, STAR, WORD, monthName, saveRating, shortDate, useRatings, type Level, type Row } from "./ratings";
import { PhoneOr, PcListSk } from "@/components/client/phone/PcSkeletons";

function Stars({ n, size = 18 }: { n: number; size?: number }) {
  return (
    <span className="inline-flex gap-[3px]" role="img" aria-label={`${n} out of 5`}>
      {[0, 1, 2, 3, 4].map((i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className={i < n ? "text-(--ap-gold)" : "text-(--ap-line)"}><path d={STAR} /></svg>
      ))}
    </span>
  );
}

/** Phones get the phone page (../phone/PcRate.tsx); desktop keeps this page unchanged. */
export function FeedbackPage() {
  const phone = useIsPhone();
  if (phone === null) return <PhoneOr phone={<PcListSk title="Staff feedback" />}><PageSkeleton title="Staff feedback" label="Loading staff feedback" blocks={[110, 360]} /></PhoneOr>;
  return phone ? <PcFeedback /> : <FeedbackBody />;
}

export function FeedbackBody() {
  const data = useRatings();
  const [rating, setRating] = useState<Row | null>(null);

  if (data.status === "loading") return <PhoneOr phone={<PcListSk title="Staff feedback" />}><PageSkeleton title="Staff feedback" label="Loading staff feedback" blocks={[110, 360]} /></PhoneOr>;
  if (data.status === "error") return <PageError heading="Staff feedback" title="We couldn't load your staff" retry={data.reload} />;

  const month = monthName(data.month);
  const rated = data.items.filter((r) => r.rating);
  const avg = rated.length ? rated.reduce((n, r) => n + (r.rating?.overall ?? 0), 0) / rated.length : null;
  const left = data.items.length - rated.length;
  const ordered = [...data.items].sort((a, b) => Number(!!a.rating) - Number(!!b.rating) || a.name.localeCompare(b.name));

  return (
    <div>
      <PageHeading title="Staff feedback" subtitle={`Rate your staff once a month. Beeliv uses it to support and coach them.`} />

      {data.items.length ? (
        <div className="mb-5 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          <div className="rounded-[20px] bg-(--ap-violet) p-5 text-white">
            <span className="text-[13px] opacity-80">{month}</span>
            <b className="mt-1 block text-[26px] leading-tight">{rated.length} of {data.items.length} rated</b>
            <span className="text-[13.5px] opacity-85">{left === 0 ? "All done for this month. Thank you." : `${left} still to rate`}</span>
          </div>
          <div className="rounded-[20px] border border-(--ap-line) bg-(--ap-surface) p-5">
            <span className="text-[13px] text-(--ap-muted)">Your average this month</span>
            <b className="mt-1.5 flex items-center gap-2.5 text-[28px] text-(--ap-ink)">{avg === null ? "–" : avg.toFixed(1)} {avg === null ? null : <Stars n={Math.round(avg)} />}</b>
          </div>
          <div className="rounded-[20px] border border-(--ap-line) bg-(--ap-surface) p-5">
            <span className="text-[13px] text-(--ap-muted)">Who sees it</span>
            <b className="mt-1.5 block text-[16px] leading-snug text-(--ap-ink)">Beeliv only. Your staff don&rsquo;t see your ratings or notes.</b>
          </div>
        </div>
      ) : null}

      <section className="overflow-clip rounded-[20px] border border-(--ap-line) bg-(--ap-surface)">
        <h2 className="px-5 pt-4 pb-3 text-[17px] font-bold text-(--ap-ink)">Rate your staff · {month}</h2>
        {data.items.length === 0 ? (
          <p className="border-t border-(--ap-line-2) px-5 py-6 text-[14.5px] text-(--ap-muted)">When Beeliv places staff with you, they show here for you to rate.</p>
        ) : (
          ordered.map((r) => (
            <div key={r.personId} {...(r.rating ? { role: "button", tabIndex: 0, "aria-label": `View ${r.name}'s rating`, onClick: () => setRating(r), onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setRating(r); } } } : {})}
              className={`flex min-h-[66px] flex-wrap items-center gap-3.5 border-t border-(--ap-line-2) px-5 py-3 ${r.rating ? "cursor-pointer transition-colors hover:bg-(--ap-tint-soft) focus-visible:bg-(--ap-tint-soft) focus-visible:outline-none" : ""}`}>
              <PersonPhoto name={r.name} size={40} />
              <span className="min-w-0 flex-1">
                <b className="block truncate text-[15px] text-(--ap-ink)">{r.name}</b>
                <span className="block truncate text-[13px] text-(--ap-muted)">{[r.role, r.outletName].filter(Boolean).join(" · ")}</span>
              </span>
              {r.rating ? (
                <>
                  <Stars n={r.rating.overall} />
                  <span className="text-[13px] text-(--ap-muted)">Rated {shortDate(r.rating.at)}</span>
                </>
              ) : (
                <>
                  <span className="hidden text-[13px] text-(--ap-muted) sm:inline">Not rated yet</span>
                  <button type="button" onClick={() => setRating(r)} className="ap-btn ap-btn-p ap-btn-sm">Rate</button>
                </>
              )}
            </div>
          ))
        )}
      </section>

      {rating ? <RateSheet key={rating.personId} row={rating} month={month} onClose={() => setRating(null)} onSaved={() => { setRating(null); data.reload(); }} /> : null}
    </div>
  );
}

function RateSheet({ row, month, onClose, onSaved }: { row: Row; month: string; onClose: () => void; onSaved: () => void }) {
  const r = row.rating;
  const [overall, setOverall] = useState(r?.overall ?? 0);
  const [areas, setAreas] = useState<Record<string, Level | null>>({ punctuality: r?.punctuality ?? null, service: r?.service ?? null, teamwork: r?.teamwork ?? null });
  const [note, setNote] = useState(r?.note ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const first = row.name.split(" ")[0];
  const locked = !!r; // a saved rating is view-only (locked once saved)
  const ready = overall > 0 && AREAS.every((a) => areas[a.key]);

  const save = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setError("");
    const failed = await saveRating(row.personId, { overall, punctuality: areas.punctuality as Level, service: areas.service as Level, teamwork: areas.teamwork as Level, note });
    if (failed === null) onSaved();
    else { setError(failed); setBusy(false); }
  };

  return (
    <Dialog.Root open onOpenChange={(o) => { if (!o) onClose(); }}>
      <Dialog.Portal container={typeof document === "undefined" ? undefined : (document.querySelector(".applicant-shell") as HTMLElement | null)}>
        <Dialog.Backdrop className="fixed inset-0 z-[70] bg-[rgba(17,17,27,.42)]" />
        <Dialog.Popup className="fixed inset-x-0 bottom-0 z-[71] flex max-h-[92vh] flex-col overflow-y-auto rounded-t-[28px] bg-(--ap-surface) outline-none sm:inset-y-0 sm:right-0 sm:left-auto sm:max-h-none sm:w-[480px] sm:rounded-none">
          <div className="flex items-center justify-between px-6 pt-6 pb-1">
            <Dialog.Title className="font-serif text-[26px] font-medium text-(--ap-ink)">{locked ? `${month} rating` : `Rate ${month}`}</Dialog.Title>
            <Dialog.Close aria-label="Close" className="flex size-10 items-center justify-center rounded-full text-[22px] text-(--ap-ink) hover:bg-(--ap-tint-soft)">&times;</Dialog.Close>
          </div>
          <div className="flex flex-1 flex-col gap-5 px-6 py-3">
            <div className="flex items-center gap-3 rounded-2xl bg-(--ap-tint-soft) p-3.5">
              <PersonPhoto name={row.name} size={46} />
              <span className="min-w-0">
                <b className="block text-[16px] text-(--ap-ink)">{row.name}</b>
                <span className="text-[13.5px] text-(--ap-muted)">{[row.role, row.outletName].filter(Boolean).join(" · ")}</span>
              </span>
            </div>

            <fieldset>
              <legend className="mb-2 text-[14px] font-bold text-(--ap-ink-2)">Overall</legend>
              <div className="flex items-center gap-3.5">
                <span className="flex gap-1.5" role="radiogroup" aria-label="Overall rating">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} type="button" role="radio" aria-checked={overall === n} aria-label={`${n} star${n === 1 ? "" : "s"}`} disabled={locked} onClick={() => setOverall(n)} className="rounded-md p-0.5 disabled:cursor-default">
                      <svg width="36" height="36" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className={n <= overall ? "text-(--ap-gold)" : "text-(--ap-line)"}><path d={STAR} /></svg>
                    </button>
                  ))}
                </span>
                <b className="text-[15px] text-(--ap-ink)">{WORD[overall]}</b>
              </div>
            </fieldset>

            {AREAS.map((a) => (
              <fieldset key={a.key}>
                <legend className="mb-2 text-[14px] font-bold text-(--ap-ink-2)">{a.label}</legend>
                <div className="flex gap-2" role="radiogroup" aria-label={a.label}>
                  {LEVELS.map((l) => {
                    const on = areas[a.key] === l.key;
                    return (
                      <button key={l.key} type="button" role="radio" aria-checked={on} disabled={locked} onClick={() => setAreas((s) => ({ ...s, [a.key]: l.key }))}
                        className={`h-10 flex-1 rounded-xl text-[14px] font-extrabold transition-colors disabled:cursor-default ${on ? "bg-(--ap-violet) text-white" : locked ? "bg-(--ap-tint-soft) text-(--ap-muted)" : "bg-(--ap-tint-soft) text-(--ap-ink) hover:bg-(--ap-tint)"}`}>
                        {l.label}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            ))}

            {locked ? (
              <div className="flex flex-col gap-2">
                <span className="text-[14px] font-bold text-(--ap-ink-2)">Your note</span>
                <p className="rounded-2xl bg-(--ap-tint-soft) p-3.5 text-[15px] leading-relaxed whitespace-pre-line text-(--ap-ink)">{r?.note || "No note added."}</p>
              </div>
            ) : (
            <label className="flex flex-col gap-2">
              <span className="text-[14px] font-bold text-(--ap-ink-2)">Anything to add? <span className="font-medium text-(--ap-muted)">(optional)</span></span>
              <textarea rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder={`What is ${first} doing well, or what could be better?`}
                className="rounded-2xl border border-(--ap-line) bg-(--ap-surface) p-3.5 text-[16px] text-(--ap-ink) outline-none focus:border-(--ap-violet)" />
            </label>
            )}
            <p className="text-[13.5px] text-(--ap-muted)">{locked ? `Rated ${shortDate(r?.at ?? "")}. Saved ratings can't be changed. Beeliv sees this; ${first} doesn't.` : <>Beeliv sees this. {first} doesn&rsquo;t see your rating or note. Once saved, this month&rsquo;s rating can&rsquo;t be changed.</>}</p>
            {error ? <p role="alert" className="text-[14px] font-semibold text-(--ap-rose)">{error}</p> : null}
          </div>
          <div className="flex gap-3 border-t border-(--ap-line) px-6 pt-4 pb-[calc(20px+env(safe-area-inset-bottom,0px))]">
            {locked ? <Dialog.Close className="ap-btn ap-btn-p flex-1">Close</Dialog.Close> : (
              <>
                <Dialog.Close className="ap-btn ap-btn-o flex-1">Cancel</Dialog.Close>
                <button type="button" onClick={save} disabled={!ready || busy} className="ap-btn ap-btn-p flex-1 disabled:opacity-50">{busy ? "Saving…" : "Save rating"}</button>
              </>
            )}
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
