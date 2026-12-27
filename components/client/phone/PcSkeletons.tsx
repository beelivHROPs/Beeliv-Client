/**
 * Client phone loading shimmers (Stage 3). Each one is drawn on the frame of its finished Client phone page (same
 * top bar, tiles, cards and row shapes), so nothing jumps when the data arrives. <PhoneOr> shows the phone one below
 * 768px and keeps the desktop shimmer untouched above it (CSS only, so it works on the server too).
 * Same approach as the Talent phone skeletons.
 */
import Link from "next/link";
import type { ReactNode } from "react";
import { PtBell } from "@/components/talent-phone/kit";

const BACK = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>;
const SEARCH = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>;

export function PhoneOr({ phone, children }: { phone: ReactNode; children: ReactNode }) {
  return (
    <>
      <div className="min-[768px]:hidden">{phone}</div>
      <div className="max-[767px]:hidden">{children}</div>
    </>
  );
}

function Sk({ className = "" }: { className?: string }) {
  return <span aria-hidden="true" className={`ap-shimmer block ${className}`} />;
}

function Frame({ label, top, children, gap = 14 }: { label: string; top: ReactNode; children: ReactNode; gap?: number }) {
  return (
    <div className="pt" role="status" aria-busy="true" aria-label={`Loading ${label}`}>
      {top}
      <div className="pt-body" style={{ gap }}>{children}</div>
    </div>
  );
}

/** Tab-page top bar: serif title left, search + bell right (My Workforce, Attendance, Recruitment, More). */
function TitleTop({ title }: { title: string }) {
  return (
    <div className="pt-top">
      <h1 className="pt-h1 min-w-0 flex-1 truncate text-[26px]!">{title}</h1>
      <Link href="/client/search" className="pt-rb" aria-label="Search">{SEARCH}</Link>
      <PtBell />
    </div>
  );
}

/** Inner-page top bar: back, centred title, bell. */
function BackTop({ title, href }: { title: string; href: string }) {
  return (
    <div className="pt-top">
      <Link href={href} className="pt-rb" aria-label="Back">{BACK}</Link>
      <div className="pt-tt">{title}</div>
      <PtBell />
    </div>
  );
}

const Tiles = ({ n = 3 }: { n?: number }) => (
  <div className="flex gap-2">
    {Array.from({ length: n }, (_, i) => <Sk key={i} className="h-[70px] min-w-0 flex-1 rounded-2xl" />)}
  </div>
);
const Pills = () => (
  <div className="flex gap-2">
    {["w-24", "w-14", "w-16", "w-16"].map((w, i) => <Sk key={i} className={`h-9 ${w} flex-none rounded-full`} />)}
  </div>
);
const Head = ({ w = "w-32" }: { w?: string }) => <Sk className={`h-5 ${w} rounded-md`} />;

/** One white card of rows: 40px photo/tile, name + grey line, badge right. */
function RowsCard({ n, badge = true, round = true }: { n: number; badge?: boolean; round?: boolean }) {
  return (
    <div className="pt-card overflow-hidden">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className={`flex min-h-[68px] items-center gap-3 px-3.5 py-2 ${i === 0 ? "" : "border-t border-(--pt-line)"}`}>
          <Sk className={`size-10 flex-none ${round ? "rounded-full" : "rounded-xl"}`} />
          <span className="min-w-0 flex-1">
            <Sk className="h-4 w-3/5 rounded-md" />
            <Sk className="mt-2 h-3.5 w-2/5 rounded-md" />
          </span>
          {badge ? <Sk className="h-6 w-16 flex-none rounded-full" /> : null}
        </div>
      ))}
    </div>
  );
}

/* -------------------------------------------------------------------------- */

export function PcHomeSk() {
  return (
    <Frame
      label="Home"
      top={
        <div className="pt-top gap-3">
          <Sk className="size-12 flex-none rounded-full" />
          <span className="min-w-0 flex-1">
            <Sk className="h-3.5 w-24 rounded-md" />
            <Sk className="mt-2 h-6 w-40 rounded-lg" />
          </span>
          <Link href="/client/search" className="pt-rb" aria-label="Search">{SEARCH}</Link>
          <PtBell />
        </div>
      }
    >
      <h1 className="sr-only">Home</h1>
      <Sk className="h-4 w-36 rounded-md" />
      <Sk className="h-[176px] w-full rounded-[24px]" />
      <Tiles n={4} />
      <Head />
      <RowsCard n={3} badge={false} round={false} />
    </Frame>
  );
}

/** Tab list pages: title, line under it, count tiles, search, filter pills, one card of rows. */
export function PcTabListSk({ title, tiles = 3 }: { title: string; tiles?: number }) {
  return (
    <Frame label={title} top={<TitleTop title={title} />}>
      <Sk className="-mt-2 h-3.5 w-48 rounded-md" />
      <Tiles n={tiles} />
      <Sk className="h-12 w-full rounded-full" />
      <Pills />
      <RowsCard n={5} />
    </Frame>
  );
}

/** Inner list pages opened from More (Schedules, Payroll, Requests, Compliance, Feedback, Support, Notifications). */
export function PcListSk({ title, href = "/client/more", tiles = 0, rows = 5 }: { title: string; href?: string; tiles?: number; rows?: number }) {
  return (
    <Frame label={title} top={<BackTop title={title} href={href} />}>
      {tiles ? <Tiles n={tiles} /> : null}
      <Pills />
      <RowsCard n={rows} />
    </Frame>
  );
}

/** Person or record detail: back bar, header card, then rows. */
export function PcDetailSk({ title, href }: { title: string; href: string }) {
  return (
    <Frame label={title} top={<BackTop title={title} href={href} />}>
      <div className="pt-card flex items-center gap-3 p-4">
        <Sk className="size-14 flex-none rounded-full" />
        <span className="min-w-0 flex-1">
          <Sk className="h-5 w-3/5 rounded-md" />
          <Sk className="mt-2 h-3.5 w-2/5 rounded-md" />
        </span>
        <Sk className="h-6 w-16 flex-none rounded-full" />
      </div>
      <Tiles n={3} />
      <Head w="w-28" />
      <RowsCard n={4} badge={false} round={false} />
    </Frame>
  );
}

/** Analytics: range control, chart card, tiles. */
export function PcAnalyticsSk() {
  return (
    <Frame label="Analytics" top={<BackTop title="Analytics" href="/client/more" />}>
      <Sk className="h-11 w-full rounded-[22px]" />
      <Sk className="h-[250px] w-full rounded-[24px]" />
      <Tiles n={2} />
      <RowsCard n={2} badge={false} round={false} />
    </Frame>
  );
}

/** More: wine account card, then grouped rows. */
export function PcMoreSk() {
  return (
    <Frame label="More" top={<TitleTop title="More" />} gap={18}>
      <Sk className="h-[84px] w-full rounded-[22px]" />
      <Head w="w-28" />
      <RowsCard n={4} badge={false} round={false} />
      <Head w="w-36" />
      <RowsCard n={2} badge={false} round={false} />
    </Frame>
  );
}

/** Settings and Search: back bar, then rows. */
export function PcPlainSk({ title, href = "/client/more", search = false }: { title: string; href?: string; search?: boolean }) {
  return (
    <Frame label={title} top={<BackTop title={title} href={href} />}>
      {search ? <Sk className="h-12 w-full rounded-full" /> : <Sk className="h-[84px] w-full rounded-[22px]" />}
      <RowsCard n={4} badge={false} round={false} />
      <RowsCard n={2} badge={false} round={false} />
    </Frame>
  );
}
