"use client";

import { useEffect, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";

/**
 * Periodically re-runs the parent server component's data fetch by calling
 * router.refresh(), so new dose_events from the dispenser appear without a
 * manual reload.
 *
 * The refresh runs inside a React transition: while the new server data is
 * fetching, React keeps the CURRENT UI on screen and swaps atomically when it
 * arrives — so there's no blank flash / "page refreshed" jump that you'd get
 * from a bare router.refresh(). A small "Syncing" indicator shows the live
 * update is happening on purpose.
 *
 * Pauses while the tab is hidden and catches up immediately on return.
 */
export function LiveRefresh({ intervalMs = 15_000 }: { intervalMs?: number }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const refresh = () => startTransition(() => router.refresh());
    const start = () => {
      if (timer.current) return;
      timer.current = setInterval(refresh, intervalMs);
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
        refresh(); // catch up immediately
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

  return (
    <>
      {/* Thin top progress line during a live sync — fixed, so no layout shift. */}
      <div
        aria-hidden
        className={`fixed inset-x-0 top-0 z-[200] h-0.5 bg-primary transition-opacity duration-300 ${
          isPending ? "opacity-80 animate-pulse" : "opacity-0"
        }`}
      />

      {/* Compact live-status chip, bottom-right. */}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[200]">
        <div className="terminal flex items-center gap-1.5 rounded-full border border-border/60 bg-card/80 px-2.5 py-1 text-[10px] uppercase tracking-wider text-muted-foreground shadow-sm backdrop-blur-sm">
          {isPending ? (
            <RefreshCw className="h-3 w-3 animate-spin text-primary" />
          ) : (
            <span className="pulse-dot !h-1.5 !w-1.5" />
          )}
          {isPending ? "Syncing" : "Live"}
        </div>
      </div>
    </>
  );
}
