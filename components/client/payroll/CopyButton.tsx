"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "@/components/ui/toast";

/**
 * Small "Copy" pill for the payroll invoice (account number, amount, narration). Copies `value` with
 * navigator.clipboard, shows the usual "… copied" success toast and reads "Copied ✓" for a moment.
 * Hidden when the invoice is printed (`no-print`).
 */
export function CopyButton({ value, what, label }: { value: string; what: string; label?: string }) {
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      toast.add({ title: `${what} copied`, description: value, type: "success" });
      setDone(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setDone(false), 1800);
    } catch {
      toast.add({ title: "Couldn't copy", description: "Select the text and copy it instead.", type: "error" });
    }
  };
  return (
    <button
      type="button"
      onClick={copy}
      aria-label={label ?? `Copy ${what.toLowerCase()} ${value}`}
      className={`no-print ap-btn ap-btn-s ap-btn-sm h-8 min-w-[76px] shrink-0 px-3 text-[13px] ${done ? "text-(--ap-ok)!" : ""}`}
    >
      {done ? "Copied ✓" : "Copy"}
    </button>
  );
}
