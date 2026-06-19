"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

/**
 * Periodically re-runs the parent server component's data fetch by calling
 * router.refresh(). Used to make server-rendered dashboards "live" — new
 * dose_events from the dispenser appear without a manual page reload.
 *
 * Pauses while the tab is hidden and refreshes immediately on return, so a
 * caregiver who switches back to the tab sees the latest state at once.
 */
export function LiveRefresh({ intervalMs = 15_000 }: { intervalMs?: number }) {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const start = () => {
      if (timer.current) return;
      timer.current = setInterval(() => router.refresh(), intervalMs);
    };
    const stop = () => {
      if (timer.current) {
        clearInterval(timer.current);
        timer.current = null;
      }
    };
    const onVisibility = () => {
      if (document.hidden) {
        stop();
      } else {
        router.refresh(); // catch up immediately
        start();
      }
    };

    if (!document.hidden) start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [router, intervalMs]);

  return null;
}
