import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { buildPatientContext } from "@/lib/ai/patient-context";
import { createServiceClient } from "@/lib/supabase/service";

function ageFrom(dob: string | null): number | null {
  if (!dob) return null;
  const b = new Date(dob);
  if (Number.isNaN(b.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age--;
  return age;
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Override with GEMINI_MODEL in .env.local if your free-tier quota differs by model.
const MODEL = process.env.GEMINI_MODEL || "gemini-2.0-flash";

export async function GET(req: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY;
  const patientId = req.nextUrl.searchParams.get("patient_id");
  const days = parseInt(req.nextUrl.searchParams.get("days") ?? "30", 10);

  if (!patientId) {
    return NextResponse.json({ error: "patient_id required" }, { status: 400 });
  }
  if (!apiKey) {
    return NextResponse.json(
      { error: "GEMINI_API_KEY not configured on the server." },
      { status: 500 },
    );
  }

  // Pull demographics + caregiver alongside the telemetry context so the
  // report reads like a real clinical document, not a dashboard dump.
  const sb = createServiceClient();
  const [ctx, { data: patientRow }] = await Promise.all([
    buildPatientContext(patientId, days),
    sb
      .from("patients")
      .select(
        "full_name, date_of_birth, biological_sex, primary_condition, klinik_kesihatan, state, height_cm, weight_kg, caregiver_id",
      )
      .eq("id", patientId)
      .single(),
  ]);

  let caregiver: { name: string | null; relationship: string | null; phone: string | null } | null =
    null;
  if (patientRow?.caregiver_id) {
    const { data: prof } = await sb
      .from("profiles")
      .select("full_name, relationship, phone")
      .eq("id", patientRow.caregiver_id)
      .single();
    if (prof)
      caregiver = {
        name: prof.full_name ?? null,
        relationship: prof.relationship ?? null,
        phone: prof.phone ?? null,
      };
  }

  const prompt = `You are a clinical assistant. Produce a structured medication-adherence summary for the patient's DOCTOR using the telemetry below.
Return STRICT JSON only — no markdown fences, no commentary — with exactly this shape:
{
  "patient_overview": string,
  "adherence_summary": string,
  "medication_breakdown": string,
  "anomalies": string,
  "risk_assessment": string,
  "recommendations": string
}
Each value should be 2-4 sentences, clinical but readable. Cite the numbers. Never diagnose; defer clinical decisions to the doctor.

PATIENT DATA:
${ctx.text}`;

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({ model: MODEL });

  let sections: Record<string, string>;
  try {
    const result = await model.generateContent(prompt);
    const raw = result.response
      .text()
      .trim()
      .replace(/^```json/i, "")
      .replace(/```$/, "")
      .trim();
    sections = JSON.parse(raw) as Record<string, string>;
  } catch (e) {
    return NextResponse.json(
      { error: `Report generation failed: ${(e as Error).message}` },
      { status: 502 },
    );
  }

  return NextResponse.json({
    patient: ctx.patient?.name ?? null,
    condition: ctx.patient?.condition ?? null,
    patientInfo: {
      name: patientRow?.full_name ?? ctx.patient?.name ?? null,
      age: ageFrom(patientRow?.date_of_birth ?? null),
      dob: patientRow?.date_of_birth ?? null,
      sex: patientRow?.biological_sex ?? null,
      condition: patientRow?.primary_condition ?? ctx.patient?.condition ?? null,
      clinic: patientRow?.klinik_kesihatan ?? null,
      state: patientRow?.state ?? null,
      heightCm: patientRow?.height_cm ?? null,
      weightKg: patientRow?.weight_kg ?? null,
    },
    caregiver,
    medications: ctx.medications,
    generated_at: new Date().toISOString(),
    days,
    stats: ctx.stats,
    sections,
  });
}
