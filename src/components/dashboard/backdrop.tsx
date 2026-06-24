"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";

// Three.js is client-only — lazy load keeps the dashboard SSR clean and fast.
const DashboardScene = dynamic(
  () => import("@/components/three/dashboard-scene"),
  { ssr: false },
);

// The WebGL scene is a real CPU/GPU/battery cost on phones and makes scrolling
// feel janky. We only mount it on larger screens that can afford it; phones get
// the (cheap) gradient backdrop below, which keeps the UI fast and responsive.
function useDesktopScene() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const update = () => setOn(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return on;
}

/**
 * Fixed, full-viewport futuristic backdrop for the whole dashboard.
 * Sits behind every page (z-0) while content renders at z-10.
 * Theme-aware: the scene swaps palettes on light/dark; the gradient overlay
 * keeps glass cards readable in both modes.
 */
export function DashboardBackdrop() {
  const showScene = useDesktopScene();
  return (
    <div className="fixed inset-0 z-0 pointer-events-none" aria-hidden>
      <div className="absolute inset-0">{showScene && <DashboardScene />}</div>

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
