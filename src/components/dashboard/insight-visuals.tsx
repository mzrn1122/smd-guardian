"use client";

import { useEffect, useRef, useState } from "react";

function useEased(target: number, dur = 1100) {
  const [v, setV] = useState(0);
  const prev = useRef(0);
  useEffect(() => {
    const from = prev.current;
    const start = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setV(from + (target - from) * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
      else prev.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, dur]);
  return v;
}

/** Circular adherence gauge — animated arc + count-up centre. */
export function AdherenceRing({
  value,
  size = 184,
  stroke = 13,
}: {
  value: number;
  size?: number;
  stroke?: number;
}) {
  const animated = useEased(value);
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (Math.max(0, Math.min(100, animated)) / 100) * circ;

  const tone =
    value >= 85
      ? "hsl(var(--guardian-cyan))"
      : value >= 60
        ? "hsl(38 92% 55%)"
        : "hsl(var(--destructive))";

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id="adh-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={tone} />
            <stop offset="100%" stopColor="hsl(var(--guardian-glow))" />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="hsl(var(--border))"
          strokeWidth={stroke}
          opacity={0.4}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="url(#adh-grad)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          style={{ filter: `drop-shadow(0 0 6px ${tone})` }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-4xl font-extrabold text-foreground glow-text">
          {Math.round(animated)}
          <span className="text-xl text-muted-foreground">%</span>
        </span>
        <span className="terminal mt-1 text-[10px] uppercase tracking-[0.28em] text-muted-foreground">
          Adherence
        </span>
      </div>
    </div>
  );
}

/** Horizontal sensor-confidence meter with grow-in animation. */
export function MeterBar({
  label,
  value,
  count,
}: {
  label: string;
  value: number;
  count: string;
}) {
  const w = useEased(value);
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between">
        <span className="terminal text-[11px] uppercase tracking-wider text-muted-foreground">
          {label}
        </span>
        <span className="terminal text-xs font-bold text-primary">
          {Math.round(w)}%{" "}
          <span className="text-[10px] font-normal text-muted-foreground/60">
            {count}
          </span>
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full border border-border/60 bg-muted/40">
        <div
          className="h-full rounded-full bg-gradient-to-r from-primary to-[hsl(var(--guardian-glow))]"
          style={{
            width: `${Math.max(0, Math.min(100, w))}%`,
            boxShadow: "0 0 10px hsl(var(--guardian-cyan) / 0.6)",
          }}
        />
      </div>
    </div>
  );
}
