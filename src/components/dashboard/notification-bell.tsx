"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bell,
  BellRing,
  Check,
  XCircle,
  Package,
  WifiOff,
  CheckCheck,
  Brain,
} from "lucide-react";
import type { GuardianNotification } from "@/app/api/notifications/route";

const READ_KEY = "guardian-read-notifications";
const PUSHED_KEY = "guardian-pushed-notifications";
const POLL_MS = 30_000;

function loadSet(key: string): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    return new Set(JSON.parse(localStorage.getItem(key) || "[]"));
  } catch {
    return new Set();
  }
}
function saveSet(key: string, set: Set<string>) {
  if (typeof window !== "undefined") {
    localStorage.setItem(key, JSON.stringify([...set]));
  }
}

const ICON = {
  missed: XCircle,
  low_stock: Package,
  offline: WifiOff,
  risk: Brain,
} as const;

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.round(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

/**
 * Topbar notification center. Polls the live-alerts endpoint, shows an unread
 * badge + dropdown, and (once the user grants permission) raises a real phone
 * notification for each new alert via the PWA service worker — no push server
 * required for this simulation.
 */
export function NotificationBell() {
  const [items, setItems] = useState<GuardianNotification[]>([]);
  const [open, setOpen] = useState(false);
  const [readIds, setReadIds] = useState<Set<string>>(() => loadSet(READ_KEY));
  const [perm, setPerm] = useState<NotificationPermission>("default");
  const ref = useRef<HTMLDivElement>(null);
  const pushed = useRef<Set<string>>(loadSet(PUSHED_KEY));

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setPerm(Notification.permission);
    }
  }, []);

  const raisePush = useCallback(async (list: GuardianNotification[]) => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission !== "granted") return;
    const fresh = list.filter((n) => !pushed.current.has(n.id));
    if (fresh.length === 0) return;
    for (const n of fresh) {
      try {
        const reg = await navigator.serviceWorker?.getRegistration();
        if (reg) {
          await reg.showNotification(`Guardian · ${n.title}`, {
            body: n.body,
            icon: "/icon.svg",
            tag: n.id,
            data: { url: "/dashboard" },
          });
        } else {
          new Notification(`Guardian · ${n.title}`, { body: n.body, icon: "/icon.svg" });
        }
      } catch {
        /* notifications are best-effort */
      }
      pushed.current.add(n.id);
    }
    saveSet(PUSHED_KEY, pushed.current);
  }, []);

  const fetchNotes = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as { notifications: GuardianNotification[] };
      setItems(json.notifications ?? []);
      raisePush(json.notifications ?? []);
    } catch {
      /* offline — keep last known */
    }
  }, [raisePush]);

  useEffect(() => {
    fetchNotes();
    const id = setInterval(fetchNotes, POLL_MS);
    return () => clearInterval(id);
  }, [fetchNotes]);

  // Close on outside click.
  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const unread = items.filter((n) => !readIds.has(n.id));

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (next) {
      // Opening clears the badge…
      const merged = new Set(readIds);
      items.forEach((n) => merged.add(n.id));
      setReadIds(merged);
      saveSet(READ_KEY, merged);
      // …and is a good moment to ask for phone-alert permission.
      if (
        typeof window !== "undefined" &&
        "Notification" in window &&
        Notification.permission === "default"
      ) {
        const p = await Notification.requestPermission();
        setPerm(p);
        if (p === "granted") raisePush(items);
      }
    }
  }

  return (
    <div ref={ref} className="relative">
      <button
        onClick={toggle}
        aria-label="Notifications"
        className="relative flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
      >
        {unread.length > 0 ? <BellRing className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
        {unread.length > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[9px] font-bold text-white">
            {unread.length > 9 ? "9+" : unread.length}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-border bg-card shadow-xl animate-fade-up">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <span className="font-display text-sm font-semibold">Notifications</span>
            {items.length > 0 && (
              <span className="terminal text-[10px] uppercase tracking-wider text-muted-foreground">
                {items.length} active
              </span>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto">
            {items.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
                <CheckCheck className="h-7 w-7 text-primary" />
                <p className="text-sm font-medium">You&apos;re all caught up</p>
                <p className="text-xs text-muted-foreground">
                  No missed doses, low stock or device alerts.
                </p>
              </div>
            ) : (
              items.map((n) => {
                const Icon = ICON[n.type];
                const crit = n.severity === "critical";
                return (
                  <div
                    key={n.id}
                    className="flex gap-3 border-b border-border/60 px-4 py-3 last:border-0"
                  >
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        crit
                          ? "bg-destructive/10 text-destructive"
                          : "bg-amber-500/10 text-amber-500"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{n.title}</p>
                      <p className="text-xs leading-relaxed text-muted-foreground">{n.body}</p>
                      <p className="terminal mt-1 text-[10px] text-muted-foreground/60">
                        {timeAgo(n.at)}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {typeof window !== "undefined" &&
            "Notification" in window &&
            perm !== "granted" && (
              <button
                onClick={async () => {
                  const p = await Notification.requestPermission();
                  setPerm(p);
                  if (p === "granted") raisePush(items);
                }}
                className="flex w-full items-center justify-center gap-2 border-t border-border px-4 py-2.5 text-xs font-medium text-primary transition-colors hover:bg-primary/5"
              >
                <Check className="h-3.5 w-3.5" />
                Enable phone alerts
              </button>
            )}
        </div>
      )}
    </div>
  );
}
