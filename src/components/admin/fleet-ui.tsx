import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/* ── Liveness ──────────────────────────────────────────────────────────
   A device row may carry status="online" yet have a stale heartbeat. Treat
   anything quiet for >120s as effectively offline, matching the caregiver
   dashboard's rule. */
const STALE_MS = 120_000;

export function isStale(lastHeartbeat: string | null): boolean {
  if (!lastHeartbeat) return true;
  return Date.now() - new Date(lastHeartbeat).getTime() > STALE_MS;
}

/* ── KPI card ──────────────────────────────────────────────────────── */
type Tone = "neutral" | "good" | "warning" | "critical";

const toneText: Record<Tone, string> = {
  neutral: "text-foreground",
  good: "text-emerald-500",
  warning: "text-amber-500",
  critical: "text-red-500",
};

export function StatCard({
  label,
  value,
  hint,
  tone = "neutral",
  icon,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  tone?: Tone;
  icon?: ReactNode;
}) {
  return (
    <div className="surface rounded-xl px-5 py-4">
      <div className="flex items-center justify-between">
        <span className="terminal text-[10px] uppercase tracking-[0.24em] text-muted-foreground">
          {label}
        </span>
        {icon && <span className="text-muted-foreground/70">{icon}</span>}
      </div>
      <div className={cn("mt-2 font-display text-2xl font-bold tabular-nums", toneText[tone])}>
        {value}
      </div>
      {hint && <div className="mt-0.5 text-[11px] text-muted-foreground">{hint}</div>}
    </div>
  );
}

/* ── Status pill ───────────────────────────────────────────────────── */
export function StatusPill({ live }: { live: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium",
        live
          ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-500"
          : "border-muted-foreground/30 bg-muted/30 text-muted-foreground",
      )}
    >
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          live ? "bg-emerald-500 animate-pulse" : "bg-muted-foreground",
        )}
      />
      {live ? "Online" : "Offline"}
    </span>
  );
}

/* ── Severity badge (hardware errors) ──────────────────────────────── */
const sevStyle: Record<string, string> = {
  info: "border-sky-500/30 bg-sky-500/5 text-sky-500",
  warning: "border-amber-500/30 bg-amber-500/5 text-amber-500",
  error: "border-red-500/30 bg-red-500/5 text-red-500",
  critical: "border-red-600/40 bg-red-600/10 text-red-600",
};

export function SeverityBadge({ severity }: { severity: string | null }) {
  const key = severity ?? "info";
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider",
        sevStyle[key] ?? sevStyle.info,
      )}
    >
      {key}
    </span>
  );
}

/* ── Formatters ────────────────────────────────────────────────────── */
export function formatUptime(seconds: number | null): string {
  if (seconds == null) return "—";
  const d = Math.floor(seconds / 86_400);
  const h = Math.floor((seconds % 86_400) / 3_600);
  const m = Math.floor((seconds % 3_600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export function formatWhen(iso: string | null): string {
  if (!iso) return "never";
  return new Date(iso).toLocaleString("en-MY", {
    timeZone: "Asia/Kuala_Lumpur",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

export function batteryTone(battery: number | null): Tone {
  if (battery == null) return "neutral";
  if (battery < 20) return "critical";
  if (battery < 40) return "warning";
  return "good";
}
