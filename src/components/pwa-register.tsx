"use client";

import { useEffect } from "react";

/**
 * Registers the service worker so Guardian is installable as a phone app.
 * Only runs in production builds — a SW in `next dev` aggressively caches
 * and breaks hot-reload.
 */
export function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;

    const register = () =>
      navigator.serviceWorker.register("/sw.js").catch(() => {
        /* registration is best-effort; ignore failures */
      });

    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
  }, []);

  return null;
}
