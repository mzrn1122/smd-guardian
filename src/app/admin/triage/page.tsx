import { TriagePanel } from "@/components/admin/triage-panel";

export const dynamic = "force-dynamic";

export default function AdminTriagePage() {
  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="font-display text-3xl font-bold text-amber-500">AI Triage</h1>
        <p className="text-sm text-muted-foreground mt-1">
          A router → specialist LLM pipeline over de-identified fleet telemetry.
          Deterministic code scores the risk; the model classifies each fault
          and drafts the fix. No patient data ever enters the pipeline.
        </p>
      </div>

      <TriagePanel />
    </div>
  );
}
