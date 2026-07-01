import { NextRequest, NextResponse } from "next/server";
import { predictNextDoseRisk } from "@/lib/ml/risk-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const patientId = req.nextUrl.searchParams.get("patient_id");
  if (!patientId) {
    return NextResponse.json({ error: "patient_id required" }, { status: 400 });
  }

  try {
    const r = await predictNextDoseRisk(patientId);
    return NextResponse.json({
      medication: r.medication,
      scheduled_time: r.scheduled_time,
      miss_risk: r.miss_risk,
      contributing_factors: r.contributing_factors,
      model_accuracy: r.model_accuracy,
      training_samples: r.training_samples,
    });
  } catch (e) {
    // A thrown error here is a real engine fault (Supabase env/keys unreachable,
    // seed file missing, TF training failure) — NOT "no schedule". Surface it as
    // such so the UI can tell the two apart.
    console.error("[ml/predict] engine error:", e);
    return NextResponse.json(
      {
        error: "engine_error",
        message:
          e instanceof Error ? e.message : "Risk engine failed to run.",
      },
      { status: 500 },
    );
  }
}
