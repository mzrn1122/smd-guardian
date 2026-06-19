import type { ReactNode } from "react";

/**
 * Quiet, consistent section divider used to give each dashboard a clear
 * top-to-bottom reading order. Numbered headings mark the primary scan path;
 * un-numbered ones mark supporting context (lower priority by design).
 *
 * Intentionally low-contrast — it organizes the eye without competing with
 * the live data it labels.
 */
export function SectionHeading({
  index,
  title,
  hint,
  action,
}: {
  index?: string;
  title: string;
  hint?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-center gap-3">
      {index && (
        <span className="terminal flex h-6 min-w-6 items-center justify-center rounded border border-primary/30 px-1.5 text-[11px] font-bold text-primary">
          {index}
        </span>
      )}
      <div className="flex items-baseline gap-2">
        <h2 className="font-display text-sm font-semibold uppercase tracking-[0.18em] text-foreground">
          {title}
        </h2>
        {hint && (
          <span className="terminal text-[10px] uppercase tracking-wider text-muted-foreground/70">
            {hint}
          </span>
        )}
      </div>
      <span className="h-px flex-1 bg-gradient-to-r from-border to-transparent" />
      {action}
    </div>
  );
}
