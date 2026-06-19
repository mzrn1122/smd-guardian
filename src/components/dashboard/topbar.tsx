"use client";

import { useEffect, useState } from "react";
import { Bell, Activity } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";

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
    <header className="relative h-16 border-b border-primary/15 bg-background/60 backdrop-blur-md sticky top-0 z-30">
      {/* Glowing scan underline */}
      <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-primary/60 to-transparent" />
      <div className="h-full px-6 flex items-center justify-between gap-4">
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

          <Button variant="ghost" size="icon" aria-label="Notifications">
            <Bell className="h-4 w-4" />
          </Button>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}