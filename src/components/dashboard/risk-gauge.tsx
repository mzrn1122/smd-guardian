"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, TrendingUp, Database } from "lucide-react";

interface Prediction {
  medication: string | null;
  scheduled_time: string | null;
  miss_risk: number | null;
  contributing_factors: string[];
  model_accuracy: number | null;
  training_samples: number;
  error?: string;
}

function riskLabel(r: number): { t: string; c: string } {
  if (r < 0.3) return { t: "LOW", c: "text-emerald-500" };
  if (r < 0.55) return { t: "MODERATE", c: "text-amber-500" };
  if (r < 0.75) return { t: "HIGH", c: "text-orange-500" };
  return { t: "CRITICAL", c: "text-red-500" };
}

/**
 * Self-fetching predictive risk gauge for the next upcoming dose. Calls the
 * TensorFlow.js-backed /api/ml/predict route and animates the result.
 */
export function RiskGauge({ patientId }: { patientId: string }) {
  const [data, setData] = useState<Prediction | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [fill, setFill] = useState(0);

  useEffect(() => {
    let active = true;
    fetch(`/api/ml/predict?patient_id=${patientId}`)
      .then((r) => r.json())
      .then((j: Prediction) => {
        if (!active) return;
        if (j.error) setErr(j.error);
        else setData(j);
      })
      .catch(() => active && setErr("Prediction unavailable"))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [patientId]);

  useEffect(() => {
    if (data?.miss_risk != null) {
      const t = setTimeout(() => setFill(Math.round((data.miss_risk as number) * 100)), 120);
      return () => clearTimeout(t);
    }
  }, [data]);

  if (loading) {
    return (
      <div className="surface hud-frame rounded-2xl p-8 text-center text-sm text-muted-foreground">
        <span className="pulse-dot mr-2 inline-block" />
        Training risk model…
      </div>
    );
  }

  if (err || !data || data.miss_risk == null) {
    return (
      <div className="surface hud-frame rounded-2xl p-6 text-sm text-muted-foreground">
        {err ?? "No upcoming dose to predict yet."}
      </div>
    );
  }

  const riskPct = Math.round(data.miss_risk * 100);
  const lab = riskLabel(data.miss_risk);
  const high = data.miss_risk > 0.7;

  return (
    <div className="surface hud-frame scan-frame relative overflow-hidden rounded-2xl p-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="terminal text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
            Next dose
          </p>
          <p className="font-display text-xl font-bold">
            {data.medication ?? "—"}{" "}
            <span className="text-primary">{data.scheduled_time ?? ""}</span>
          </p>
        </div>
        <div className="text-right">
          <p className={`font-display text-4xl font-extrabold ${lab.c}`}>{riskPct}%</p>
          <p className={`terminal text-[11px] font-semibold tracking-[0.2em] ${lab.c}`}>
            {lab.t} RISK
          </p>
        </div>
      </div>

      <div className="mt-4 h-3 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-amber-400 to-red-500 transition-[width] duration-1000 ease-out"
          style={{ width: `${fill}%` }}
        />
      </div>

      {data.contributing_factors.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {data.contributing_factors.map((f, i) => (
            <span
              key={i}
              className="terminal rounded-full border border-border px-3 py-1 text-[11px] text-muted-foreground"
            >
              {f}
            </span>
          ))}
        </div>
      )}

      {high && (
        <div className="mt-4 flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/5 p-3 text-sm text-red-500">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          Proactive alert sent to caregiver
        </div>
      )}

      <p className="terminal mt-4 flex items-center gap-4 text-[10px] text-muted-foreground/70">
        <span className="flex items-center gap-1">
          <TrendingUp className="h-3 w-3" />
          model {data.model_accuracy != null ? `${Math.round(data.model_accuracy * 100)}%` : "—"} acc
        </span>
        <span className="flex items-center gap-1">
          <Database className="h-3 w-3" />
          {data.training_samples} samples
        </span>
      </p>
    </div>
  );
}
