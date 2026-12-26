"use client";

import Link from "next/link";
import { PtBell, PtIcon } from "@/components/talent-phone/kit";
import { useCheckinCode } from "../attendance/CheckinCodeScreen";

/**
 * Phone check-in code, translated from the approved artifact screen PC_CheckinCode: back + "Check-in code" with the
 * outlet under it; one card with the QR and the "New code every minute" countdown ring; one line of help. When the
 * client has several outlets and none is selected, it first asks which outlet the phone is at.
 */
export function PcCheckinCode({ outletId, outletName, outlets, onPick }: { outletId: string | null; outletName: string; outlets: { id: string; name: string }[]; onPick: (id: string) => void }) {
  const { code, svg, error, left } = useCheckinCode(outletId);
  const place = outletName || code?.outletName || "";
  const r = 23;
  const len = 2 * Math.PI * r;
  return (
    <div className="pt">
      <div className="pt-top">
        <Link href="/client/attendance" className="pt-rb" aria-label="Back">{PtIcon.back(18)}</Link>
        <div className="min-w-0 flex-1 text-center">
          <b className="block truncate text-[17px]">Check-in code</b>
          {place ? <span className="block truncate text-[13px] text-(--pt-muted)">{place}</span> : null}
        </div>
        <PtBell />
      </div>

      <div className="pt-body flex flex-col items-center justify-center text-center" style={{ gap: 28, minHeight: "calc(100dvh - 210px)" }}>
        {!outletId ? (
          <div className="flex w-full flex-col gap-2 text-left">
            <h2 className="pt-h2">Which outlet is this phone at?</h2>
            <div className="pt-card overflow-hidden">
              {outlets.map((o) => (
                <button key={o.id} type="button" className="pt-row w-full" onClick={() => onPick(o.id)}>
                  <span className="pt-nm min-w-0 flex-1">{o.name}</span>
                  {PtIcon.chev(18)}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            <div className="pt-card box-border flex w-full flex-col items-center gap-6 px-[22px] pt-7 pb-6">
              {error ? (
                <div className="flex size-[240px] flex-col items-center justify-center gap-2 px-2">
                  <b className="text-[16px]">The code couldn&apos;t be loaded</b>
                  <span className="text-[13.5px] text-(--pt-muted)">Trying again shortly.</span>
                </div>
              ) : svg ? (
                <div role="img" aria-label={`Check-in QR code for ${place || "this outlet"}`} className="size-[240px] [&_svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} />
              ) : (
                <div className="ap-shimmer size-[240px] rounded-2xl" role="status" aria-label="Loading the code" />
              )}
              <div className="flex items-center gap-3 text-left">
                <span className="relative size-[54px] shrink-0">
                  <svg viewBox="0 0 54 54" className="size-full" aria-hidden="true">
                    <circle cx="27" cy="27" r={r} fill="none" stroke="#efe6e0" strokeWidth="5" />
                    <circle cx="27" cy="27" r={r} fill="none" stroke="var(--pt-violet)" strokeWidth="5" strokeLinecap="round" strokeDasharray={len} strokeDashoffset={len * (1 - left / 60)} transform="rotate(-90 27 27)" />
                  </svg>
                  <b className="absolute inset-0 flex items-center justify-center text-[14px] tabular-nums">0:{String(left).padStart(2, "0")}</b>
                </span>
                <span>
                  <b className="block text-[15px]">New code every minute</b>
                  <span className="block text-[13px] text-(--pt-muted)">A photo of it stops working</span>
                </span>
              </div>
            </div>
            <span className="max-w-[300px] px-2 text-[15px] leading-[1.6] text-(--pt-ink-2)">Keep this open at the entrance. Staff scan it with the Beeliv Talent app to clock in and out.</span>
          </>
        )}
      </div>
    </div>
  );
}
