/**
 * Animated ECG / heartbeat trace.
 *
 * Pure SVG + CSS (.ekg-path keyframe in globals.css) — no JS, no deps.
 * Drop it into a panel as a living "this patient is being monitored"
 * signal. Decorative only.
 */
export function VitalsLine({ className = "" }: { className?: string }) {
  // A repeating ECG waveform: flat baseline, small P wave, sharp QRS
  // spike, T wave — tiled across the viewBox.
  const beat = "h14 l4 -5 l3 9 l4 -22 l4 26 l3 -8 l5 0";
  const path = `M0 30 ${beat} ${beat} ${beat} ${beat}`;

  return (
    <svg
      viewBox="0 0 240 60"
      preserveAspectRatio="none"
      className={className}
      aria-hidden
    >
      {/* faint baseline */}
      <line
        x1="0"
        y1="30"
        x2="240"
        y2="30"
        stroke="hsl(var(--guardian-cyan) / 0.12)"
        strokeWidth="1"
      />
      <path
        d={path}
        fill="none"
        stroke="hsl(var(--guardian-cyan))"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
        className="ekg-path"
      />
    </svg>
  );
}
