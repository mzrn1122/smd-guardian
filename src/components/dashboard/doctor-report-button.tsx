"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { FileText, X, Printer, Loader2, Activity } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ReportData {
  patient: string | null;
  condition: string | null;
  patientInfo?: {
    name: string | null;
    age: number | null;
    dob: string | null;
    sex: string | null;
    condition: string | null;
    clinic: string | null;
    state: string | null;
    heightCm: number | null;
    weightKg: number | null;
  };
  caregiver?: {
    name: string | null;
    relationship: string | null;
    phone: string | null;
  } | null;
  medications?: { name: string; times: string[] }[];
  generated_at: string;
  days: number;
  stats: {
    adherencePct: number;
    taken: number;
    missed: number;
    skipped: number;
    morningPct: number;
    eveningPct: number;
    weekdayPct: number;
    weekendPct: number;
    streak: number;
    avgPunctualityMin: number;
  };
  sections: Record<string, string>;
  error?: string;
}

function titleCase(s: string | null | undefined): string {
  if (!s) return "—";
  return s.replace(/\b\w/g, (c) => c.toUpperCase());
}

export function DoctorReportButton({ patientId }: { patientId: string }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<ReportData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  // Portal target only exists in the browser.
  useEffect(() => setMounted(true), []);

  // Lock background scroll while the report is open.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  async function generate() {
    setOpen(true);
    setLoading(true);
    setError(null);
    setData(null);
    try {
      const res = await fetch(`/api/ai/report?patient_id=${patientId}&days=30`);
      const json = (await res.json()) as ReportData;
      if (!res.ok || json.error) setError(json.error ?? "Report generation failed.");
      else setData(json);
    } catch {
      setError("Network error — please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Button onClick={generate} className="gap-2">
        <FileText className="h-4 w-4" />
        Generate AI Report
      </Button>

      {mounted &&
        open &&
        createPortal(
          // print-root: in print, everything in <body> except this is hidden,
          // so only the report prints — not the whole dashboard.
          <div className="print-root fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-background/90 p-4 backdrop-blur-md sm:p-6">
          {/* This card is the ONLY thing that prints (.print-area). */}
          <div className="print-area my-4 w-full max-w-4xl rounded-2xl border border-border bg-card p-6 shadow-2xl sm:my-8 sm:p-10 print:my-0 print:max-w-none print:rounded-none print:border-0 print:bg-white print:p-0 print:text-black print:shadow-none">
            {/* On-screen toolbar (hidden when printing) */}
            <div className="no-print mb-6 flex items-center justify-end gap-2">
              {data && (
                <Button variant="outline" size="sm" className="gap-2" onClick={() => window.print()}>
                  <Printer className="h-4 w-4" />
                  Download PDF
                </Button>
              )}
              <button
                onClick={() => setOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-border text-muted-foreground hover:text-foreground"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Letterhead */}
            <div className="mb-6 flex items-end justify-between gap-4 border-b-2 border-primary/40 pb-4 print:border-teal-700">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 print:bg-teal-50">
                  <Activity className="h-7 w-7 text-primary print:text-teal-700" />
                </div>
                <div>
                  <h1 className="font-display text-2xl font-bold leading-tight print:text-black">
                    Medication Adherence Report
                  </h1>
                  <p className="text-xs text-muted-foreground print:text-gray-500">
                    SMD Guardian · Smart Medicine Dispenser
                  </p>
                </div>
              </div>
              <div className="shrink-0 text-right text-[11px] text-muted-foreground print:text-gray-500">
                <p>
                  <span className="text-muted-foreground/70">Report period:</span>{" "}
                  <span className="font-semibold text-foreground print:text-black">
                    Last {data?.days ?? 30} days
                  </span>
                </p>
                <p>
                  <span className="text-muted-foreground/70">Generated:</span>{" "}
                  {data
                    ? new Date(data.generated_at).toLocaleDateString("en-MY", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })
                    : "—"}
                </p>
                <p className="terminal">
                  Ref: GRD-{patientId.slice(0, 6).toUpperCase()}
                </p>
              </div>
            </div>

            {loading && (
              <div className="flex flex-col items-center py-16 text-center">
                <Loader2 className="mb-3 h-8 w-8 animate-spin text-primary" />
                <p className="text-sm text-muted-foreground">
                  Gemini is analysing 30 days of telemetry…
                </p>
              </div>
            )}

            {error && (
              <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
                ⚠️ {error}
              </div>
            )}

            {data &&
              (() => {
                const v = verdictFor(data.stats.adherencePct);
                const highlight = pickHighlight(data.sections);
                const pi = data.patientInfo;
                const cg = data.caregiver;
                const meds = data.medications ?? [];
                return (
                  <div className="space-y-6">
                    {/* Patient + caregiver particulars */}
                    <div className="grid gap-4 sm:grid-cols-2">
                      <InfoBlock title="Patient">
                        <InfoRow label="Name" value={titleCase(pi?.name ?? data.patient)} />
                        <InfoRow
                          label="Age / Sex"
                          value={`${pi?.age != null ? `${pi.age} yrs` : "—"} · ${titleCase(pi?.sex)}`}
                        />
                        <InfoRow label="Condition" value={titleCase(pi?.condition ?? data.condition)} />
                        {(pi?.heightCm || pi?.weightKg) && (
                          <InfoRow
                            label="Height / Weight"
                            value={`${pi?.heightCm ? `${pi.heightCm} cm` : "—"} · ${pi?.weightKg ? `${pi.weightKg} kg` : "—"}`}
                          />
                        )}
                        <InfoRow label="Klinik Kesihatan" value={pi?.clinic ?? "—"} />
                      </InfoBlock>
                      <InfoBlock title="Caregiver">
                        <InfoRow label="Name" value={titleCase(cg?.name)} />
                        <InfoRow label="Relationship" value={titleCase(cg?.relationship)} />
                        <InfoRow label="Contact" value={cg?.phone ?? "—"} />
                        <InfoRow label="Monitoring period" value={`Last ${data.days} days`} />
                      </InfoBlock>
                    </div>

                    {/* Adherence summary — headline figure */}
                    <Section title="Adherence Summary">
                      <div className="flex flex-col items-center gap-5 sm:flex-row sm:gap-7">
                        <Donut pct={data.stats.adherencePct} />
                        <div className="flex-1">
                          <span
                            className="inline-block rounded-full px-3 py-1 text-xs font-bold text-white"
                            style={{
                              background: v.color,
                              printColorAdjust: "exact",
                              WebkitPrintColorAdjust: "exact",
                            }}
                          >
                            {v.label}
                          </span>
                          <p className="mt-2 text-sm text-muted-foreground print:text-gray-600">
                            {v.line}
                          </p>
                          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                            <Chip value={`${data.stats.taken}`} label="Taken" color="#0d9488" />
                            <Chip value={`${data.stats.missed}`} label="Missed" color="#ef4444" />
                            <Chip value={`${data.stats.streak}`} label="Day streak" color="#f59e0b" />
                            <Chip
                              value={`${data.stats.avgPunctualityMin}m`}
                              label="Punctuality"
                              color="#0d9488"
                            />
                          </div>
                        </div>
                      </div>
                    </Section>

                    {/* Dosing pattern */}
                    <Section title="Dosing Pattern">
                      <div className="grid gap-x-7 gap-y-3 sm:grid-cols-2">
                        <Bar label="Morning" pct={data.stats.morningPct} />
                        <Bar label="Evening" pct={data.stats.eveningPct} />
                        <Bar label="Weekday" pct={data.stats.weekdayPct} />
                        <Bar label="Weekend" pct={data.stats.weekendPct} />
                      </div>
                    </Section>

                    {/* Current medications */}
                    {meds.length > 0 && (
                      <Section title="Current Medications">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b border-border text-left text-[11px] uppercase tracking-wider text-muted-foreground print:border-gray-300 print:text-gray-500">
                              <th className="pb-2 font-semibold">Medication</th>
                              <th className="pb-2 font-semibold">Schedule</th>
                            </tr>
                          </thead>
                          <tbody>
                            {meds.map((m, i) => (
                              <tr key={i} className="border-b border-border/50 print:border-gray-200">
                                <td className="py-2 font-medium text-foreground print:text-black">
                                  {m.name}
                                </td>
                                <td className="py-2 text-muted-foreground print:text-gray-600">
                                  {m.times.length ? m.times.join(", ") : "As needed"}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </Section>
                    )}

                    {/* Clinical note (short AI takeaway) */}
                    {highlight && (
                      <Section title="Clinical Note">
                        <div
                          className="rounded-lg border-l-4 border-teal-500 bg-teal-50 p-3.5"
                          style={{ printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }}
                        >
                          <p className="text-sm leading-relaxed text-gray-700">{highlight}</p>
                        </div>
                      </Section>
                    )}

                    {/* Signature + disclaimer */}
                    <div className="grid gap-6 border-t border-border pt-5 sm:grid-cols-2 print:border-gray-300">
                      <div>
                        <div className="h-10 border-b border-dashed border-muted-foreground/40 print:border-gray-400" />
                        <p className="mt-1 text-[11px] text-muted-foreground print:text-gray-500">
                          Reviewing clinician — signature &amp; date
                        </p>
                      </div>
                      <p className="text-[10px] leading-relaxed text-muted-foreground/70 print:text-gray-400">
                        This is an AI-assisted summary generated by SMD Guardian from device
                        telemetry, not a medical diagnosis. All clinical decisions rest with the
                        attending doctor.
                      </p>
                    </div>
                  </div>
                );
              })()}
          </div>
        </div>,
          document.body,
        )}
    </>
  );
}

function toneFor(pct: number) {
  return pct >= 85 ? "#0d9488" : pct >= 60 ? "#f59e0b" : "#ef4444";
}

function verdictFor(pct: number): { label: string; line: string; color: string } {
  if (pct >= 85)
    return {
      label: "On track",
      line: "Doses are being taken reliably across the monitoring period.",
      color: "#0d9488",
    };
  if (pct >= 60)
    return {
      label: "Needs attention",
      line: "Adherence is moderate — a number of doses are being missed.",
      color: "#f59e0b",
    };
  return {
    label: "At risk",
    line: "Adherence is low — several doses are being missed; review advised.",
    color: "#ef4444",
  };
}

/** First couple of sentences of the most useful AI section — keeps it short. */
function pickHighlight(sections: Record<string, string>): string | null {
  const raw =
    sections.recommendations ||
    sections.anomalies ||
    sections.adherence_summary ||
    sections.patient_overview;
  if (!raw) return null;
  const trimmed = raw.split(/(?<=[.!?])\s+/).slice(0, 2).join(" ").trim();
  return trimmed.length > 240 ? `${trimmed.slice(0, 237)}…` : trimmed;
}

function Donut({ pct }: { pct: number }) {
  const color = toneFor(pct);
  return (
    <div
      className="relative h-36 w-36 shrink-0 rounded-full"
      style={{
        background: `conic-gradient(${color} ${Math.max(0, Math.min(100, pct)) * 3.6}deg, #e5e7eb 0deg)`,
        printColorAdjust: "exact",
        WebkitPrintColorAdjust: "exact",
      }}
    >
      <div className="absolute inset-[14px] flex flex-col items-center justify-center rounded-full bg-card print:bg-white">
        <span className="font-display text-3xl font-extrabold" style={{ color }}>
          {pct}%
        </span>
        <span className="text-[9px] uppercase tracking-[0.2em] text-muted-foreground print:text-gray-500">
          Adherence
        </span>
      </div>
    </div>
  );
}

function Chip({ value, label, color }: { value: string; label: string; color: string }) {
  return (
    <div className="rounded-lg border border-border bg-muted/30 p-2.5 text-center print:border-gray-300 print:bg-gray-50">
      <div className="font-display text-xl font-bold" style={{ color }}>
        {value}
      </div>
      <div className="text-[9px] uppercase tracking-[0.18em] text-muted-foreground print:text-gray-500">
        {label}
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="break-inside-avoid">
      <h3 className="mb-3 border-l-2 border-primary pl-2 font-display text-sm font-bold uppercase tracking-wider text-primary print:border-teal-700 print:text-teal-700">
        {title}
      </h3>
      {children}
    </section>
  );
}

function InfoBlock({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border p-4 print:border-gray-300">
      <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground print:text-gray-500">
        {title}
      </p>
      <div className="space-y-1">{children}</div>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3 text-sm">
      <span className="shrink-0 text-muted-foreground print:text-gray-500">{label}</span>
      <span className="text-right font-medium text-foreground print:text-black">{value}</span>
    </div>
  );
}

function Bar({ label, pct }: { label: string; pct: number }) {
  const color = toneFor(pct);
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between text-xs">
        <span className="text-muted-foreground print:text-gray-600">{label}</span>
        <span className="font-semibold" style={{ color }}>
          {pct}%
        </span>
      </div>
      <div
        className="h-2.5 overflow-hidden rounded-full bg-gray-200"
        style={{ printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }}
      >
        <div
          className="h-full rounded-full"
          style={{
            width: `${Math.max(0, Math.min(100, pct))}%`,
            background: color,
            printColorAdjust: "exact",
            WebkitPrintColorAdjust: "exact",
          }}
        />
      </div>
    </div>
  );
}
