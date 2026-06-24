"use client";

import { useState } from "react";
import Link from "next/link";
import { Sparkles, ArrowRight, Loader2 } from "lucide-react";

/**
 * Gemini-generated weekly recap — click-to-generate so it doesn't spend a
 * request on every page load (important on the free tier). Degrades gracefully
 * if the AI key is missing or out of quota.
 */
export function WeeklySummary({ patientId }: { patientId: string }) {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [started, setStarted] = useState(false);
  const [err, setErr] = useState(false);

  async function generate() {
    setStarted(true);
    setLoading(true);
    setErr(false);
    setText("");
    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message:
            "In 2-3 sentences (no bullet points), summarise this week's medication adherence and the single most important thing for the caregiver to watch.",
          patient_id: patientId,
        }),
      });
      if (!res.ok || !res.body) {
        setErr(true);
        return;
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let acc = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += dec.decode(value, { stream: true });
        setText(acc);
      }
    } catch {
      setErr(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="surface hud-frame rounded-2xl p-6">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary" />
          <span className="font-display text-base font-semibold">AI Weekly Summary</span>
        </div>
        {!started && (
          <button
            onClick={generate}
            className="rounded-lg border border-primary/30 bg-primary/5 px-3 py-1.5 text-xs font-medium text-primary transition-colors hover:bg-primary/10"
          >
            Generate
          </button>
        )}
      </div>

      {!started ? (
        <p className="text-sm text-muted-foreground">
          Tap <strong>Generate</strong> for an AI recap of this week (uses one Gemini request).
        </p>
      ) : loading && !text ? (
        <p className="text-sm text-muted-foreground">
          <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
          Generating…
        </p>
      ) : err ? (
        <p className="text-sm text-muted-foreground">
          AI summary unavailable — check your Gemini quota. Open the Copilot to ask directly.
        </p>
      ) : (
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{text}</p>
      )}

      <Link
        href="/dashboard/ai"
        className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
      >
        Open AI Copilot <ArrowRight className="h-3 w-3" />
      </Link>
    </div>
  );
}
