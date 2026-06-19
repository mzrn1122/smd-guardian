import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** Escape a value for CSV (quote if it contains comma, quote, or newline). */
function csv(v: unknown): string {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET(_req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: patient } = await supabase
    .from("patients")
    .select("id, full_name")
    .eq("caregiver_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .single();

  if (!patient)
    return NextResponse.json({ error: "No patient found" }, { status: 404 });

  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();

  const { data: events } = await supabase
    .from("dose_events")
    .select(
      "occurred_at, scheduled_for, event, medication_id, verified_face, verified_ir, verified_load, confidence, remaining_stock, device_id",
    )
    .eq("patient_id", patient.id)
    .gte("occurred_at", since)
    .order("occurred_at", { ascending: false });

  const { data: meds } = await supabase
    .from("medications")
    .select("id, name, dosage")
    .eq("patient_id", patient.id);
  const medMap = new Map(
    (meds ?? []).map((m) => [m.id, `${m.name}${m.dosage ? ` (${m.dosage})` : ""}`]),
  );

  const rows = events ?? [];
  const taken = rows.filter((r) => r.event === "taken").length;
  const missed = rows.filter((r) => r.event === "missed").length;
  const skipped = rows.filter((r) => r.event === "skipped").length;
  const total = rows.length;
  const adherence = total > 0 ? Math.round((taken / total) * 100) : 0;

  const lines: string[] = [];
  lines.push("SMD Guardian — Doctor Report (last 30 days)");
  lines.push(`Patient,${csv(patient.full_name)}`);
  lines.push(`Generated,${csv(new Date().toISOString())}`);
  lines.push(`Period,${csv(since)} to ${csv(new Date().toISOString())}`);
  lines.push("");
  lines.push("Summary");
  lines.push(`Adherence,${adherence}%`);
  lines.push(`Total events,${total}`);
  lines.push(`Taken,${taken}`);
  lines.push(`Missed,${missed}`);
  lines.push(`Skipped,${skipped}`);
  lines.push("");
  lines.push("Event Log");
  lines.push(
    [
      "Occurred At",
      "Scheduled For",
      "Event",
      "Medication",
      "Face",
      "IR",
      "Load",
      "Confidence",
      "Remaining",
      "Device",
    ].join(","),
  );
  for (const r of rows) {
    lines.push(
      [
        csv(r.occurred_at),
        csv(r.scheduled_for),
        csv(r.event),
        csv(r.medication_id ? medMap.get(r.medication_id) ?? "—" : "—"),
        csv(r.verified_face ? "yes" : "no"),
        csv(r.verified_ir ? "yes" : "no"),
        csv(r.verified_load ? "yes" : "no"),
        csv(r.confidence != null ? `${Math.round(r.confidence * 100)}%` : ""),
        csv(r.remaining_stock ?? ""),
        csv(r.device_id),
      ].join(","),
    );
  }

  const stamp = new Date().toISOString().slice(0, 10);
  const filename = `smd-report-${patient.full_name.replace(/\s+/g, "-")}-${stamp}.csv`;

  return new NextResponse(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
