import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { runFleetTriage } from "@/lib/ai/fleet-triage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/admin/triage — run the fleet-triage LLM pipeline.
 *
 * Admin-gated server-side (the UI cannot be trusted). The pipeline reads only
 * de-identified hardware telemetry, so it stays inside the PDPA boundary. The
 * run itself is recorded in audit_log for accountability.
 */
export async function POST() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, email")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "admin") {
    return NextResponse.json({ error: "Admin only." }, { status: 403 });
  }

  let result;
  try {
    result = await runFleetTriage();
  } catch (e) {
    return NextResponse.json(
      { error: `Triage failed: ${(e as Error).message}` },
      { status: 502 },
    );
  }

  // Accountability trail — record who ran triage and the headline counts.
  try {
    const svc = createServiceClient();
    await svc.from("audit_log").insert({
      actor_id: user.id,
      actor_email: profile?.email ?? user.email ?? null,
      action: "run_triage",
      target: `${result.flagged_count} flagged`,
      detail: {
        devices_assessed: result.devices_assessed,
        flagged: result.flagged_count,
        llm_used: result.llm_used,
        model: result.model,
      },
    });
  } catch {
    // Audit is best-effort; never block the response on it.
  }

  return NextResponse.json(result);
}
