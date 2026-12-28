"use client";

/**
 * The outlet's check-in code, full screen (prototype DK_CCheckinCode / PC_CheckinCode, lead 2026-12-13). Meant for a
 * laptop or tablet at the entrance, or the manager's phone. Staff scan it with the Talent app to clock in or out.
 * The code changes every minute: this screen fetches the new one as each expires, so a photo of it stops working.
 * The QR holds a Talent link ending in ?scan=123456, so the phone's own camera app also opens the right page.
 */
import Image from "next/image";
import Link from "next/link";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "@/components/applicant/icons";
import { useIsClient } from "@/components/applicant/motion";
import { useIsPhone } from "@/components/talent-phone/kit";
import { PcCheckinCode } from "../phone/PcCheckinCode";
import { useOutletState } from "@/lib/client/outlet";
import { getCheckinCode } from "@/lib/client/service";
import type { CheckinCode } from "@/lib/client/types";

const TALENT_SCAN_URL = "https://talent.beeliv.co/staff";

export function CheckinCodeScreen() {
  const outlet = useOutletState();
  const single = outlet.scope && outlet.scope !== "all" ? outlet.scope : null;
  const [picked, setPicked] = useState<string | null>(null);
  const outletId = single ?? picked ?? (outlet.outlets.length === 1 ? outlet.outlets[0].id : null);
  const name = outlet.outlets.find((o) => o.id === outletId)?.name ?? "";

  // Above the whole Client shell (sidebar, top bar, chat button): rendered at the top of the page.
  const isClient = useIsClient();
  const phone = useIsPhone();
  if (!isClient || phone === null) return null;
  // Phones: the approved artifact screen PC_CheckinCode, a normal page inside the shell (bottom bar stays).
  if (phone) return <PcCheckinCode outletId={outletId} outletName={name} outlets={outlet.outlets} onPick={setPicked} />;
  return createPortal(
    <div className="applicant-shell fixed inset-0 z-[1000] overflow-y-auto bg-[radial-gradient(circle_at_74%_50%,rgba(111,41,79,.13),rgba(111,41,79,0)_38%),radial-gradient(circle_at_12%_92%,rgba(201,164,74,.12),rgba(201,164,74,0)_30%),#f8f6f3] text-[#1f1a20]">
      <div className="absolute inset-x-10 top-7 z-10 flex items-center gap-3.5 max-[767px]:inset-x-4 max-[767px]:top-4">
        <Image src="/images/beeliv-logo-full-colour.png" alt="Beeliv Hospitality" width={197} height={207} priority className="h-[46px] w-auto" />
        <span className="h-[22px] w-px bg-[#e6dfdb]" aria-hidden="true" />
        <span className="text-[14px] font-bold text-[#625a64]">Staff check-in</span>
        <span className="flex-1" />
        <Link href="/client/attendance" aria-label="Exit full screen" className="inline-flex h-[42px] items-center gap-2 rounded-full border border-[#e6dfdb] bg-white px-4 text-[14px] font-extrabold text-[#1f1a20]! hover:bg-[#faf6f8] max-[767px]:w-[42px] max-[767px]:justify-center max-[767px]:px-0">
          <X className="size-4" aria-hidden="true" />
          <span className="max-[767px]:hidden">Exit full screen</span>
        </Link>
      </div>
      {outletId ? <Code outletId={outletId} outletName={name} /> : <PickOutlet outlets={outlet.outlets} onPick={setPicked} />}
    </div>,
    document.body,
  );
}

function PickOutlet({ outlets, onPick }: { outlets: { id: string; name: string }[]; onPick: (id: string) => void }) {
  return (
    <div className="relative mx-auto flex min-h-full max-w-[560px] flex-col justify-center gap-5 px-6 py-20">
      <p className="text-[13px] font-extrabold tracking-[.14em] text-[#6f294f] uppercase">Staff check-in</p>
      <h1 className="ap-serif m-0 text-[44px] leading-tight font-medium max-[767px]:text-[34px]">Which outlet is this screen at?</h1>
      <p className="text-[17px] text-[#625a64]">Each outlet has its own code, so staff can only clock in where they are working.</p>
      <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
        {outlets.map((o) => (
          <li key={o.id}>
            <button type="button" onClick={() => onPick(o.id)} className="flex h-14 w-full items-center justify-between rounded-2xl border border-[#ece6e3] bg-white px-5 text-left text-[17px] font-bold text-[#1f1a20] hover:bg-[#faf6f8]">
              {o.name}
              <span aria-hidden="true">›</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The outlet's current code and its QR (as SVG), refetched the moment it expires; `left` counts down the seconds. */
export function useCheckinCode(outletId: string | null) {
  const [code, setCode] = useState<CheckinCode | null>(null);
  const [svg, setSvg] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [tick, setTick] = useState(0);

  // Fetch the current code; fetch again the moment it expires (or in 20 s after an error).
  useEffect(() => {
    if (!outletId) return;
    let on = true;
    let t = 0;
    getCheckinCode(outletId)
      .then(async (c) => {
        if (!on) return;
        const s = await QRCode.toString(`${TALENT_SCAN_URL}?scan=${c.code}`, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#1f1a20", light: "#ffffff" } });
        if (!on) return;
        setCode(c);
        setSvg(s);
        setError(null);
        t = window.setTimeout(() => setTick((n) => n + 1), Math.max(1_000, Date.parse(c.expiresAt) - Date.now() + 300));
      })
      .catch((e) => {
        if (!on) return;
        setError(e instanceof Error ? e.message : "The code could not be loaded.");
        t = window.setTimeout(() => setTick((n) => n + 1), 20_000);
      });
    return () => {
      on = false;
      window.clearTimeout(t);
    };
  }, [outletId, tick]);

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(t);
  }, []);

  const left = code ? Math.max(0, Math.round((Date.parse(code.expiresAt) - now) / 1000)) : 60;
  return { code, svg, error, left };
}

function Code({ outletId, outletName }: { outletId: string; outletName: string }) {
  const { code, svg, error, left } = useCheckinCode(outletId);
  const place = outletName || code?.outletName || "Your outlet";
  const r = 33;
  const len = 2 * Math.PI * r;
  const steps: [string, string][] = [
    ["Open the Beeliv Talent app", "On your own phone"],
    ["Tap Scan to clock in", "On your Home or Attendance"],
    ["Point your camera at this code", "It records your time straight away"],
  ];
  return (
    <div className="mx-auto flex min-h-full items-center justify-center gap-[110px] px-20 pt-[clamp(76px,11vh,112px)] pb-[clamp(16px,4vh,64px)] max-[1100px]:gap-14 max-[1000px]:flex-col-reverse max-[1000px]:gap-9 max-[767px]:px-5 max-[767px]:pt-24">
      <div className="flex w-[470px] max-w-full flex-col gap-[clamp(10px,2.2vh,22px)]">
        <span className="inline-flex h-[34px] items-center gap-1.5 self-start rounded-full border border-[#ece6e3] bg-white px-3.5 text-[14px] font-extrabold text-[#6f294f]">
          <svg className="size-[15px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 21s-6-5.3-6-10a6 6 0 0 1 12 0c0 4.7-6 10-6 10z" />
            <circle cx="12" cy="11" r="2.2" />
          </svg>
          {place}
        </span>
        <h1 className="ap-serif m-0 text-[clamp(34px,6.4vh,54px)] leading-[1.06] font-medium max-[767px]:text-[36px]">
          Scan to clock in
          <br />
          or out
        </h1>
        <ol className="m-0 flex list-none flex-col gap-[clamp(8px,1.8vh,16px)] p-0">
          {steps.map(([t, d], i) => (
            <li key={t} className="flex items-start gap-3.5">
              <span className="flex size-[34px] shrink-0 items-center justify-center rounded-full bg-[#f4e9ef] text-[15px] font-extrabold text-[#6f294f]">{i + 1}</span>
              <span>
                <b className="block text-[17px]">{t}</b>
                <span className="text-[14.5px] text-[#625a64]">{d}</span>
              </span>
            </li>
          ))}
        </ol>
        <div className="flex items-center gap-4 self-start rounded-[20px] border border-[#ece6e3] bg-white px-4.5 py-[clamp(8px,1.4vh,14px)]">
          <span className="relative size-[clamp(56px,8vh,78px)] shrink-0">
            <svg viewBox="0 0 78 78" className="size-full" aria-hidden="true">
              <circle cx="39" cy="39" r={r} fill="none" stroke="#efe6e0" strokeWidth="7" />
              <circle cx="39" cy="39" r={r} fill="none" stroke="#6f294f" strokeWidth="7" strokeLinecap="round" strokeDasharray={len} strokeDashoffset={len * (1 - left / 60)} transform="rotate(-90 39 39)" />
            </svg>
            <b className="absolute inset-0 flex items-center justify-center text-[19px] tabular-nums">0:{String(left).padStart(2, "0")}</b>
          </span>
          <span>
            <b className="block text-[16px]">New code every minute</b>
            <span className="text-[14px] text-[#625a64]">A photo of it stops working.</span>
          </span>
        </div>
      </div>
      <div className="rounded-[44px] bg-[linear-gradient(150deg,#e9d7a6,#c79bb2_45%,#6f294f)] p-3.5 shadow-[0_40px_70px_-34px_rgba(74,24,52,.55)] max-[767px]:rounded-[32px] max-[767px]:p-2.5">
        <div className="flex flex-col items-center gap-[clamp(8px,1.5vh,16px)] rounded-[32px] bg-white p-[clamp(18px,3.4vh,34px)] max-[767px]:rounded-[24px] max-[767px]:p-5">
          {error ? (
            <div className="flex size-[min(420px,calc(100dvh-230px))] flex-col items-center justify-center gap-3 px-8 text-center max-[767px]:size-[250px]">
              <b className="text-[18px]">The code couldn&apos;t be loaded</b>
              <span className="text-[14px] text-[#625a64]">{error} Trying again shortly.</span>
            </div>
          ) : svg ? (
            <div role="img" aria-label={`Check-in QR code for ${place}`} className="size-[min(420px,calc(100dvh-230px))] max-[767px]:size-[250px] [&_svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} />
          ) : (
            <div className="ap-shimmer size-[min(420px,calc(100dvh-230px))] rounded-2xl max-[767px]:size-[250px]" role="status" aria-label="Loading the code" />
          )}
          <span className="text-[13px] font-extrabold tracking-[.14em] text-[#8a8494] uppercase">Beeliv · {place}</span>
        </div>
      </div>
    </div>
  );
}
