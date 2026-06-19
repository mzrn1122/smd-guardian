"use client";

import dynamic from "next/dynamic";

// Three.js is client-only — lazy load keeps the dashboard SSR clean and fast.
const DashboardScene = dynamic(
  () => import("@/components/three/dashboard-scene"),
  { ssr: false },
);

/**
 * Fixed, full-viewport futuristic backdrop for the whole dashboard.
 * Sits behind every page (z-0) while content renders at z-10.
 * Theme-aware: the scene swaps palettes on light/dark; the gradient overlay
 * keeps glass cards readable in both modes.
 */
export function DashboardBackdrop() {
  return (
    <div className="fixed inset-0 z-0 pointer-events-none" aria-hidden>
      <div className="absolute inset-0">
        <DashboardScene />
      </div>

      {/* Readability vignette — stronger in dark, airy in light */}
      <div
        className="absolute inset-0
          bg-gradient-to-b
          from-background/40 via-background/15 to-background/70
          dark:from-background/55 dark:via-background/25 dark:to-background/85"
      />
      {/* Soft top sheen so the topbar blends in */}
      <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-background/60 to-transparent" />
    </div>
  );
}
