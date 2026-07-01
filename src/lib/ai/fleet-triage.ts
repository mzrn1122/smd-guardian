import { GoogleGenerativeAI } from "@google/generative-ai";
import { z } from "zod";
import { createServiceClient } from "@/lib/supabase/service";
import {
  extractSignals,
  flagged,
  type DeviceSignals,
  type RawDevice,
  type RawError,
} from "./fleet-features";
import {
  retrieveKnowledge,
  type FaultCategory,
  type KnowledgeEntry,
} from "./fleet-knowledge";

/**
 * Fleet-triage pipeline orchestrator.
 *
 *   1. Collect    — de-identified telemetry (service role; no patient_id)
 *   2. Features   — deterministic signals + risk score (fleet-features.ts)
 *   3. Retrieve   — RAG-lite over the maintenance KB (fleet-knowledge.ts)
 *   4. Route      — a router LLM assigns each device to a specialist
 *   5. Diagnose   — each specialist LLM returns a validated, structured fix
 *
 * The LLM stages are skipped gracefully (heuristic fallback) when no API key
 * is configured or a call fails, so the page always renders something useful.
 * Nothing here can read patient medical data — input is hardware only.
 */

const MODEL = process.env.GEMINI_MODEL || "gemini-2.0-flash";

const PRIORITIES = ["low", "medium", "high", "critical"] as const;
type Priority = (typeof PRIORITIES)[number];

const SPECIALISTS = ["battery", "connectivity", "sensor_firmware", "general"] as const;

// ── LLM output schemas (Stage 4 & 5 validation) ──────────────────────
const routeSchema = z.object({
  routes: z.array(
    z.object({
      device_id: z.string(),
      specialist: z.enum(SPECIALISTS),
      priority: z.enum(PRIORITIES),
    }),
  ),
});

const diagnosisSchema = z.object({
  diagnoses: z.array(
    z.object({
      device_id: z.string(),
      diagnosis: z.string(),
      recommended_action: z.string(),
      confidence: z.number().min(0).max(1),
    }),
  ),
});

export interface TriageItem {
  device_id: string;
  riskScore: number;
  riskFactors: string[];
  category: FaultCategory;
  specialist: FaultCategory;
  priority: Priority;
  signals: DeviceSignals;
  knowledge: KnowledgeEntry[];
  diagnosis: string;
  recommended_action: string;
  confidence: number;
  source: "ai" | "heuristic";
}

export interface TriageResult {
  generated_at: string;
  model: string;
  llm_used: boolean;
  devices_assessed: number;
  flagged_count: number;
  stages: { id: string; label: string; detail: string }[];
  items: TriageItem[];
  note?: string;
}

// Strip ```json fences and parse, matching the existing report route.
function parseJson(raw: string): unknown {
  const cleaned = raw
    .trim()
    .replace(/^```json/i, "")
    .replace(/^```/, "")
    .replace(/```$/, "")
    .trim();
  return JSON.parse(cleaned);
}

function priorityFromScore(score: number): Priority {
  if (score >= 70) return "critical";
  if (score >= 45) return "high";
  if (score >= 20) return "medium";
  return "low";
}

export async function runFleetTriage(): Promise<TriageResult> {
  const sb = createServiceClient();

  // ── Stage 1: collect (de-identified — patient_id is never selected) ──
  const [devicesRes, errorsRes] = await Promise.all([
    sb
      .from("devices")
      .select(
        "device_id, status, maintenance, battery, rssi, firmware_version, uptime_seconds, last_heartbeat",
      ),
    sb
      .from("hardware_errors")
      .select("id, device_id, severity, code, message, resolved, occurred_at")
      .order("occurred_at", { ascending: false })
      .limit(500),
  ]);

  const devices = (devicesRes.data ?? []) as RawDevice[];
  const errors = (errorsRes.data ?? []) as RawError[];

  // Latest firmware = the highest version string present in the fleet.
  const latestFirmware =
    devices
      .map((d) => d.firmware_version)
      .filter(Boolean)
      .sort()
      .pop() ?? null;

  // ── Stage 2: deterministic features ──────────────────────────────
  const signals = extractSignals(devices, errors, latestFirmware);
  const attention = flagged(signals);

  const stages = [
    { id: "collect", label: "Collect", detail: `${devices.length} devices, ${errors.length} faults` },
    { id: "features", label: "Extract signals", detail: `${attention.length} need attention` },
    { id: "retrieve", label: "Retrieve (RAG)", detail: "maintenance knowledge base" },
    { id: "route", label: "Route", detail: "classify → specialist" },
    { id: "diagnose", label: "Diagnose", detail: "structured fix + confidence" },
  ];

  // ── Stage 3: retrieve KB per flagged device ──────────────────────
  const kbByDevice = new Map<string, KnowledgeEntry[]>();
  for (const s of attention) {
    kbByDevice.set(
      s.device_id,
      retrieveKnowledge({
        category: s.category,
        signalFlags: s.signalFlags,
        errorCode: s.latestErrorCode,
        errorMessage: s.latestErrorMessage,
      }),
    );
  }

  const base = {
    generated_at: new Date().toISOString(),
    model: MODEL,
    devices_assessed: devices.length,
    flagged_count: attention.length,
    stages,
  };

  if (attention.length === 0) {
    return { ...base, llm_used: false, items: [], note: "Fleet nominal — nothing to triage." };
  }

  const apiKey = process.env.GEMINI_API_KEY;

  // Heuristic fallback item (used when LLM is unavailable or a stage fails).
  const heuristicItem = (s: DeviceSignals): TriageItem => {
    const kb = kbByDevice.get(s.device_id) ?? [];
    return {
      device_id: s.device_id,
      riskScore: s.riskScore,
      riskFactors: s.riskFactors,
      category: s.category,
      specialist: s.category,
      priority: priorityFromScore(s.riskScore),
      signals: s,
      knowledge: kb,
      diagnosis: s.riskFactors.join("; ") || "No anomalies in the latest telemetry.",
      recommended_action: kb[0]?.fix ?? "Monitor; no action required yet.",
      confidence: 0.4,
      source: "heuristic",
    };
  };

  if (!apiKey) {
    return {
      ...base,
      llm_used: false,
      items: attention.map(heuristicItem),
      note: "GEMINI_API_KEY not set — showing deterministic triage without AI narrative.",
    };
  }

  const genAI = new GoogleGenerativeAI(apiKey);

  try {
    // ── Stage 4: router LLM — classify each device to a specialist ──
    const routerModel = genAI.getGenerativeModel({
      model: MODEL,
      systemInstruction:
        "You are the ROUTER in a fleet-maintenance pipeline for smart medicine dispensers. " +
        "Classify each device to the right specialist based on its signals, and set a priority. " +
        "Specialists: 'battery' (charge/cell issues), 'connectivity' (offline/Wi-Fi/MQTT/signal), " +
        "'sensor_firmware' (IR/load/face sensors, firmware/OTA), 'general' (anything else). " +
        "Return STRICT JSON only.",
    });

    const routeInput = attention.map((s) => ({
      device_id: s.device_id,
      online: s.online,
      battery: s.battery,
      batteryBand: s.batteryBand,
      rssi: s.rssi,
      openErrors: s.openErrors,
      latestError: s.latestErrorMessage ?? s.latestErrorCode,
      riskScore: s.riskScore,
      heuristicCategory: s.category,
    }));

    const routePrompt = `Devices to route:\n${JSON.stringify(routeInput, null, 2)}\n\nReturn JSON exactly: {"routes":[{"device_id":string,"specialist":"battery"|"connectivity"|"sensor_firmware"|"general","priority":"low"|"medium"|"high"|"critical"}]}`;

    const routeRaw = (await routerModel.generateContent(routePrompt)).response.text();
    const routes = routeSchema.parse(parseJson(routeRaw)).routes;
    const routeMap = new Map(routes.map((r) => [r.device_id, r]));

    // ── Stage 5: specialist LLMs — one call per non-empty group ─────
    const groups = new Map<FaultCategory, DeviceSignals[]>();
    for (const s of attention) {
      const spec = routeMap.get(s.device_id)?.specialist ?? s.category;
      const arr = groups.get(spec) ?? [];
      arr.push(s);
      groups.set(spec, arr);
    }

    const items: TriageItem[] = [];

    for (const [spec, group] of groups) {
      const specModel = genAI.getGenerativeModel({
        model: MODEL,
        systemInstruction:
          `You are the ${spec.toUpperCase()} specialist in a dispenser fleet-maintenance pipeline. ` +
          "Given each device's signals and retrieved knowledge-base notes, write a one-sentence " +
          "diagnosis and one concrete recommended action a field technician can execute. Be specific " +
          "and cite the signal that drove it. Set confidence 0–1. Return STRICT JSON only. " +
          "You only ever see hardware telemetry — never patient data.",
      });

      const groupInput = group.map((s) => ({
        device_id: s.device_id,
        signals: {
          online: s.online,
          minutesSinceHeartbeat: s.minutesSinceHeartbeat,
          battery: s.battery,
          rssi: s.rssi,
          openErrors: s.openErrors,
          errors7d: s.errors7d,
          riskFactors: s.riskFactors,
        },
        knowledge: (kbByDevice.get(s.device_id) ?? []).map((k) => ({ cause: k.cause, fix: k.fix })),
      }));

      const specPrompt = `Devices for the ${spec} specialist:\n${JSON.stringify(groupInput, null, 2)}\n\nReturn JSON exactly: {"diagnoses":[{"device_id":string,"diagnosis":string,"recommended_action":string,"confidence":number}]}`;

      try {
        const specRaw = (await specModel.generateContent(specPrompt)).response.text();
        const diags = diagnosisSchema.parse(parseJson(specRaw)).diagnoses;
        const diagMap = new Map(diags.map((d) => [d.device_id, d]));

        for (const s of group) {
          const route = routeMap.get(s.device_id);
          const diag = diagMap.get(s.device_id);
          if (diag) {
            items.push({
              device_id: s.device_id,
              riskScore: s.riskScore,
              riskFactors: s.riskFactors,
              category: s.category,
              specialist: spec,
              priority: route?.priority ?? priorityFromScore(s.riskScore),
              signals: s,
              knowledge: kbByDevice.get(s.device_id) ?? [],
              diagnosis: diag.diagnosis,
              recommended_action: diag.recommended_action,
              confidence: diag.confidence,
              source: "ai",
            });
          } else {
            items.push(heuristicItem(s));
          }
        }
      } catch {
        // Specialist call failed — fall back to heuristic for this group.
        for (const s of group) items.push(heuristicItem(s));
      }
    }

    items.sort((a, b) => b.riskScore - a.riskScore);
    return { ...base, llm_used: true, items };
  } catch (e) {
    // Router failed — degrade the whole run to deterministic triage.
    return {
      ...base,
      llm_used: false,
      items: attention.map(heuristicItem),
      note: `AI routing unavailable (${(e as Error).message}); showing deterministic triage.`,
    };
  }
}
