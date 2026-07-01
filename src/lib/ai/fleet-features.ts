import type { FaultCategory } from "./fleet-knowledge";

/**
 * Stage 2 of the fleet-triage pipeline: deterministic feature extraction.
 *
 * ALL numeric reasoning happens here, in code — the LLM never computes a risk
 * score or invents a metric. It only narrates and prioritises the signals we
 * hand it. This is what keeps the pipeline trustworthy: every number on screen
 * is traceable to a rule below, not to a model's imagination.
 */

const STALE_MS = 120_000; // matches the caregiver dashboard liveness rule

export interface RawDevice {
  device_id: string;
  status: string | null;
  maintenance: boolean | null;
  battery: number | null;
  rssi: number | null;
  firmware_version: string | null;
  uptime_seconds: number | null;
  last_heartbeat: string | null;
}

export interface RawError {
  id: string;
  device_id: string;
  severity: "info" | "warning" | "error" | "critical" | null;
  code: string | null;
  message: string | null;
  resolved: boolean;
  occurred_at: string;
}

export type BatteryBand = "full" | "ok" | "low" | "critical" | "unknown";

export interface DeviceSignals {
  device_id: string;
  online: boolean;
  minutesSinceHeartbeat: number | null;
  battery: number | null;
  batteryBand: BatteryBand;
  rssi: number | null;
  weakSignal: boolean;
  maintenance: boolean;
  firmware_version: string | null;
  openErrors: number;
  errors7d: number;
  criticalErrors: number;
  latestErrorCode: string | null;
  latestErrorMessage: string | null;
  /** Machine-readable flags used for KB retrieval. */
  signalFlags: string[];
  /** 0–100, computed by the rules below. */
  riskScore: number;
  /** Human-readable reasons that produced the score. */
  riskFactors: string[];
  /** Heuristic pre-classification (router fallback + grounding). */
  category: FaultCategory;
}

function batteryBand(b: number | null): BatteryBand {
  if (b == null) return "unknown";
  if (b < 20) return "critical";
  if (b < 40) return "low";
  if (b < 80) return "ok";
  return "full";
}

/** Stage 2: turn raw rows into per-device signals + a deterministic risk score. */
export function extractSignals(
  devices: RawDevice[],
  errors: RawError[],
  latestFirmware?: string | null,
): DeviceSignals[] {
  const now = Date.now();
  const weekAgo = now - 7 * 86_400_000;

  // Index errors by device once.
  const byDevice = new Map<string, RawError[]>();
  for (const e of errors) {
    const arr = byDevice.get(e.device_id) ?? [];
    arr.push(e);
    byDevice.set(e.device_id, arr);
  }

  return devices.map((d) => {
    const errs = (byDevice.get(d.device_id) ?? []).sort(
      (a, b) => +new Date(b.occurred_at) - +new Date(a.occurred_at),
    );
    const open = errs.filter((e) => !e.resolved);
    const recent = errs.filter((e) => +new Date(e.occurred_at) >= weekAgo);
    const critical = open.filter((e) => e.severity === "critical" || e.severity === "error");

    const last = d.last_heartbeat ? new Date(d.last_heartbeat).getTime() : null;
    const minsSince = last == null ? null : Math.round((now - last) / 60_000);
    const online = last != null && now - last <= STALE_MS;
    const band = batteryBand(d.battery);
    const weakSignal = d.rssi != null && d.rssi < -85;
    const maintenance = !!d.maintenance;
    const firmwareLag =
      !!latestFirmware &&
      !!d.firmware_version &&
      d.firmware_version !== latestFirmware;

    // ── Deterministic risk score ────────────────────────────────────
    let score = 0;
    const factors: string[] = [];
    const flags: string[] = [];

    if (!online) {
      score += maintenance ? 5 : 35;
      factors.push(
        maintenance
          ? "Offline but flagged for maintenance"
          : `Offline — no heartbeat for ${minsSince ?? "?"} min`,
      );
      if (!maintenance) flags.push("offline");
    }
    if (band === "critical") {
      score += 30;
      factors.push(`Critical battery (${d.battery}%)`);
      flags.push("criticalBattery");
    } else if (band === "low") {
      score += 15;
      factors.push(`Low battery (${d.battery}%)`);
      flags.push("lowBattery");
    }
    if (critical.length > 0) {
      score += Math.min(25, critical.length * 15);
      factors.push(`${critical.length} open critical/error fault(s)`);
    }
    if (recent.length > 0) {
      score += Math.min(20, recent.length * 5);
      factors.push(`${recent.length} fault(s) in last 7 days`);
    }
    if (weakSignal) {
      score += 10;
      factors.push(`Weak signal (${d.rssi} dBm)`);
      flags.push("weakSignal");
    }
    if (firmwareLag) {
      score += 8;
      factors.push(`Firmware behind latest (${d.firmware_version} < ${latestFirmware})`);
      flags.push("firmwareLag");
    }
    score = Math.max(0, Math.min(100, score));

    // ── Heuristic category (first-pass; router can override) ─────────
    let category: FaultCategory = "general";
    const text = `${open[0]?.code ?? ""} ${open[0]?.message ?? ""}`.toLowerCase();
    if (/ir|load|face|sensor|verify|firmware|ota|boot|watchdog/.test(text) || firmwareLag) {
      category = "sensor_firmware";
    } else if (band === "critical" || band === "low") {
      category = "battery";
    } else if (!online || weakSignal) {
      category = "connectivity";
    } else if (critical.length > 0) {
      category = "sensor_firmware";
    }

    return {
      device_id: d.device_id,
      online,
      minutesSinceHeartbeat: minsSince,
      battery: d.battery,
      batteryBand: band,
      rssi: d.rssi,
      weakSignal,
      maintenance,
      firmware_version: d.firmware_version,
      openErrors: open.length,
      errors7d: recent.length,
      criticalErrors: critical.length,
      latestErrorCode: open[0]?.code ?? null,
      latestErrorMessage: open[0]?.message ?? null,
      signalFlags: flags,
      riskScore: score,
      riskFactors: factors,
      category,
    };
  });
}

/** Devices worth the LLM's attention: any risk, or any open error. */
export function flagged(signals: DeviceSignals[], threshold = 10): DeviceSignals[] {
  return signals
    .filter((s) => s.riskScore >= threshold || s.openErrors > 0)
    .sort((a, b) => b.riskScore - a.riskScore);
}
