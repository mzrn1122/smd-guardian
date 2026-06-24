"use client";

import { useState } from "react";
import { GraduationCap, Clock, AlertTriangle, ChevronRight, Phone } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

/**
 * Tailored microlearning.
 *
 * Surfaces a 30-second "how to handle it" guide matched to the patient's
 * condition. When the telemetry shows a concerning pattern (a spike in missed
 * doses, low weekly adherence, or the dispenser going offline) the card
 * escalates — because that's exactly when a symptom flare is most likely and
 * the caregiver most needs a quick, calm playbook.
 */

export type Concern = "missed" | "low_adherence" | "offline" | null;

interface Guide {
  /** match keywords against patient.primary_condition */
  match: string[];
  symptom: string;
  steps: string[];
  redFlag: string;
}

const GUIDES: Guide[] = [
  {
    match: ["diabet"],
    symptom: "a blood-sugar spike (hyperglycaemia)",
    steps: [
      "Check their glucose reading if a meter is available.",
      "Offer plain water; hold off on sugary food or drinks.",
      "Make sure the scheduled dose was actually taken.",
    ],
    redFlag: "Confusion, vomiting, drowsiness or a very high reading — seek care now.",
  },
  {
    match: ["hypertension", "blood pressure", "heart disease", "cardiac"],
    symptom: "a blood-pressure spike",
    steps: [
      "Have them sit down and rest quietly for a few minutes.",
      "Guide slow, calm breathing; recheck the reading after 5 minutes.",
      "Confirm today's medication was taken as prescribed.",
    ],
    redFlag: "Chest pain, severe headache or vision changes — call emergency services.",
  },
  {
    match: ["asthma", "copd", "respirat"],
    symptom: "breathing difficulty",
    steps: [
      "Sit them upright — never lying flat.",
      "Help them use their reliever inhaler if prescribed.",
      "Keep them calm with slow, steady breaths.",
    ],
    redFlag: "Blue lips, no relief from the inhaler or struggling to speak — emergency.",
  },
  {
    match: ["stroke"],
    symptom: "possible stroke signs",
    steps: [
      "Face: ask them to smile — is one side drooping?",
      "Arms: can they raise both and keep them up?",
      "Speech: is it slurred or strange?",
    ],
    redFlag: "Any of the above — Time matters: call emergency services immediately.",
  },
  {
    match: ["kidney", "renal"],
    symptom: "fluid build-up or swelling",
    steps: [
      "Keep to the salt and fluid limits in their care plan.",
      "Elevate swollen legs when resting.",
      "Weigh them at the same time daily to track changes.",
    ],
    redFlag: "Breathlessness or passing little/no urine — seek care promptly.",
  },
  {
    match: ["cancer", "oncolog", "chemo"],
    symptom: "a fever during treatment",
    steps: [
      "Take their temperature and note the time.",
      "Encourage rest and small sips of water.",
      "Avoid crowds and keep hands/surfaces clean.",
    ],
    redFlag: "Temperature ≥ 38°C, chills or shaking — contact the oncology team now.",
  },
  {
    match: ["alzheim", "dementia", "cognit"],
    symptom: "sudden agitation or confusion",
    steps: [
      "Stay calm; lower noise and bright lights.",
      "Reassure gently and don't argue or correct.",
      "Redirect to a familiar, comforting activity.",
    ],
    redFlag: "A sudden sharp change can signal infection — get them checked.",
  },
  {
    match: ["arthritis", "joint"],
    symptom: "a joint flare-up",
    steps: [
      "Rest the joint and avoid heavy strain.",
      "Apply a warm or cold compress for comfort.",
      "Keep gentle movement going to avoid stiffness.",
    ],
    redFlag: "A hot, red, swollen joint with fever — seek care, it may be infected.",
  },
];

const DEFAULT_GUIDE: Guide = {
  symptom: "a sudden symptom flare",
  match: [],
  steps: [
    "Note exactly what changed and when it started.",
    "Confirm today's doses were taken on schedule.",
    "Keep them comfortable, hydrated and resting.",
  ],
  redFlag: "Severe, sudden or worsening symptoms — don't wait, seek medical help.",
};

const CONCERN_COPY: Record<Exclude<Concern, null>, string> = {
  missed: "Missed doses detected — a flare is more likely right now. Be ready:",
  low_adherence: "Adherence dipped this week — keep this playbook handy:",
  offline: "Dispenser is offline — doses may be unverified. Stay alert for:",
};

function guideFor(condition?: string): Guide {
  if (!condition) return DEFAULT_GUIDE;
  const c = condition.toLowerCase();
  return GUIDES.find((g) => g.match.some((m) => c.includes(m))) ?? DEFAULT_GUIDE;
}

export function MicroLearning({
  condition,
  concern = null,
}: {
  condition?: string;
  concern?: Concern;
}) {
  const guide = guideFor(condition);
  const [open, setOpen] = useState(false);
  const alert = concern != null;

  return (
    <Card
      className={`hud-frame relative overflow-hidden ${
        alert ? "border-amber-500/40" : ""
      }`}
    >
      <CardContent className="p-5">
        <div className="mb-3 flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 ring-1 ring-primary/25">
            <GraduationCap className="h-4 w-4 text-primary" />
          </div>
          <div className="leading-tight">
            <p className="font-display text-sm font-semibold">30-Second Care Guide</p>
            <p className="terminal text-[9px] uppercase tracking-[0.2em] text-primary/60">
              Tailored microlearning
            </p>
          </div>
          <span className="ml-auto inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-[10px] text-muted-foreground">
            <Clock className="h-3 w-3" /> ~30 sec
          </span>
        </div>

        {alert && (
          <div className="mb-3 flex gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-600 dark:text-amber-400">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{CONCERN_COPY[concern!]}</span>
          </div>
        )}

        <p className="text-sm text-muted-foreground">
          If <span className="font-semibold text-foreground">{condition || "their condition"}</span>{" "}
          brings on <span className="font-semibold text-foreground">{guide.symptom}</span>, here&apos;s
          what to do:
        </p>

        <ol className="mt-3 space-y-2">
          {guide.steps.map((s, i) => (
            <li key={i} className="flex gap-2.5 text-sm">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">
                {i + 1}
              </span>
              <span className="leading-snug text-foreground/90">{s}</span>
            </li>
          ))}
        </ol>

        <button
          onClick={() => setOpen((v) => !v)}
          className="mt-3 flex items-center gap-1 text-xs font-medium text-primary transition-colors hover:underline"
        >
          When to call for help
          <ChevronRight className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-90" : ""}`} />
        </button>
        {open && (
          <div className="mt-2 flex gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-2.5 text-xs text-destructive">
            <Phone className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{guide.redFlag}</span>
          </div>
        )}

        <p className="mt-3 text-[10px] leading-relaxed text-muted-foreground/60">
          General guidance, not medical advice — always follow the doctor&apos;s instructions.
        </p>
      </CardContent>
    </Card>
  );
}
