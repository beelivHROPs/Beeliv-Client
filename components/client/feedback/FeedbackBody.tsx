"use client";

/**
 * Staff feedback (approved boards DK_CFeedback / DK_CRate / PC_Rate; database docs/contracts/client-staff-ratings.sql).
 * Once a month the client rates each staff member placed with them: Overall 1-5 stars, Punctuality / Guest service /
 * Teamwork (Great, Good, Needs work) and an optional note. Saving again this month replaces it. Beeliv sees it; staff don't.
 * Live: /api/client/ratings. Localhost prototype: sample staff, saved in memory only.
 */
import { useCallback, useEffect, useState, type KeyboardEvent } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { PageHeading } from "@/components/applicant/primitives";
import { isSampleClient } from "@/lib/client/service";
import { PersonPhoto } from "../PersonPhoto";
import { PageError, PageSkeleton } from "../recruitment/states";

type Level = "great" | "good" | "needs_work";
type Rating = { overall: number; punctuality: Level; service: Level; teamwork: Level; note: string; at: string };
type Row = { personId: string; name: string; role: string; outletName: string; since: string; rating: Rating | null };
type Load = { status: "loading" } | { status: "error" } | { status: "ready"; month: string; items: Row[] };

const LEVELS: { key: Level; label: string }[] = [
  { key: "great", label: "Great" },
  { key: "good", label: "Good" },
  { key: "needs_work", label: "Needs work" },
];
const AREAS: { key: "punctuality" | "service" | "teamwork"; label: string }[] = [
  { key: "punctuality", label: "Punctuality" },
  { key: "service", label: "Guest service" },
  { key: "teamwork", label: "Teamwork" },
];
const WORD = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

const thisMonthISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
};
const monthName = (iso: string) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString("en-GB", { month: "long" }) : "");
const shortDate = (iso: string) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "");

let SAMPLE: Row[] = [
  { personId: "s-1", name: "Chioma Okafor", role: "Waitress", outletName: "Main restaurant", since: "2026-03-02", rating: { overall: 5, punctuality: "great", service: "great", teamwork: "great", note: "Guests ask for her by name.", at: new Date().toISOString() } },
  { personId: "s-2", name: "Ibrahim Sule", role: "Bartender", outletName: "Bar", since: "2026-05-11", rating: null },
  { personId: "s-3", name: "Halima Musa", role: "Hostess", outletName: "Front of house", since: "2026-08-01", rating: null },
];

function useRatings(): Load & { reload: () => void } {
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  useEffect(() => {
    let on = true;
    if (isSampleClient()) {
      Promise.resolve().then(() => { if (on) setLoad({ status: "ready", month: thisMonthISO(), items: SAMPLE }); });
      return () => { on = false; };
    }
    fetch("/api/client/ratings", { cache: "no-store", credentials: "same-origin" })
      .then((r) => r.json())
      .then((j: { ok?: boolean; month?: string; items?: Row[] }) => {
        if (!on) return;
        if (j.ok === true && Array.isArray(j.items)) setLoad({ status: "ready", month: j.month || thisMonthISO(), items: j.items });
        else setLoad({ status: "error" });
      })
      .catch(() => { if (on) setLoad({ status: "error" }); });
    return () => { on = false; };
  }, [tick]);
  return { ...load, reload };
}

const STAR = "M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z";
function Stars({ n, size = 18 }: { n: number; size?: number }) {
  return (
    <span className="inline-flex gap-[3px]" role="img" aria-label={`${n} out of 5`}>
      {[0, 1, 2, 3, 4].map((i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className={i < n ? "text-(--ap-gold)" : "text-(--ap-line)"}><path d={STAR} /></svg>
      ))}
    </span>
  );
}

export function FeedbackBody() {
  const data = useRatings();
  const [rating, setRating] = useState<Row | null>(null);

  if (data.status === "loading") return <PageSkeleton title="Staff feedback" label="Loading staff feedback" blocks={[110, 360]} />;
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
    const body = { personId: row.personId, overall, punctuality: areas.punctuality, service: areas.service, teamwork: areas.teamwork, note: note.trim() };
    if (isSampleClient()) {
      SAMPLE = SAMPLE.map((s) => (s.personId === row.personId ? { ...s, rating: { ...(body as Omit<Rating, "at">), at: new Date().toISOString() } } : s));
      onSaved();
      return;
    }
    try {
      const res = await fetch("/api/client/ratings", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: { code?: string } };
      if (j.ok === true) onSaved();
      else if (j.error?.code === "already_rated") { setError("This month's rating is already saved and can't be changed."); setBusy(false); }
      else { setError("We couldn't save this rating. Please try again."); setBusy(false); }
    } catch {
      setError("We couldn't reach Beeliv. Check your connection and try again.");
      setBusy(false);
    }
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
