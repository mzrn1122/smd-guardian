"use client";

import { useEffect } from "react";

/**
 * Registers the service worker so Guardian is installable as a phone app —
 * but ONLY in production. In development it does the opposite: it actively
 * unregisters any leftover service worker and clears its caches, so a SW from
 * a previous `npm start` can't keep serving stale pages during `next dev`.
 */
export function PwaRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    // ── Development: tear any existing SW + caches down ──
    if (process.env.NODE_ENV !== "production") {
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => regs.forEach((r) => r.unregister()))
        .catch(() => {});
      if (typeof caches !== "undefined") {
        caches.keys().then((keys) => keys.forEach((k) => caches.delete(k))).catch(() => {});
      }
      return;
    }

    // ── Production: register the offline shell ──
    const register = () =>
      navigator.serviceWorker.register("/sw.js").catch(() => {
        /* registration is best-effort; ignore failures */
      });

    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
  }, []);

  return null;
}
