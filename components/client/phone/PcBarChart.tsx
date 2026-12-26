"use client";

/**
 * THE phone bar chart (lead 2026-12-21: every phone bar chart reuses the Client attendance analytics bar chart).
 * A 1:1 translation of the sheet PC_AnalyticsAttendance: gold caption, one big number, a plain-words line, then soft
 * rounded bars with the latest bar solid and short labels under them. Same component as Admin's PaBarChart, in the
 * Client sheet's green. Colour is never the only signal: the number and the words say it; the bars carry a summary.
 */
import type { ReactNode } from "react";

export interface PcBar { key: string; label: string; value: number; title?: string }

export function PcBarChart({ caption, value, line, lineTone, bars, summary, solid = "#1d6b3f", soft = "#dcf1e4" }: {
  caption: string;
  value: ReactNode;
  line?: ReactNode;
  lineTone?: "good" | "bad";
  bars: PcBar[];
  summary: string;
  solid?: string;
  soft?: string;
}) {
  const max = Math.max(1, ...bars.map((b) => b.value));
  const last = bars.length - 1;
  return (
    <div className="pt-card" style={{ padding: 16 }}>
      <span className="block text-[12px] font-bold tracking-[.06em] text-[#b59a5b] uppercase">{caption}</span>
      <b className="mt-0.5 block text-[32px] leading-tight tabular-nums">{value}</b>
      {line ? <span className={`pt-sub block whitespace-normal! ${lineTone === "good" ? "text-[#1d6b3f]!" : lineTone === "bad" ? "text-[#b4233c]!" : ""}`}>{line}</span> : null}
      {bars.length === 0 ? null : (
        <>
          <div role="img" aria-label={summary} className="flex items-end gap-2 pt-1.5" style={{ height: 96 }}>
            {bars.map((b, i) => (
              <span key={b.key} title={`${b.title ?? b.label}: ${b.value}`} className="pc-bar flex-1 rounded-[8px_8px_3px_3px]" data-on={i === last ? "1" : undefined} style={{ height: `${Math.max(4, Math.round((b.value / max) * 100))}%`, background: i === last ? solid : soft }} />
            ))}
          </div>
          <div className="mt-1 flex gap-2 text-[11.5px] text-[#7a727c]" aria-hidden="true">
            {bars.length > 7 ? (
              <span className="flex w-full justify-between gap-3">
                {[0, Math.floor(last / 2), last].map((i, n) => (
                  <span key={bars[i].key + n} className="min-w-0 truncate">{bars[i].label}</span>
                ))}
              </span>
            ) : bars.map((b) => <span key={b.key} className="min-w-0 flex-1 truncate text-center">{b.label}</span>)}
          </div>
        </>
      )}
    </div>
  );
}
