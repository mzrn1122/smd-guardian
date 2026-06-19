"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Animated count-up. Eases from its previous value to `value` whenever
 * `value` changes — used for the HUD stat readouts.
 */
export function StatCounter({
  value,
  className,
  pad = 0,
}: {
  value: number;
  className?: string;
  /** Zero-pad the rendered number to this width (e.g. pad=2 → "04"). */
  pad?: number;
}) {
  const [n, setN] = useState(0);
  const prev = useRef(0);

  useEffect(() => {
    const from = prev.current;
    const to = value;
    const dur = 850;
    const start = performance.now();
    let raf = 0;

    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setN(Math.round(from + (to - from) * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
      else prev.current = to;
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return (
    <span className={className}>
      {pad > 0 ? String(n).padStart(pad, "0") : n}
    </span>
  );
}
