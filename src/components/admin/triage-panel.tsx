"use client";

import { useState } from "react";
import {
  Sparkles,
  Loader2,
  ArrowRight,
  ShieldCheck,
  Cpu,
  AlertCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

type Priority = "low" | "medium" | "high" | "critical";
type Category = "battery" | "connectivity" | "sensor_firmware" | "general";

interface TriageItem {
  device_id: string;
  riskScore: number;
  riskFactors: string[];
  specialist: Category;
  priority: Priority;
  knowledge: { cause: string; fix: string }[];
  diagnosis: string;
  recommended_action: string;
  confidence: number;
  source: "ai" | "heuristic";
}

interface TriageResult {
  generated_at: string;
  model: string;
  llm_used: boolean;
  devices_assessed: number;
  flagged_count: number;
  stages: { id: string; label: string; detail: string }[];
  items: TriageItem[];
  note?: string;
}

const priorityStyle: Record<Priority, string> = {
  critical: "border-red-600/40 bg-red-600/10 text-red-500",
  high: "border-red-500/30 bg-red-500/5 text-red-500",
  medium: "border-amber-500/30 bg-amber-500/5 text-amber-500",
  low: "border-muted-foreground/30 bg-muted/30 text-muted-foreground",
};

const specialistLabel: Record<Category, string> = {
  battery: "Battery",
  connectivity: "Connectivity",
  sensor_firmware: "Sensor / Firmware",
  general: "General",
};

function riskTone(score: number) {
  if (score >= 70) return "text-red-500";
  if (score >= 45) return "text-red-400";
  if (score >= 20) return "text-amber-500";
  return "text-emerald-500";
}

export function TriagePanel() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<TriageResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/triage", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Triage failed");
      setResult(data as TriageResult);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={run}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-sm font-medium text-amber-500 hover:bg-amber-500/15 transition-colors disabled:opacity-60"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
          {loading ? "Running pipeline…" : "Run triage"}
        </button>
        {result && (
          <span className="terminal text-[11px] text-muted-foreground">
            {result.llm_used ? `AI · ${result.model}` : "deterministic only"} ·{" "}
            {new Date(result.generated_at).toLocaleTimeString("en-MY", {
              timeZone: "Asia/Kuala_Lumpur",
            })}
          </span>
        )}
      </div>

      {error && (
        <div className="surface rounded-xl border border-red-500/30 px-5 py-4 text-sm text-red-500">
          {error}
        </div>
      )}

      {/* Pipeline stage strip */}
      {result && (
        <div className="surface rounded-xl p-4">
          <div className="flex flex-wrap items-center gap-2">
            {result.stages.map((s, i) => (
              <div key={s.id} className="flex items-center gap-2">
                <div className="rounded-lg border border-border bg-muted/20 px-3 py-2">
                  <p className="terminal text-[10px] uppercase tracking-wider text-amber-500">
                    {i + 1}. {s.label}
                  </p>
                  <p className="text-[11px] text-muted-foreground">{s.detail}</p>
                </div>
                {i < result.stages.length - 1 && (
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground/50" />
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {result?.note && (
        <p className="text-[12px] text-muted-foreground flex items-center gap-2">
          <AlertCircle className="h-3.5 w-3.5" /> {result.note}
        </p>
      )}

      {/* Triage cards */}
      {result && result.items.length > 0 && (
        <div className="space-y-3">
          {result.items.map((it) => (
            <div key={it.device_id} className="surface rounded-xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Cpu className="h-4 w-4 text-muted-foreground" />
                  <span className="terminal text-sm font-medium">{it.device_id}</span>
                  <span
                    className={cn(
                      "rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider",
                      priorityStyle[it.priority],
                    )}
                  >
                    {it.priority}
                  </span>
                  <span className="rounded-full border border-border px-2.5 py-0.5 text-[10px] text-muted-foreground">
                    {specialistLabel[it.specialist]}
                  </span>
                  {it.source === "heuristic" && (
                    <span className="text-[10px] text-muted-foreground/70">rule-based</span>
                  )}
                </div>
                <div className="text-right">
                  <span className={cn("font-display text-xl font-bold tabular-nums", riskTone(it.riskScore))}>
                    {it.riskScore}
                  </span>
                  <span className="text-[10px] text-muted-foreground"> /100 risk</span>
                </div>
              </div>

              {/* Signals that drove the score (deterministic, traceable) */}
              {it.riskFactors.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {it.riskFactors.map((f, i) => (
                    <span
                      key={i}
                      className="rounded-md bg-muted/40 px-2 py-0.5 text-[11px] text-muted-foreground"
                    >
                      {f}
                    </span>
                  ))}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-border/70 bg-background/40 p-3">
                  <p className="terminal text-[10px] uppercase tracking-wider text-muted-foreground mb-1">
                    Diagnosis
                  </p>
                  <p className="text-sm">{it.diagnosis}</p>
                </div>
                <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/[0.03] p-3">
                  <p className="terminal text-[10px] uppercase tracking-wider text-emerald-500/80 mb-1">
                    Recommended action
                  </p>
                  <p className="text-sm">{it.recommended_action}</p>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3 w-3 text-amber-500/70" />
                  hardware telemetry only — no patient data
                </span>
                <span className="tabular-nums">
                  confidence {Math.round(it.confidence * 100)}%
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {result && result.items.length === 0 && !result.note && (
        <div className="surface rounded-xl px-5 py-10 text-center text-sm text-muted-foreground">
          Fleet nominal — nothing to triage. 🎉
        </div>
      )}

      {!result && !loading && (
        <div className="surface rounded-xl px-5 py-10 text-center text-sm text-muted-foreground">
          Run the pipeline to classify at-risk dispensers and get a
          maintenance recommendation for each.
        </div>
      )}
    </div>
  );
}
