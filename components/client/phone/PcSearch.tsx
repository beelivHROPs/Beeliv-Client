"use client";

/**
 * Client Search on phones (design sheet PC_Search; same decisions as the approved Admin phone Search): back, one search
 * field, then results grouped under headings ("Staff 3") in cards, best match first, 5 per group with "See all N".
 * Before typing: Recent (the last 6 results opened from here, on this phone) and Quick actions. Same engine and data as
 * the desktop search (clientSearchProvider + shared/search/engine.ts), so live searches real records only.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { PtChip, PtIcon } from "@/components/talent-phone/kit";
import { MIN_QUERY, highlightParts, parseTypePrefix, searchEntries } from "@/components/shared/search/engine";
import type { SearchEntry, SearchGroupDef } from "@/components/shared/search/types";
import { PersonPhoto } from "../PersonPhoto";
import { useClientSearchProvider } from "../search/clientSearchProvider";

const NOOP = () => {};
const OPENED_KEY = "beeliv-phone-search-opened-client";
type Opened = Pick<SearchEntry, "id" | "group" | "title" | "subtitle" | "href" | "person" | "status">;
const readOpened = (): Opened[] => {
  try {
    const v = JSON.parse(window.localStorage.getItem(OPENED_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => x && typeof x.href === "string" && typeof x.title === "string").slice(0, 6) : [];
  } catch {
    return [];
  }
};
const writeOpened = (list: Opened[]) => {
  try {
    window.localStorage.setItem(OPENED_KEY, JSON.stringify(list.slice(0, 6)));
  } catch {
    // Storage unavailable: Recent simply is not kept.
  }
};

function Bold({ text, terms }: { text: string; terms: string }) {
  return <>{highlightParts(text, terms).map((p, i) => (p.hit ? <b key={i} className="font-extrabold">{p.t}</b> : <span key={i}>{p.t}</span>))}</>;
}

function Lead({ e, def }: { e: Opened; def?: SearchGroupDef }) {
  if (e.person) return <PersonPhoto pt name={e.title} placementId={e.id} staff={e.group !== "candidates"} size={40} />;
  const Icon = def?.icon;
  return <span className="pt-ic" style={{ background: "#f3e2eb", color: "#6f294f" }} aria-hidden="true">{Icon ? <Icon className="size-[19px]" /> : null}</span>;
}

/** Settings results point at desktop sections (#s-profile); phones open each section as its own page (?section=). */
const phoneHref = (href: string) => href.replace(/^\/client\/settings#(s-[a-z]+)$/, "/client/settings?section=$1");

function Row({ e, def, terms, onOpen }: { e: Opened; def?: SearchGroupDef; terms: string; onOpen: () => void }) {
  return (
    <Link href={phoneHref(e.href)} className="pt-row" onClick={onOpen}>
      <Lead e={e} def={def} />
      <span className="min-w-0 flex-1">
        <span className="pt-nm">{terms ? <Bold text={e.title} terms={terms} /> : e.title}</span>
        <span className="pt-sub">{[def?.singular, e.subtitle].filter(Boolean).join(" · ")}</span>
      </span>
      {e.status ? <PtChip tone="in">{e.status}</PtChip> : <span className="flex-none text-[#b3aab8]">{PtIcon.chev(16)}</span>}
    </Link>
  );
}

const Head = ({ children, action }: { children: ReactNode; action?: ReactNode }) => (
  <div className="-mb-1 flex min-h-8 items-center justify-between px-0.5"><h2 className="pt-h2">{children}</h2>{action}</div>
);

export function PcSearch() {
  const router = useRouter();
  const provider = useClientSearchProvider(NOOP);
  const [text, setText] = useState("");
  const [type, setType] = useState<string | null>(null);
  const [entries, setEntries] = useState<SearchEntry[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [attempt, setAttempt] = useState(0);
  const [opened, setOpened] = useState<Opened[]>([]);
  const [expanded, setExpanded] = useState<string[]>([]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setOpened(readOpened());
      const q = new URLSearchParams(window.location.search).get("q");
      if (q) setText(q);
    }, 0);
    return () => window.clearTimeout(t);
  }, []);
  useEffect(() => {
    let live = true;
    provider.load().then((list) => { if (live) { setEntries(list); setStatus("ready"); } }, () => { if (live) setStatus("failed"); });
    return () => { live = false; };
  }, [provider, attempt]);

  const parsed = useMemo(() => parseTypePrefix(text, provider.groups), [text, provider.groups]);
  const term = parsed.rest.trim();
  const searching = term.length >= MIN_QUERY;
  const groups = useMemo(() => (searching ? searchEntries(entries, provider.groups, term) : []), [entries, provider.groups, term, searching]);
  const pick = type ?? parsed.type;
  const shown = pick ? groups.filter((g) => g.key === pick) : groups;
  const total = groups.reduce((n, g) => n + g.entries.length, 0);
  const defOf = (key: string) => provider.groups.find((g) => g.key === key);
  const quick = provider.actions.filter((a) => a.quick && a.href).slice(0, 4);

  function remember(e: Opened) {
    const next = [{ id: e.id, group: e.group, title: e.title, subtitle: e.subtitle, href: e.href, person: e.person, status: e.status }, ...opened.filter((o) => o.href !== e.href)].slice(0, 6);
    setOpened(next);
    writeOpened(next);
  }

  return (
    <div className="pt">
      <div className="pt-top">
        <button type="button" className="pt-rb" aria-label="Back" onClick={() => (window.history.length > 1 ? router.back() : router.push("/client"))}>{PtIcon.back(18)}</button>
        <div className="pt-tt">Search</div>
        <span className="w-10 flex-none" />
      </div>
      <div className="pt-body" style={{ gap: 14 }}>
        <label className="pt-search">
          {PtIcon.search(18)}
          <span className="sr-only">{provider.label}</span>
          <input
            type="search"
            autoFocus
            value={text}
            maxLength={100}
            onChange={(e) => { setText(e.target.value); setExpanded([]); setType(null); }}
            onKeyDown={(e) => { const first = shown[0]?.entries[0]; if (e.key === "Enter" && first) { remember(first); router.push(phoneHref(first.href)); } }}
            placeholder="Search staff, candidates, requests"
            autoComplete="off"
            enterKeyHint="search"
          />
          {text ? (
            <button type="button" aria-label="Clear search" onClick={() => { setText(""); setType(null); }} className="flex size-8 flex-none items-center justify-center">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          ) : null}
        </label>

        {!searching ? (
          <>
            {opened.length ? (
              <section className="flex flex-col gap-2">
                <Head action={<button type="button" className="text-[13.5px] font-bold text-(--pt-violet)" onClick={() => { setOpened([]); writeOpened([]); }}>Clear</button>}>Recent</Head>
                <div className="pt-card overflow-hidden">{opened.map((e) => <Row key={e.href} e={e} def={defOf(e.group)} terms="" onOpen={() => remember(e)} />)}</div>
              </section>
            ) : null}
            {quick.length ? (
              <section className="flex flex-col gap-2">
                <Head>Quick actions</Head>
                <div className="pt-card overflow-hidden">
                  {quick.map((a) => (
                    <Link key={a.id} href={a.href!} className="pt-row">
                      <span className="pt-ic" style={{ background: "#f3e2eb", color: "#6f294f" }} aria-hidden="true"><a.icon className="size-[19px]" /></span>
                      <span className="min-w-0 flex-1"><span className="pt-nm">{a.title}</span><span className="pt-sub">{a.category}</span></span>
                      <span className="flex-none text-[#b3aab8]">{PtIcon.chev(16)}</span>
                    </Link>
                  ))}
                </div>
              </section>
            ) : null}
            <p className="m-0 px-1 text-[13px] leading-[1.45] text-(--pt-muted)">{text.trim() ? `Type at least ${MIN_QUERY} letters.` : provider.hint}</p>
          </>
        ) : status === "loading" ? (
          <div className="pt-card overflow-hidden" role="status" aria-label="Searching">
            {[0, 1, 2, 3].map((i) => <div key={i} className="pt-row"><span className="ap-shimmer size-10 flex-none rounded-xl" /><span className="flex-1"><span className="ap-shimmer block h-3.5 w-2/5 rounded" /><span className="ap-shimmer mt-2 block h-3 w-3/5 rounded" /></span></div>)}
          </div>
        ) : status === "failed" ? (
          <div className="pt-card px-4 py-5 text-center">
            <p className="m-0 text-[14px] text-(--pt-muted)">Search could not load. Check your connection and try again.</p>
            <button type="button" className="pt-gbtn mt-3" onClick={() => { setStatus("loading"); setAttempt((n) => n + 1); }}>Try again</button>
          </div>
        ) : groups.length === 0 ? (
          <p className="pt-card m-0 px-4 py-6 text-center text-[14px] text-(--pt-muted)">Nothing matches &quot;{term}&quot;. Try a name, a role or a request.</p>
        ) : (
          <>
            {groups.length > 1 ? (
              <div role="group" aria-label="Type" className="pt-pills">
                <button type="button" className="pt-pill" aria-pressed={!pick} onClick={() => setType(null)}>All {total}</button>
                {groups.map((g) => <button key={g.key} type="button" className="pt-pill" aria-pressed={pick === g.key} onClick={() => setType(g.key)}>{g.label} {g.entries.length}</button>)}
              </div>
            ) : null}
            {shown.map((g) => {
              const open = pick === g.key || expanded.includes(g.key);
              const rows = open ? g.entries : g.entries.slice(0, 5);
              return (
                <section key={g.key} className="flex flex-col gap-2">
                  <Head>{g.label} <span className="font-semibold text-(--pt-muted)">{g.entries.length}</span></Head>
                  <div className="pt-card overflow-hidden">
                    {rows.map((e) => <Row key={e.id} e={e} def={g.def} terms={term} onOpen={() => remember(e)} />)}
                    {!open && g.entries.length > 5 ? (
                      <button type="button" className="w-full border-t border-(--pt-line) py-3 text-[14px] font-bold text-(--pt-violet)" onClick={() => setExpanded((x) => [...x, g.key])}>
                        See all {g.entries.length}
                      </button>
                    ) : null}
                  </div>
                </section>
              );
            })}
            <p className="m-0 px-1 text-[13px] leading-[1.45] text-(--pt-muted)">Tap a result to open it. Tap a type above to see only those.</p>
          </>
        )}
      </div>
    </div>
  );
}
