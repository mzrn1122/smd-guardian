import { createServiceClient } from "@/lib/supabase/service";

const KL = "Asia/Kuala_Lumpur";

export interface PatientContextStats {
  total: number;
  taken: number;
  missed: number;
  skipped: number;
  adherencePct: number;
  morningPct: number;
  eveningPct: number;
  weekdayPct: number;
  weekendPct: number;
  streak: number;
  avgPunctualityMin: number;
}

export interface PatientContext {
  patient: { id: string; name: string; condition: string | null } | null;
  text: string;
  stats: PatientContextStats;
  device: { status: string; online: boolean; battery: number | null } | null;
  inventory: number | null;
  medications: { name: string; times: string[] }[];
}

/** Local (MYT) calendar date "YYYY-MM-DD" for an ISO timestamp. */
function klDateStr(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: KL,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

function hourWeekend(iso: string): { hour: number; weekend: boolean } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: KL,
    hour: "2-digit",
    hour12: false,
    weekday: "short",
  }).formatToParts(new Date(iso));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const wd = get("weekday");
  return { hour: parseInt(get("hour"), 10) % 24, weekend: wd === "Sat" || wd === "Sun" };
}

const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);

/**
 * Aggregates a patient's recent telemetry into a compact structured context
 * that both the AI chat and the doctor-report routes feed to Gemini.
 */
export async function buildPatientContext(
  patientId: string,
  days = 30,
): Promise<PatientContext> {
  const sb = createServiceClient();
  const since = new Date(Date.now() - days * 86_400_000).toISOString();

  const [{ data: patient }, { data: evs }, { data: meds }, { data: device }, { data: inv }] =
    await Promise.all([
      sb
        .from("patients")
        .select("id, full_name, primary_condition")
        .eq("id", patientId)
        .single(),
      sb
        .from("dose_events")
        .select("event, occurred_at, scheduled_for")
        .eq("patient_id", patientId)
        .gte("occurred_at", since)
        .order("occurred_at", { ascending: false }),
      sb
        .from("medications")
        .select("name, times")
        .eq("patient_id", patientId)
        .eq("active", true),
      sb
        .from("devices")
        .select("status, battery, last_heartbeat")
        .eq("patient_id", patientId)
        .order("last_heartbeat", { ascending: false, nullsFirst: false })
        .limit(1)
        .single(),
      sb.from("inventory").select("virtual_stock").eq("patient_id", patientId).single(),
    ]);

  const events =
    (evs as { event: string; occurred_at: string; scheduled_for: string }[]) ?? [];
  const total = events.length;
  const taken = events.filter((e) => e.event === "taken").length;
  const missed = events.filter((e) => e.event === "missed").length;
  const skipped = events.filter((e) => e.event === "skipped").length;

  let mT = 0,
    mTot = 0,
    eT = 0,
    eTot = 0,
    wkT = 0,
    wkTot = 0,
    weT = 0,
    weTot = 0;
  for (const e of events) {
    const { hour, weekend } = hourWeekend(e.scheduled_for);
    const isTaken = e.event === "taken";
    if (hour < 12) {
      mTot++;
      if (isTaken) mT++;
    } else {
      eTot++;
      if (isTaken) eT++;
    }
    if (weekend) {
      weTot++;
      if (isTaken) weT++;
    } else {
      wkTot++;
      if (isTaken) wkT++;
    }
  }

  let streak = 0;
  for (const e of events) {
    if (e.event === "taken") streak++;
    else break;
  }

  // Per-day breakdown so the copilot can answer "yesterday", "on the 3rd", etc.
  // The 30-day aggregates above can't do that — this gives it the daily detail.
  const byDay = new Map<string, { taken: number; missed: number; skipped: number }>();
  for (const e of events) {
    const d = klDateStr(e.occurred_at ?? e.scheduled_for);
    const rec = byDay.get(d) ?? { taken: 0, missed: 0, skipped: 0 };
    if (e.event === "taken") rec.taken++;
    else if (e.event === "missed") rec.missed++;
    else if (e.event === "skipped") rec.skipped++;
    byDay.set(d, rec);
  }
  const todayStr = klDateStr(new Date().toISOString());
  const yesterdayStr = klDateStr(new Date(Date.now() - 86_400_000).toISOString());
  const dailyLines: string[] = [];
  for (let i = 0; i < 14; i++) {
    const ds = klDateStr(new Date(Date.now() - i * 86_400_000).toISOString());
    const label = ds === todayStr ? "Today" : ds === yesterdayStr ? "Yesterday" : ds;
    const rec = byDay.get(ds);
    dailyLines.push(
      rec
        ? `${label} (${ds}): taken ${rec.taken}, missed ${rec.missed}, skipped ${rec.skipped}`
        : `${label} (${ds}): no doses logged`,
    );
  }

  const takenEvents = events.filter((e) => e.event === "taken");
  const avgPunctualityMin = takenEvents.length
    ? Math.round(
        takenEvents.reduce(
          (a, e) =>
            a +
            Math.abs(
              new Date(e.occurred_at).getTime() -
                new Date(e.scheduled_for).getTime(),
            ) /
              60_000,
          0,
        ) / takenEvents.length,
      )
    : 0;

  const stale = device?.last_heartbeat
    ? Date.now() - new Date(device.last_heartbeat).getTime() > 120_000
    : true;
  const online = device?.status === "online" && !stale;

  const stats: PatientContextStats = {
    total,
    taken,
    missed,
    skipped,
    adherencePct: pct(taken, total),
    morningPct: pct(mT, mTot),
    eveningPct: pct(eT, eTot),
    weekdayPct: pct(wkT, wkTot),
    weekendPct: pct(weT, weTot),
    streak,
    avgPunctualityMin,
  };

  const medications = ((meds as { name: string; times: string[] | null }[]) ?? []).map(
    (m) => ({ name: m.name, times: m.times ?? [] }),
  );

  const text = [
    `Patient: ${patient?.full_name ?? "Unknown"}`,
    patient?.primary_condition ? `Condition: ${patient.primary_condition}` : "",
    `Window: last ${days} days, ${total} dose events`,
    `Adherence: ${stats.adherencePct}% (taken ${taken}, missed ${missed}, skipped ${skipped})`,
    `By time of day: morning ${stats.morningPct}%, evening ${stats.eveningPct}%`,
    `By week part: weekday ${stats.weekdayPct}%, weekend ${stats.weekendPct}%`,
    `Current streak: ${streak} taken in a row`,
    `Average punctuality: ${avgPunctualityMin} min from scheduled time`,
    `Device: ${device ? (online ? "online" : "offline") : "not paired"}${
      device?.battery != null ? `, battery ${device.battery}%` : ""
    }`,
    `Inventory: ${inv?.virtual_stock ?? "unknown"} doses remaining`,
    `Active medications: ${
      medications.map((m) => `${m.name} at ${m.times.join("/") || "n/a"}`).join("; ") ||
      "none"
    }`,
    "",
    "Recent daily breakdown (most recent first — use this for questions about specific days like 'yesterday'):",
    dailyLines.join("\n"),
  ]
    .filter(Boolean)
    .join("\n");

  return {
    patient: patient
      ? { id: patient.id, name: patient.full_name, condition: patient.primary_condition }
      : null,
    text,
    stats,
    device: device ? { status: device.status, online, battery: device.battery } : null,
    inventory: inv?.virtual_stock ?? null,
    medications,
  };
}
