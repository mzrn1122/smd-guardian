/**
 * Shared adherence-risk service.
 *
 * Both the /api/ml/predict route (for the dashboard Risk Gauge) and the
 * /api/notifications route (for the predict→prevent alert) call this, so the
 * per-patient model is trained once and cached in one place rather than twice.
 */
import { readFileSync } from "fs";
import { join } from "path";
import * as tf from "@tensorflow/tfjs";
import { createServiceClient } from "@/lib/supabase/service";
import {
  extractFeatures,
  predictFeatures,
  type DoseEvent,
} from "@/lib/ml/feature-engineering";
import { trainModel, predictMissRisk } from "@/lib/ml/adherence-model";

const KL = "Asia/Kuala_Lumpur";
const RETRAIN_MS = 24 * 60 * 60 * 1000;
const RETRAIN_NEW_EVENTS = 20;

interface SeedSample {
  features: number[];
  label: 0 | 1;
}

interface CacheEntry {
  model: tf.LayersModel;
  trainedAt: number;
  eventCount: number;
  accuracy: number;
  samples: number;
}

export interface RiskResult {
  medication: string | null;
  scheduled_time: string | null;
  hour: number | null;
  day: number | null;
  miss_risk: number | null;
  contributing_factors: string[];
  model_accuracy: number | null;
  training_samples: number;
}

const cache = new Map<string, CacheEntry>();
// In-flight training promises, keyed by patient. The dashboard gauge and the
// notifications route can both ask for a prediction at once; without this they
// would each kick off a training run and race on TF.js's global variable
// registry. Sharing one promise means a patient trains at most once at a time.
const training = new Map<string, Promise<CacheEntry>>();

let seedCache: SeedSample[] | null = null;
function loadSeed(): SeedSample[] {
  if (!seedCache) {
    const p = join(process.cwd(), "src", "data", "adherence-training.json");
    seedCache = JSON.parse(readFileSync(p, "utf-8")) as SeedSample[];
  }
  return seedCache;
}

function parseTime(raw: string): { h: number; m: number } | null {
  const m = raw.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!m) return null;
  let h = parseInt(m[1], 10);
  const meridiem = m[3]?.toUpperCase();
  if (meridiem === "PM" && h < 12) h += 12;
  if (meridiem === "AM" && h === 12) h = 0;
  return { h, m: parseInt(m[2], 10) };
}

interface NextDose {
  med: string;
  time: string;
  hour: number;
  day: number;
}

/** Next upcoming scheduled dose across all active medications (MYT). */
function findNextDose(meds: { name: string; times: string[] | null }[]): NextDose | null {
  const now = new Date();
  const nowHM = new Intl.DateTimeFormat("en-GB", {
    timeZone: KL,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(now);
  const [nowH, nowM] = nowHM.split(":").map(Number);
  const nowMin = nowH * 60 + nowM;
  const todayDow = new Date(now.toLocaleString("en-US", { timeZone: KL })).getDay();

  const slots: { med: string; time: string; h: number; m: number }[] = [];
  for (const med of meds) {
    for (const t of med.times ?? []) {
      const p = parseTime(t);
      if (p) slots.push({ med: med.name, time: t, h: p.h, m: p.m });
    }
  }
  if (!slots.length) return null;
  slots.sort((a, b) => a.h * 60 + a.m - (b.h * 60 + b.m));

  const upcoming = slots.find((s) => s.h * 60 + s.m >= nowMin);
  if (upcoming) {
    return { med: upcoming.med, time: upcoming.time, hour: upcoming.h, day: todayDow };
  }
  const first = slots[0];
  return { med: first.med, time: first.time, hour: first.h, day: (todayDow + 1) % 7 };
}

function deriveFactors(featureVec: number[], nextHour: number): string[] {
  const [, , isWeekend, stTaken, stMissed, avgPunc, adh7] = featureVec;
  const factors: string[] = [];
  if (isWeekend && nextHour >= 17) factors.push("Weekend evening (historically weak)");
  else if (nextHour >= 17) factors.push("Evening dose (weaker than mornings)");
  if (stMissed * 10 >= 2) factors.push(`${Math.round(stMissed * 10)} consecutive misses`);
  if (adh7 < 0.6) factors.push(`Low 7-day adherence (${Math.round(adh7 * 100)}%)`);
  if (avgPunc * 60 > 20) factors.push(`Often late (~${Math.round(avgPunc * 60)} min)`);
  if (stTaken * 10 >= 3 && factors.length === 0)
    factors.push(`Strong streak (${Math.round(stTaken * 10)} taken in a row)`);
  if (factors.length === 0) factors.push("Stable recent pattern");
  return factors;
}

/** Train (or reuse a cached model) and predict the miss-risk of the next dose. */
export async function predictNextDoseRisk(patientId: string): Promise<RiskResult> {
  const sb = createServiceClient();
  const [{ data: evRows }, { data: medRows }] = await Promise.all([
    sb
      .from("dose_events")
      .select("event, occurred_at, scheduled_for")
      .eq("patient_id", patientId)
      .order("scheduled_for", { ascending: true })
      .limit(400),
    sb
      .from("medications")
      .select("name, times")
      .eq("patient_id", patientId)
      .eq("active", true),
  ]);

  const events = (evRows as DoseEvent[]) ?? [];
  const meds = (medRows as { name: string; times: string[] | null }[]) ?? [];

  const nextDose = findNextDose(meds);
  if (!nextDose) {
    return {
      medication: null,
      scheduled_time: null,
      hour: null,
      day: null,
      miss_risk: null,
      contributing_factors: ["No active medication schedule"],
      model_accuracy: null,
      training_samples: 0,
    };
  }

  const seed = loadSeed();
  let entry = cache.get(patientId);
  const stale =
    !entry ||
    Date.now() - entry.trainedAt > RETRAIN_MS ||
    events.length - entry.eventCount >= RETRAIN_NEW_EVENTS;

  if (stale) {
    // Reuse an in-flight training run for this patient if one is already going.
    let inFlight = training.get(patientId);
    if (!inFlight) {
      const prev = entry;
      inFlight = (async () => {
        const real = extractFeatures(events);
        const features = [...seed.map((s) => s.features), ...real.features];
        const labels = [...seed.map((s) => s.label), ...real.labels];
        const { model, accuracy } = await trainModel(features, labels);
        prev?.model.dispose();
        const fresh: CacheEntry = {
          model,
          trainedAt: Date.now(),
          eventCount: events.length,
          accuracy,
          samples: features.length,
        };
        cache.set(patientId, fresh);
        return fresh;
      })().finally(() => training.delete(patientId));
      training.set(patientId, inFlight);
    }
    entry = await inFlight;
  }

  const featureVec = predictFeatures(events, nextDose.hour, nextDose.day);
  const missRisk = predictMissRisk(entry!.model, featureVec);

  return {
    medication: nextDose.med,
    scheduled_time: nextDose.time,
    hour: nextDose.hour,
    day: nextDose.day,
    miss_risk: Math.round(missRisk * 100) / 100,
    contributing_factors: deriveFactors(featureVec, nextDose.hour),
    model_accuracy: Math.round(entry!.accuracy * 100) / 100,
    training_samples: entry!.samples,
  };
}
