import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// A dose is only flagged "missed" once it's this many minutes overdue — short
// enough to be useful, long enough that a few minutes' lateness isn't nagged.
const GRACE_MIN = 15;
// Refill warning threshold (doses remaining).
const LOW_STOCK = 5;
const KL = "Asia/Kuala_Lumpur";

export interface GuardianNotification {
  id: string;
  type: "missed" | "low_stock" | "offline" | "risk";
  severity: "critical" | "warning";
  title: string;
  body: string;
  at: string; // ISO timestamp
}

// Predicted miss-risk at/above this fires a proactive "prevent" alert.
const RISK_THRESHOLD = 0.55;

function parseTime(raw: string): { h: number; m: number } | null {
  const match = raw.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!match) return null;
  let h = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  const mer = match[3]?.toUpperCase();
  if (mer === "PM" && h < 12) h += 12;
  if (mer === "AM" && h === 12) h = 0;
  return { h, m };
}

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ notifications: [] });

  const { data: patient } = await supabase
    .from("patients")
    .select("id")
    .eq("caregiver_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .single();
  if (!patient) return NextResponse.json({ notifications: [] });

  // "Now" and "today" in Malaysia local time (the server may be UTC).
  const nowHM = new Date().toLocaleTimeString("en-GB", {
    timeZone: KL,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const [nowH, nowM] = nowHM.split(":").map(Number);
  const nowMinutes = nowH * 60 + nowM;
  const todayKL = new Date().toLocaleDateString("en-CA", { timeZone: KL }); // YYYY-MM-DD
  const startOfDay = new Date(`${todayKL}T00:00:00+08:00`).toISOString();

  const [{ data: meds }, { data: todayEvents }, { data: inv }, { data: device }, risk] =
    await Promise.all([
      supabase
        .from("medications")
        .select("id, name, times")
        .eq("patient_id", patient.id)
        .eq("active", true),
      supabase
        .from("dose_events")
        .select("medication_id, event, scheduled_for")
        .eq("patient_id", patient.id)
        .gte("scheduled_for", startOfDay),
      supabase
        .from("inventory")
        .select("virtual_stock, refill_threshold")
        .eq("patient_id", patient.id)
        .single(),
      supabase
        .from("devices")
        .select("status, last_heartbeat")
        .eq("patient_id", patient.id)
        .order("last_heartbeat", { ascending: false, nullsFirst: false })
        .limit(1)
        .single(),
      // Predict→prevent: ML miss-risk for the next scheduled dose. Lazy-import
      // keeps the heavy TF.js graph out of this route's build-time analysis.
      import("@/lib/ml/risk-service")
        .then((m) => m.predictNextDoseRisk(patient.id))
        .catch(() => null),
    ]);

  const out: GuardianNotification[] = [];

  // ── Missed / overdue doses (no event recorded, >GRACE_MIN past due) ──
  const recorded = new Set<string>();
  for (const e of todayEvents ?? []) {
    if (!e.medication_id || !e.scheduled_for) continue;
    const t = new Date(e.scheduled_for).toLocaleTimeString("en-GB", {
      timeZone: KL,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    recorded.add(`${e.medication_id}|${t}`);
  }

  for (const med of meds ?? []) {
    for (const raw of (med.times as string[] | null) ?? []) {
      const p = parseTime(raw);
      if (!p) continue;
      const slotKey = `${med.id}|${String(p.h).padStart(2, "0")}:${String(p.m).padStart(2, "0")}`;
      const due = p.h * 60 + p.m;
      if (recorded.has(slotKey)) continue;
      if (nowMinutes > due + GRACE_MIN) {
        out.push({
          id: `missed-${med.id}-${raw}-${todayKL}`,
          type: "missed",
          severity: "critical",
          title: "Dose missed",
          body: `${med.name} was due at ${raw} and hasn't been taken.`,
          at: new Date(`${todayKL}T${String(p.h).padStart(2, "0")}:${String(p.m).padStart(2, "0")}:00+08:00`).toISOString(),
        });
      }
    }
  }

  // ── Low stock ──
  const threshold = inv?.refill_threshold ?? LOW_STOCK;
  if (inv?.virtual_stock != null && inv.virtual_stock <= Math.max(threshold, LOW_STOCK)) {
    out.push({
      id: `low_stock-${todayKL}`,
      type: "low_stock",
      severity: "warning",
      title: "Refill soon",
      body: `Only ${inv.virtual_stock} dose${inv.virtual_stock === 1 ? "" : "s"} left in the dispenser.`,
      at: new Date().toISOString(),
    });
  }

  // ── Dispenser offline ──
  const stale = device?.last_heartbeat
    ? Date.now() - new Date(device.last_heartbeat).getTime() > 120_000
    : true;
  if (device && (device.status !== "online" || stale)) {
    out.push({
      id: `offline-${todayKL}`,
      type: "offline",
      severity: "warning",
      title: "Dispenser offline",
      body: "The dispenser hasn't reported in — check its power and connection.",
      at: new Date().toISOString(),
    });
  }

  // ── Predict → prevent: proactively flag a high-risk upcoming dose ──
  if (risk && risk.miss_risk != null && risk.miss_risk >= RISK_THRESHOLD && risk.scheduled_time) {
    const pctRisk = Math.round(risk.miss_risk * 100);
    const why = risk.contributing_factors?.[0];
    out.push({
      id: `risk-${risk.medication}-${risk.scheduled_time}-${todayKL}`,
      type: "risk",
      severity: risk.miss_risk >= 0.7 ? "critical" : "warning",
      title: "Dose likely to be missed",
      body: `${risk.medication ?? "Next dose"} at ${risk.scheduled_time} has a ${pctRisk}% predicted miss-risk${
        why ? ` (${why.toLowerCase()})` : ""
      } — a reminder now could prevent it.`,
      at: new Date().toISOString(),
    });
  }

  // Critical first, then most recent.
  out.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === "critical" ? -1 : 1;
    return new Date(b.at).getTime() - new Date(a.at).getTime();
  });

  return NextResponse.json({ notifications: out });
}
