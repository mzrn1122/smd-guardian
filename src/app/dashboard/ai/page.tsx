import { createClient } from "@/lib/supabase/server";
import { AiChat } from "@/components/dashboard/ai-chat";
import { Bot } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AiPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: patient } = await supabase
    .from("patients")
    .select("id, full_name")
    .eq("caregiver_id", user!.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .single();

  return (
    <div className="space-y-4 animate-fade-up">
      <header className="surface hud-frame relative overflow-hidden rounded-2xl p-5 sm:p-6">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-transparent" />
        <div className="relative flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-primary/30 bg-primary/10">
            <Bot className="h-6 w-6 text-primary" />
          </div>
          <div>
            <p className="terminal flex items-center gap-2 text-[10px] uppercase tracking-[0.35em] text-primary">
              <span className="pulse-dot" /> Gemini · Live Telemetry
            </p>
            <h1 className="aurora-text font-display text-2xl font-extrabold tracking-tight">
              AI Copilot
            </h1>
          </div>
        </div>
      </header>

      <AiChat
        patientId={patient?.id ?? null}
        patientName={patient?.full_name ?? "your patient"}
      />
    </div>
  );
}
