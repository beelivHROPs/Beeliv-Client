"use client";

import { useCallback, useEffect, useState } from "react";
import { invalidateLivePayroll, livePayroll, reportLivePayrollPaid, type PayrollPeriod } from "@/lib/client/payroll-live";
import { mockPayroll, reportMockPayrollPaid } from "@/lib/client/payroll-mock";
import { useClientLive } from "../ClientLiveBoot";

export type LivePayroll = {
  items: PayrollPeriod[] | null;
  failed: boolean;
  retry: () => void;
  /** Swap in a period the server just returned (after "I've paid"). */
  replace: (p: PayrollPeriod) => void;
  /** "I've paid" against the same source the list came from. Resolves with the updated period. */
  report: (p: { id: string; revision: number }) => Promise<PayrollPeriod>;
};

/**
 * The pay periods: live reads lib/client/payroll-live.ts (real data only); sample mode reads the in-memory sample periods
 * in lib/client/payroll-mock.ts, in the same shape, so every payroll screen is the same component in both modes.
 * `enabled` false never loads.
 */
export function useLivePayroll(enabled = true): LivePayroll {
  const live = useClientLive();
  const [items, setItems] = useState<PayrollPeriod[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    (live ? livePayroll() : mockPayroll()).then(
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
  }, [enabled, attempt, live]);

  const retry = useCallback(() => {
    invalidateLivePayroll();
    setFailed(false);
    setItems(null);
    setAttempt((a) => a + 1);
  }, []);

  const replace = useCallback((p: PayrollPeriod) => {
    setItems((list) => (list ? list.map((x) => (x.id === p.id ? p : x)) : list));
  }, []);

  const report = useCallback((p: { id: string; revision: number }) => (live ? reportLivePayrollPaid(p) : reportMockPayrollPaid(p)), [live]);

  return { items, failed, retry, replace, report };
}
