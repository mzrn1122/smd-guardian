"use client";

import { useEffect, useState } from "react";
import { Activity } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { NotificationBell } from "@/components/dashboard/notification-bell";

export function Topbar() {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const time = now?.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });

  return (
    <header
      className="relative border-b border-primary/15 bg-background/60 backdrop-blur-md sticky top-0 z-30"
      // Drop below the phone's status bar / notch so the bell + theme toggle
      // aren't hidden under the battery/clock in the installed PWA.
      style={{ paddingTop: "env(safe-area-inset-top)" }}
    >
      {/* Glowing scan underline */}
      <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-primary/60 to-transparent" />
      <div className="h-16 px-4 sm:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <Activity className="h-5 w-5 text-primary glow-text" strokeWidth={2.2} />
          <h1 className="font-display text-xl font-semibold tracking-tight text-primary glow-text">
            Guardian
          </h1>
          <span className="hidden md:inline terminal text-[10px] uppercase tracking-[0.22em] text-muted-foreground/60 border-l border-border pl-2.5 ml-1">
            Secure Link
          </span>
        </div>

        <div className="flex items-center gap-3">
          {/* Live clock — small, unobtrusive */}
          {now && (
            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-md border border-border bg-muted/30">
              <span className="pulse-dot" />
              <span className="terminal text-xs tabular-nums text-foreground/80">
                {time}
              </span>
            </div>
          )}

          <NotificationBell />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}