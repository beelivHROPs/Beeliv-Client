"use client";

import { useState, type KeyboardEvent, type MouseEvent } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useClientStaffPhotos } from "@/lib/client/staff-photos";
import { ClientAvatar } from "./ClientAvatar";
import { PtAvatar } from "@/components/talent-phone/kit";

/**
 * A staff member's or candidate's avatar circle that opens their photo when
 * clicked. Only the picture shows; when there is no photo the same space says
 * "No profile photo". It is a span, not a button, so it can sit inside the row
 * links and clickable table rows around it: the click is kept from triggering
 * them.
 */
export function PersonPhoto({
  name,
  photoUrl: given,
  placementId,
  staff = true,
  size = 38,
  className = "",
  pt = false,
}: {
  name: string;
  photoUrl?: string | null;
  /** The user's own placement id for this staff member (live only): their verified Passport photograph is looked up by it. */
  placementId?: string | null;
  /** false for candidates: looked up only by their candidate id (placementId), never by name. */
  staff?: boolean;
  size?: number;
  className?: string;
  /** Phone (PC_*) pages: the approved artifact avatar (person silhouette) when there is no photo, never initials. */
  pt?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  // Live only (lib/client/staff-photos.ts). Without a placement id the name is matched only when it is unique on the user's staff list.
  // Candidates (staff=false) are found only by their own candidate id, never by name.
  const photoFor = useClientStaffPhotos((staff || !!placementId) && !given);
  const found = given || photoFor({ placementId, name: staff ? name : undefined });
  const photoUrl = found && found !== failed ? found : null;
  const stop = (e: MouseEvent | KeyboardEvent) => {
    e.stopPropagation();
    e.preventDefault();
  };

  return (
    <>
      <span
        role="button"
        tabIndex={0}
        aria-label={`View photo of ${name}`}
        onClick={(e) => {
          stop(e);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            stop(e);
            setOpen(true);
          }
        }}
        className={`relative inline-flex shrink-0 cursor-zoom-in rounded-full max-[767px]:before:absolute max-[767px]:before:-inset-1 max-[767px]:before:content-[''] transition-transform hover:scale-[1.06] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ap-violet) ${className}`}
      >
        {pt ? <PtAvatar size={size} src={photoUrl} /> : <ClientAvatar name={name} photoUrl={photoUrl} size={size} />}
      </span>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="w-auto max-w-[min(calc(420px*var(--ps-zoom,1)),calc(100vw-2rem))] gap-0 overflow-hidden p-0 max-[767px]:inset-0 max-[767px]:top-0 max-[767px]:left-0 max-[767px]:flex max-[767px]:h-dvh max-[767px]:max-h-none max-[767px]:w-screen max-[767px]:max-w-none max-[767px]:translate-x-0 max-[767px]:translate-y-0 max-[767px]:items-center max-[767px]:justify-center max-[767px]:rounded-none max-[767px]:border-0 max-[767px]:bg-black max-[767px]:[&_[data-slot=dialog-close]]:top-[max(12px,env(safe-area-inset-top))] max-[767px]:[&_[data-slot=dialog-close]]:size-11 max-[767px]:[&_[data-slot=dialog-close]]:rounded-full max-[767px]:[&_[data-slot=dialog-close]]:bg-white/15 max-[767px]:[&_[data-slot=dialog-close]]:text-white">
          <DialogTitle className="sr-only">Photo of {name}</DialogTitle>
          <DialogDescription className="sr-only">{photoUrl ? "Profile photo" : "No profile photo"}</DialogDescription>
          {photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- short-lived signed storage links; the image optimiser would cache them past expiry
            <img src={photoUrl} alt={`Photo of ${name}`} width={840} height={840} referrerPolicy="no-referrer" onError={() => setFailed(photoUrl)} className="block aspect-square w-full object-cover max-[767px]:aspect-auto max-[767px]:h-auto max-[767px]:max-h-dvh max-[767px]:object-contain" />
          ) : (
            <div className="ps-nophoto flex aspect-square w-[min(calc(380px*var(--ps-zoom,1)),calc(100vw-2rem))] items-center justify-center bg-[#F8F1F5] p-6 text-center max-[767px]:bg-transparent">
              <p className="text-[calc(18px*var(--ps-zoom,1))] font-semibold text-[#686672] max-[767px]:text-white/80">No profile photo</p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
