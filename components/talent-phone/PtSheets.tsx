"use client";

/**
 * Approved phone sheets (the Admin phone sheet pattern, PaSheet values, same as the Talent app's PtSheets): a bottom
 * sheet with grab handle, title and close; rows that open a group; options with a tick; Reset + "Show N" in the foot.
 * Desktop never renders these.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

const X = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>;
const BACK = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>;
const CHEV = <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#9a929c" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>;
const TICK = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--pt-violet)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>;

export function PtSheet({ title, open, onClose, onBack, children, foot }: { title: string; open: boolean; onClose: () => void; onBack?: () => void; children: ReactNode; foot?: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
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
  }, [open, onClose]);
  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="client-theme">
      <div className="pt pt-sheet-wrap">
        <div className="pt-sheet-dim" onClick={onClose} aria-hidden="true" />
        <div ref={panel} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} className="pt-sheet">
          <span className="pt-sheet-grab" aria-hidden="true" />
          <div className="pt-sheet-head">
            {onBack ? <button type="button" className="pt-sheet-x" aria-label="Back" onClick={onBack}>{BACK}</button> : null}
            <b>{title}</b>
            <button type="button" className="pt-sheet-x" aria-label="Close" onClick={onClose}>{X}</button>
          </div>
          <div className="pt-sheet-body">{children}</div>
          {foot ? <div className="pt-sheet-foot">{foot}</div> : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}

export function PtSheetRow({ title, sub, selected, onClick, trailing }: { title: ReactNode; sub?: ReactNode; selected?: boolean; onClick?: () => void; trailing?: ReactNode }) {
  return (
    <button type="button" className="pt-sheet-row" aria-pressed={selected} onClick={onClick}>
      <span className="min-w-0 flex-1">{title}{sub ? <span className="pt-sheet-sub">{sub}</span> : null}</span>
      {trailing ?? (selected === undefined ? CHEV : selected ? TICK : null)}
    </button>
  );
}

/** One filter: a title, its options (the first one is "all") and the chosen value. */
export interface PtFilterGroup {
  key: string;
  title: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}

/** The approved Filters sheet for any list: a row per filter showing its choice; tap to pick one option (tick); Reset + Show N. */
export function PtFiltersSheet({ open, onClose, groups, onReset, resultCount, noun = "result" }: {
  open: boolean;
  onClose: () => void;
  groups: PtFilterGroup[];
  onReset: () => void;
  resultCount: number;
  /** Singular word for the Show button ("Show 12 people"); plural adds "s" unless it is "person". */
  noun?: string;
}) {
  const [key, setKey] = useState<string | null>(null);
  const close = () => { setKey(null); onClose(); };
  const g = groups.find((x) => x.key === key) ?? null;
  const plural = noun === "person" ? "people" : `${noun}s`;
  const show = <button type="button" className="pt-pbtn" onClick={close}>{resultCount === 0 ? "No results" : `Show ${resultCount} ${resultCount === 1 ? noun : plural}`}</button>;
  return (
    <PtSheet
      title={g ? g.title : "Filters"}
      open={open}
      onClose={close}
      onBack={g ? () => setKey(null) : undefined}
      foot={g ? show : <><button type="button" className="pt-gbtn h-12! flex-none px-5!" onClick={onReset}>Reset</button>{show}</>}
    >
      {g
        ? g.options.map((o) => <PtSheetRow key={o.value} title={o.label} selected={g.value === o.value} onClick={() => g.onChange(o.value)} />)
        : groups.map((x) => <PtSheetRow key={x.key} title={x.title} sub={x.options.find((o) => o.value === x.value)?.label ?? x.options[0]?.label} onClick={() => setKey(x.key)} />)}
    </PtSheet>
  );
}

/**
 * A picker field for phone pages (the Admin PaPicker): looks like a form field (or a pill), opens the Beeliv sheet of
 * choices. Use it instead of a native <select>, which opens the phone's own picker in the browser's colours.
 */
export function PtPicker({ label, value, options, onChange, placeholder, id, pill = false, disabled = false, className = "" }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void; placeholder?: string; id?: string; pill?: boolean; disabled?: boolean; className?: string }) {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value)?.label;
  const chev = <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="flex-none opacity-70"><path d="M6 9l6 6 6-6" /></svg>;
  return (
    <>
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-label={`${label}: ${current ?? placeholder ?? "not chosen"}`}
        onClick={() => setOpen(true)}
        className={`${pill ? "pt-pill inline-flex items-center gap-1.5" : "pt-fld flex w-full items-center justify-between gap-2 text-left"} disabled:opacity-50 ${className}`}
      >
        <span className={`min-w-0 truncate ${current ? "" : "text-(--pt-muted)"}`}>{current ?? placeholder ?? label}</span>
        {chev}
      </button>
      <PtSheet title={label} open={open} onClose={() => setOpen(false)}>
        {options.map((o) => <PtSheetRow key={o.value} title={o.label} selected={o.value === value} onClick={() => { onChange(o.value); setOpen(false); }} />)}
      </PtSheet>
    </>
  );
}
