"use client";

import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";

export function LiveClock() {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  if (!now) {
    return <Card className="h-44 animate-pulse" />;
  }

  const time = now.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
  const date = now.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  return (
    <Card className="scan-frame">
      <CardContent className="pt-6">
        <div className="flex items-center gap-2 mb-3">
          <span className="pulse-dot" />
          <span className="terminal text-[10px] uppercase tracking-[0.22em] text-primary">
            Live Monitoring
          </span>
        </div>
        <p className="terminal text-4xl font-bold tabular-nums tracking-tight">
          {time}
        </p>
        <p className="text-sm text-muted-foreground mt-1">{date}</p>

        <div className="mt-5 pt-4 border-t border-border flex justify-between items-center">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
              Patient Status
            </p>
            <p className="text-sm text-primary flex items-center gap-1.5 mt-0.5">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
              Stable
            </p>
          </div>
          <div className="text-right">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
              Next Dose
            </p>
            <p className="text-sm terminal font-medium mt-0.5">12:30 PM</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
