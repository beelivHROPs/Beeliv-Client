"use client";

/** One report row, opened in a side panel (bottom sheet on phones): its values, and one button to the page it comes from. */
import Link from "next/link";
import { useEffect, type ReactNode } from "react";
import { X } from "@/components/applicant/icons";

export function RecordSheet({ title, heading, fields, href, hrefLabel, onClose }: { title: string; heading: ReactNode; fields: { key: string; label: string; value: ReactNode }[]; href?: string; hrefLabel: string; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={`${title} details`}>
      <button type="button" aria-label="Close details" onClick={onClose} className="absolute inset-0 bg-black/40" />
      <div className="absolute inset-y-0 right-0 flex w-[min(400px,100vw)] flex-col bg-(--ap-surface) text-(--ap-ink) shadow-2xl max-[767px]:inset-x-0 max-[767px]:top-auto max-[767px]:max-h-[85dvh] max-[767px]:w-full max-[767px]:rounded-t-[22px] max-[767px]:pb-[env(safe-area-inset-bottom,0px)]">
        <div className="flex items-center justify-between border-b border-(--ap-line) px-5 py-3">
          <h2 className="m-0 text-[17px] font-extrabold">{title} details</h2>
          <button type="button" autoFocus onClick={onClose} className="inline-flex size-11 items-center justify-center rounded-xl hover:bg-(--ap-line-2)" aria-label="Close details">
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          <div className="rounded-2xl bg-(--ap-tint-soft) p-4 text-[18px] font-extrabold">{heading}</div>
          <dl className="m-0 mt-3">
            {fields.map((f) => (
              <div key={f.key} className="flex items-baseline justify-between gap-4 border-t border-(--ap-line-2) py-3 first:border-t-0">
                <dt className="text-[13px] font-semibold text-(--ap-muted)">{f.label}</dt>
                <dd className="m-0 text-right text-[15px] font-semibold text-(--ap-ink)">{f.value}</dd>
              </div>
            ))}
          </dl>
          {href ? (
            <Link href={href} onClick={onClose} className="ap-btn ap-btn-p mt-4 w-full justify-center">
              {hrefLabel}
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}
