"use client";

import { useCallback, useEffect, useState } from "react";
import { invalidateLivePayroll, livePayroll, type PayrollPeriod } from "@/lib/client/payroll-live";

export type LivePayroll = {
  items: PayrollPeriod[] | null;
  failed: boolean;
  retry: () => void;
  /** Swap in a period the server just returned (after "I've paid"). */
  replace: (p: PayrollPeriod) => void;
};

/** The live pay periods (lib/client/payroll-live.ts). `enabled` false (sample mode) never fetches. */
export function useLivePayroll(enabled = true): LivePayroll {
  const [items, setItems] = useState<PayrollPeriod[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    livePayroll().then(
      (list) => {
        if (cancelled) return;
        setItems(list);
        setFailed(false);
      },
      () => {
        if (!cancelled) setFailed(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [enabled, attempt]);

  const retry = useCallback(() => {
    invalidateLivePayroll();
    setFailed(false);
    setItems(null);
    setAttempt((a) => a + 1);
  }, []);

  const replace = useCallback((p: PayrollPeriod) => {
    setItems((list) => (list ? list.map((x) => (x.id === p.id ? p : x)) : list));
  }, []);

  return { items, failed, retry, replace };
}
