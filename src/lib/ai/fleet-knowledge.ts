/**
 * Fleet maintenance knowledge base (RAG-lite).
 *
 * Stage 3 of the fleet-triage pipeline. Each flagged device's derived signals
 * + any error codes are matched against these entries, and the relevant
 * cause/fix snippets are handed to the specialist LLM as grounding context.
 * This keeps the model's recommendations anchored to known dispenser
 * behaviour instead of free-association.
 *
 * Everything here is hardware knowledge — no patient data is involved.
 */

export type FaultCategory = "battery" | "connectivity" | "sensor_firmware" | "general";

export interface KnowledgeEntry {
  id: string;
  category: FaultCategory;
  /** Exact hardware_errors.code values this entry explains. */
  codes?: string[];
  /** Lowercase substrings to look for in an error code or message. */
  keywords?: string[];
  /** Derived signal flag this entry addresses (see DeviceSignals). */
  signal?: "offline" | "weakSignal" | "lowBattery" | "criticalBattery" | "firmwareLag";
  cause: string;
  fix: string;
}

export const FLEET_KNOWLEDGE: KnowledgeEntry[] = [
  // ── Battery ─────────────────────────────────────────────────────────
  {
    id: "batt-critical",
    category: "battery",
    signal: "criticalBattery",
    cause:
      "Cell is below 20%. At this level the Pico can brown-out mid-dispense, " +
      "corrupting the slot counter and missing a scheduled dose.",
    fix:
      "Dispatch a battery swap within 24h. Confirm the charging contacts are " +
      "clean and the pack is genuine 18650 spec, not a degraded cell.",
  },
  {
    id: "batt-low",
    category: "battery",
    signal: "lowBattery",
    cause: "Battery 20–40%. Discharging faster than a healthy weekly cycle suggests.",
    fix: "Schedule a swap at the next maintenance window; flag for charge-rate check.",
  },
  // ── Connectivity ────────────────────────────────────────────────────
  {
    id: "conn-offline",
    category: "connectivity",
    signal: "offline",
    cause:
      "No heartbeat received. Either Wi-Fi/MQTT dropped, the unit lost power, " +
      "or it is wedged. Caregiver alerts and dose logging stall while offline.",
    fix:
      "Check last-known RSSI: strong signal + sudden silence points to a power " +
      "or firmware hang (power-cycle); weak signal points to Wi-Fi range/AP issues.",
  },
  {
    id: "conn-weak",
    category: "connectivity",
    signal: "weakSignal",
    keywords: ["mqtt", "wifi", "disconnect", "timeout", "rssi"],
    cause: "RSSI below -85 dBm. Marginal link drops MQTT packets and delays heartbeats.",
    fix: "Reposition the unit or AP, or add a repeater. Verify 2.4GHz band (Pico W is 2.4GHz only).",
  },
  // ── Sensor / firmware ───────────────────────────────────────────────
  {
    id: "sensor-verify",
    category: "sensor_firmware",
    keywords: ["ir", "load", "face", "verify", "sensor", "cell", "weight"],
    cause:
      "A triple-check sensor (IR beam, load cell, or face camera) is failing to " +
      "confirm a dispense, forcing skipped/unverified dose events.",
    fix:
      "Reseat the sensor ribbon, clean the IR window, and re-tare the load cell. " +
      "If only one channel fails, replace that sensor module.",
  },
  {
    id: "fw-lag",
    category: "sensor_firmware",
    signal: "firmwareLag",
    keywords: ["firmware", "ota", "version", "boot", "watchdog", "panic"],
    cause: "Unit is behind the current firmware; known watchdog/boot fixes may be missing.",
    fix: "Queue an OTA update to the latest build during an idle window, then verify a clean reboot.",
  },
];

/** Stage 3: retrieve the KB entries relevant to one device's signals. */
export function retrieveKnowledge(input: {
  category: FaultCategory;
  signalFlags: string[];
  errorCode?: string | null;
  errorMessage?: string | null;
}): KnowledgeEntry[] {
  const code = (input.errorCode ?? "").toLowerCase();
  const msg = (input.errorMessage ?? "").toLowerCase();
  const hay = `${code} ${msg}`;

  const hits = FLEET_KNOWLEDGE.filter((e) => {
    if (e.signal && input.signalFlags.includes(e.signal)) return true;
    if (e.codes?.some((c) => c.toLowerCase() === code)) return true;
    if (e.keywords?.some((k) => hay.includes(k))) return true;
    return false;
  });

  // Fall back to category guidance if nothing matched specifically.
  if (hits.length === 0) {
    return FLEET_KNOWLEDGE.filter((e) => e.category === input.category).slice(0, 1);
  }
  return hits;
}
