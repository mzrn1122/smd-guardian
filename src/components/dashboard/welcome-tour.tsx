"use client";

import { useEffect, useState } from "react";
import {
  Sparkles,
  X,
  HeartPulse,
  CalendarClock,
  Brain,
  Bot,
  QrCode,
  ArrowRight,
  ArrowLeft,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";

const DISMISS_KEY = "guardian-welcome-tour-done";

interface Step {
  icon: LucideIcon;
  title: string;
  body: string;
}

// Industry-style first-run tour: orient the caregiver to where each thing
// lives before they start. Shown once per browser.
const STEPS: Step[] = [
  {
    icon: Sparkles,
    title: "Welcome to Guardian",
    body: "Your command center for keeping a loved one on track with their medication. Here's a 30-second tour of where everything lives.",
  },
  {
    icon: HeartPulse,
    title: "Home — Patient at a glance",
    body: "The dashboard opens on your patient's live status: their next dose countdown, today's adherence, refill stock, and whether the dispenser is online.",
  },
  {
    icon: CalendarClock,
    title: "Today's Schedule & Feed",
    body: "Scroll the home page for today's dose schedule and adherence history. The Feed tab is your running log of every dose taken, missed, or skipped.",
  },
  {
    icon: Brain,
    title: "Intelligence",
    body: "The Intelligence tab shows device telemetry, the ML risk engine, and a one-tap AI report you can open full-screen and print for the doctor.",
  },
  {
    icon: Bot,
    title: "AI Copilot",
    body: "Ask the AI anything about your patient's adherence — or snap/upload a photo (a pill, a label) and ask about it right in the chat.",
  },
  {
    icon: QrCode,
    title: "Pair your dispenser",
    body: "Head to Settings → Pair Dispenser and scan the QR code on the unit to link it to your account. That's it — you're ready to go.",
  },
];

export function WelcomeTour() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (localStorage.getItem(DISMISS_KEY) !== "1") setOpen(true);
  }, []);

  function finish() {
    if (typeof window !== "undefined") localStorage.setItem(DISMISS_KEY, "1");
    setOpen(false);
  }

  if (!open) return null;

  const s = STEPS[step];
  const Icon = s.icon;
  const isLast = step === STEPS.length - 1;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 animate-fade-up"
      role="dialog"
      aria-modal="true"
    >
      <div className="absolute inset-0 bg-background/80 backdrop-blur-md" onClick={finish} />

      <div className="surface hud-frame relative w-full max-w-md overflow-hidden p-6">
        <button
          onClick={finish}
          className="absolute right-4 top-4 text-muted-foreground transition-colors hover:text-foreground"
          aria-label="Skip tour"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex flex-col items-center py-2 text-center">
          <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full border border-primary/40 bg-primary/10 shadow-[0_0_32px_-4px_hsl(var(--guardian-cyan)/0.6)]">
            <Icon className="h-9 w-9 text-primary" strokeWidth={1.8} />
          </div>
          <h2 className="font-display text-xl font-semibold">{s.title}</h2>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
            {s.body}
          </p>
        </div>

        {/* Progress dots */}
        <div className="mt-5 flex items-center justify-center gap-1.5">
          {STEPS.map((_, i) => (
            <span
              key={i}
              className={`h-1.5 rounded-full transition-all ${
                i === step ? "w-5 bg-primary" : "w-1.5 bg-muted-foreground/30"
              }`}
            />
          ))}
        </div>

        <div className="mt-6 flex items-center gap-2">
          {step > 0 ? (
            <Button variant="ghost" onClick={() => setStep((n) => n - 1)} className="gap-2">
              <ArrowLeft className="h-4 w-4" /> Back
            </Button>
          ) : (
            <Button variant="ghost" onClick={finish}>
              Skip
            </Button>
          )}
          <Button
            onClick={() => (isLast ? finish() : setStep((n) => n + 1))}
            className="ml-auto gap-2 font-display"
          >
            {isLast ? "Get started" : "Next"}
            {!isLast && <ArrowRight className="h-4 w-4" />}
          </Button>
        </div>
      </div>
    </div>
  );
}
