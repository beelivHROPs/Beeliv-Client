"use client";

/**
 * Staff feedback data, shared by the desktop page (FeedbackBody) and the phone pages (../phone/PcRate.tsx).
 * Once a month the client rates each staff member placed with them (docs/contracts/client-staff-ratings.sql).
 * Live: /api/client/ratings. Localhost prototype: sample staff, saved in memory only.
 */
import { useCallback, useEffect, useState } from "react";
import { isSampleClient } from "@/lib/client/service";

export type Level = "great" | "good" | "needs_work";
export type Rating = { overall: number; punctuality: Level; service: Level; teamwork: Level; note: string; at: string };
/** placementIds: this person's current placements (workforce member ids), so a staff profile finds its row. */
export type Row = { personId: string; name: string; role: string; outletName: string; since: string; placementIds?: string[]; rating: Rating | null };
export type RatingsLoad = { status: "loading" } | { status: "error" } | { status: "ready"; month: string; items: Row[] };
export type RatingInput = { overall: number; punctuality: Level; service: Level; teamwork: Level; note: string };

export const LEVELS: { key: Level; label: string }[] = [
  { key: "great", label: "Great" },
  { key: "good", label: "Good" },
  { key: "needs_work", label: "Needs work" },
];
export const AREAS: { key: "punctuality" | "service" | "teamwork"; label: string }[] = [
  { key: "punctuality", label: "Punctuality" },
  { key: "service", label: "Guest service" },
  { key: "teamwork", label: "Teamwork" },
];
export const WORD = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];
export const STAR = "M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z";

export const thisMonthISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
};
export const monthName = (iso: string) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString("en-GB", { month: "long" }) : "");
export const shortDate = (iso: string) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "");

let SAMPLE: Row[] = [
  { personId: "s-1", name: "Chioma Okafor", role: "Waitress", outletName: "Main restaurant", since: "2026-03-02", rating: { overall: 5, punctuality: "great", service: "great", teamwork: "great", note: "Guests ask for her by name.", at: new Date().toISOString() } },
  { personId: "s-2", name: "Ibrahim Sule", role: "Bartender", outletName: "Bar", since: "2026-05-11", rating: null },
  { personId: "s-3", name: "Halima Musa", role: "Hostess", outletName: "Front of house", since: "2026-08-01", rating: null },
];

/** Prototype only: a sample staff profile that is not in the three sample rows gets its own row (in memory). */
export function sampleRowFor(m: { id: string; name: string; role: string; startDate: string }, outletName: string): Row {
  const found = SAMPLE.find((r) => r.placementIds?.includes(m.id));
  if (found) return found;
  const row: Row = { personId: m.id, name: m.name, role: m.role, outletName, since: m.startDate, placementIds: [m.id], rating: null };
  SAMPLE = [...SAMPLE, row];
  return row;
}

export function useRatings(): RatingsLoad & { reload: () => void } {
  const [load, setLoad] = useState<RatingsLoad>({ status: "loading" });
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

/** Save this month's rating. Resolves to an error sentence, or null when saved. */
export async function saveRating(personId: string, input: RatingInput): Promise<string | null> {
  const body = { personId, ...input, note: input.note.trim() };
  if (isSampleClient()) {
    SAMPLE = SAMPLE.map((s) => (s.personId === personId ? { ...s, rating: { ...body, at: new Date().toISOString() } } : s));
    return null;
  }
  try {
    const res = await fetch("/api/client/ratings", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: { code?: string } };
    if (j.ok === true) return null;
    if (j.error?.code === "already_rated") return "This month's rating is already saved and can't be changed.";
    return "We couldn't save this rating. Please try again.";
  } catch {
    return "We couldn't reach Beeliv. Check your connection and try again.";
  }
}
