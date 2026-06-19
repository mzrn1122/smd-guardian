"use client";

import { useState } from "react";
import { Sparkles, RefreshCw, Quote } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

/**
 * Rotating caregiver tips / motivational notes.
 *
 * Static content for now — the index defaults to one tip per day (stable
 * across reloads) and the refresh button cycles to the next one manually.
 */
const TIPS: string[] = [
  "Consistency beats intensity — a dose taken on time every day matters more than a perfect week.",
  "Set medication times to anchor around an existing habit, like meals or brushing teeth.",
  "A missed dose isn't a failure. Note what got in the way and adjust the schedule, not the blame.",
  "Keep a 3-day buffer of stock. Refill before you hit zero, not when you notice it's empty.",
  "Photograph the pill and packaging once — it makes 'is this the right one?' moments instant.",
  "Hydration helps most medications absorb. A full glass of water with each dose is a simple win.",
  "Review the full medication list with the doctor every visit — interactions change as doses do.",
  "Looking after yourself isn't optional. A rested caregiver makes fewer mistakes.",
  "If the device shows offline, check power and Wi-Fi first — it's the cause 9 times out of 10.",
  "Late is better than skipped for most maintenance meds, but confirm timing rules per drug.",
  "Celebrate the streaks. Adherence is a long game, and small wins keep everyone motivated.",
  "Store medication away from heat and humidity — not the bathroom cabinet, despite the name.",
];

export function CareTip() {
  const [index, setIndex] = useState(() => {
    // One stable tip per calendar day.
    const dayOfYear = Math.floor(
      (Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) /
        86_400_000,
    );
    return dayOfYear % TIPS.length;
  });

  const next = () => setIndex((i) => (i + 1) % TIPS.length);

  return (
    <Card className="hud-frame relative flex flex-col overflow-hidden bg-gradient-to-br from-primary/[0.08] via-card to-card">
      {/* Glow + oversized watermark quote */}
      <div className="pointer-events-none absolute -top-10 -right-10 h-40 w-40 rounded-full bg-primary/10 blur-3xl" />
      <Quote className="pointer-events-none absolute -bottom-4 -right-2 h-28 w-28 text-primary/[0.07] rotate-180" />

      <CardContent className="relative flex flex-1 flex-col p-5">
        {/* Header row */}
        <div className="flex items-center gap-2.5 mb-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 ring-1 ring-primary/25">
            <Sparkles className="h-4 w-4 text-primary glow-text" />
          </div>
          <div className="leading-tight">
            <p className="font-display text-sm font-semibold text-foreground">
              Daily Note
            </p>
            <p className="terminal text-[9px] uppercase tracking-[0.2em] text-primary/60">
              Caregiver Insight
            </p>
          </div>
          <button
            onClick={next}
            className="ml-auto group flex h-8 w-8 items-center justify-center rounded-lg border border-border text-muted-foreground transition-all hover:border-primary/40 hover:text-primary hover:bg-primary/5"
            aria-label="Next tip"
          >
            <RefreshCw className="h-3.5 w-3.5 transition-transform duration-300 group-hover:rotate-180" />
          </button>
        </div>

        {/* The tip */}
        <div className="flex flex-1 flex-col justify-center">
          <span
            aria-hidden
            className="font-display text-4xl leading-none text-primary/40 select-none"
          >
            &ldquo;
          </span>
          <p
            key={index}
            className="font-display text-lg leading-relaxed text-foreground/90 animate-fade-up -mt-3 pl-1"
          >
            {TIPS[index]}
          </p>
        </div>

        {/* Progress dots */}
        <div className="mt-5 flex items-center gap-2">
          <div className="flex gap-1">
            {TIPS.map((_, i) => (
              <span
                key={i}
                className={`h-1 rounded-full transition-all duration-300 ${
                  i === index
                    ? "w-5 bg-primary"
                    : "w-1 bg-muted-foreground/25"
                }`}
              />
            ))}
          </div>
          <span className="ml-auto terminal text-[10px] uppercase tracking-wider text-muted-foreground tabular-nums">
            {String(index + 1).padStart(2, "0")} / {TIPS.length}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
