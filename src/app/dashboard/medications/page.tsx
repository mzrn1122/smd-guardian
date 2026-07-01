"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Pill,
  Plus,
  Pencil,
  Trash2,
  Clock,
  Repeat,
  PillBottle,
  Info,
  Target,
  Package,
  ArrowRightCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { StatCounter } from "@/components/dashboard/stat-counter";
import { createClient } from "@/lib/supabase/client";
import {
  MedicationFormModal,
  type MedicationDraft,
} from "@/components/dashboard/medication-form-modal";
import { TOTAL_SLOTS } from "@/models/medication";

interface Medication {
  id: string;
  name: string;
  dosage: string | null;
  frequency: "daily" | "twice_daily" | "weekly" | "as_needed";
  times: string[] | null;
  slot_number: number | null;
  instructions: string | null;
  active: boolean;
  start_date: string;
  end_date: string | null;
}

const freqLabel: Record<Medication["frequency"], string> = {
  daily: "Daily",
  twice_daily: "Twice daily",
  weekly: "Weekly",
  as_needed: "As needed",
};

/** Minutes-from-now until an "HH:MM" clock time (next occurrence, today or tomorrow). */
function minutesUntil(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return Number.POSITIVE_INFINITY;
  const now = new Date();
  const t = new Date();
  t.setHours(h, m, 0, 0);
  if (t.getTime() <= now.getTime()) t.setDate(t.getDate() + 1);
  return Math.round((t.getTime() - now.getTime()) / 60000);
}

export default function MedicationsPage() {
  const [meds, setMeds] = useState<Medication[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MedicationDraft | null>(null);
  const [stock, setStock] = useState<number | null>(null);

  // Remaining doses for the refill estimate. Preference order:
  //   1. inventory.virtual_stock              (the maintained figure)
  //   2. latest dose_event.remaining_stock    (the device's physical count = 31 - slot)
  //   3. null → the render falls back to a full TOTAL_SLOTS (31) tray.
  const [stockEstimated, setStockEstimated] = useState(false);
  useEffect(() => {
    (async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;
      const { data: patient } = await supabase
        .from("patients")
        .select("id")
        .eq("caregiver_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .single();
      if (!patient) return;
      const { data: inv } = await supabase
        .from("inventory")
        .select("virtual_stock")
        .eq("patient_id", patient.id)
        .maybeSingle();
      if (inv?.virtual_stock != null) {
        setStock(inv.virtual_stock);
        setStockEstimated(false);
        return;
      }
      // Fall back to the last physical count the dispenser reported.
      const { data: lastDose } = await supabase
        .from("dose_events")
        .select("remaining_stock")
        .eq("patient_id", patient.id)
        .not("remaining_stock", "is", null)
        .order("occurred_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      setStock(lastDose?.remaining_stock ?? null);
      setStockEstimated(true);
    })();
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/medications");
      if (!res.ok) throw new Error("Failed to load medications");
      const json = await res.json();
      setMeds(json.medications ?? []);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Load failed");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (m: Medication) => {
    setEditing({
      id: m.id,
      name: m.name,
      dosage: m.dosage ?? "",
      frequency: m.frequency,
      times: m.times ?? [],
      slot_number: m.slot_number,
      instructions: m.instructions ?? "",
      active: m.active,
      start_date: m.start_date,
      end_date: m.end_date,
    });
    setModalOpen(true);
  };

  const remove = async (m: Medication) => {
    if (!confirm(`Delete "${m.name}"? This cannot be undone.`)) return;
    try {
      const res = await fetch(`/api/medications/${m.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete");
      toast.success("Medication deleted");
      setMeds((prev) => prev.filter((x) => x.id !== m.id));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Delete failed");
    }
  };

  const activeCount = meds.filter((m) => m.active).length;

  // Slots already assigned across the fleet → drives the "free" counter and the
  // duplicate-selection guard in the form. Decreases as each slot is claimed.
  const usedSlots = useMemo(
    () =>
      new Set(
        meds
          .map((m) => m.slot_number)
          .filter((s): s is number => s != null),
      ),
    [meds],
  );
  const freeSlots = TOTAL_SLOTS - usedSlots.size;

  // Slots unavailable to the med currently in the form: every assigned slot
  // EXCEPT the one this med already owns (so editing keeps its own slot).
  const takenSlots = useMemo(
    () =>
      meds
        .filter((m) => m.slot_number != null && m.id !== editing?.id)
        .map((m) => m.slot_number as number),
    [meds, editing],
  );

  // Which active dose comes next, across every medication.
  const nextDose = useMemo(() => {
    let best: { medId: string; time: string; mins: number } | null = null;
    for (const m of meds) {
      if (!m.active || m.frequency === "as_needed" || !m.times) continue;
      for (const time of m.times) {
        const mins = minutesUntil(time);
        if (!best || mins < best.mins) best = { medId: m.id, time, mins };
      }
    }
    return best;
  }, [meds]);

  // The medication the dispenser will release next (its slot is "current").
  const nextMed = useMemo(
    () => meds.find((m) => m.id === nextDose?.medId) ?? null,
    [meds, nextDose],
  );

  // Doses scheduled per day across active meds → drives the refill estimate.
  const dailyDoses = useMemo(
    () =>
      meds
        .filter((m) => m.active && m.frequency !== "as_needed")
        .reduce((sum, m) => sum + (m.times?.length ?? 0), 0),
    [meds],
  );
  // If we have no maintained/reported stock, assume a freshly loaded full tray
  // (TOTAL_SLOTS compartments, one dose each). Days left = remaining ÷ per-day.
  const effectiveStock = stock ?? TOTAL_SLOTS;
  const stockIsEstimate = stock == null || stockEstimated;
  const refillDays =
    dailyDoses > 0 ? Math.floor(effectiveStock / dailyDoses) : null;

  const nextLabel =
    nextDose == null
      ? "—"
      : nextDose.mins < 60
        ? `${nextDose.mins}m`
        : `${Math.floor(nextDose.mins / 60)}h ${nextDose.mins % 60}m`;

  return (
    <div className="space-y-8 animate-fade-up">
      {/* ── Command header ── */}
      <header className="surface hud-frame scan-frame relative overflow-hidden rounded-2xl p-6 sm:p-8">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-transparent" />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="terminal mb-2 flex items-center gap-2 text-[10px] uppercase tracking-[0.35em] text-primary">
              <span className="pulse-dot" />
              Medication Matrix
            </p>
            <h1 className="aurora-text font-display text-4xl font-extrabold tracking-tight">
              Medications
            </h1>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Prescription schedules &amp; dispenser slot assignments
            </p>
          </div>
          <Button className="group gap-2" onClick={openCreate}>
            <Plus className="h-4 w-4 transition-transform group-hover:rotate-90" />
            Add Medication
          </Button>
        </div>

        {/* Telemetry tiles */}
        <div className="relative mt-7 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <HudStat label="Total Meds">
            <StatCounter value={meds.length} pad={2} />
          </HudStat>
          <HudStat label="Active">
            <StatCounter value={activeCount} pad={2} />
          </HudStat>
          <HudStat label={`Slots Free / ${TOTAL_SLOTS}`}>
            <StatCounter value={freeSlots} pad={2} />
          </HudStat>
          <HudStat label="Next Dose" mono={false}>
            <span className="text-primary glow-text">
              {nextDose ? nextDose.time : "—"}
            </span>
          </HudStat>
          <HudStat label="In" mono={false}>
            <span className="text-primary glow-text">{nextLabel}</span>
          </HudStat>
        </div>

        {/* ── Dispense status ── */}
        <div className="relative mt-6 grid gap-3 sm:grid-cols-3">
          {/* Current dispense slot */}
          <DispenseCard
            icon={Target}
            label="Current Slot"
            value={
              nextMed?.slot_number != null
                ? `Slot ${nextMed.slot_number}`
                : "—"
            }
            hint={nextMed ? nextMed.name : "No medication loaded"}
            accent
          />
          {/* Upcoming dispense */}
          <DispenseCard
            icon={ArrowRightCircle}
            label="Upcoming Dispense"
            value={nextDose ? nextDose.time : "—"}
            hint={
              nextDose
                ? `${nextMed?.name ?? "Next dose"} · in ${nextLabel}`
                : "Nothing scheduled"
            }
          />
          {/* Refill countdown */}
          <DispenseCard
            icon={Package}
            label="Refill In"
            value={`${effectiveStock} doses`}
            hint={
              refillDays != null
                ? `≈ ${refillDays} day${refillDays === 1 ? "" : "s"} left${
                    stockIsEstimate ? " · est." : ""
                  }`
                : "Add a schedule to estimate"
            }
            warn={refillDays != null && refillDays <= 3}
          />
        </div>
      </header>

      {/* ── Body ── */}
      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="scan-frame h-56 rounded-xl border border-border bg-muted/20"
            />
          ))}
        </div>
      ) : meds.length === 0 ? (
        <EmptyState onCreate={openCreate} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {meds.map((med, i) => {
            const isNext = nextDose?.medId === med.id;
            return (
              <article
                key={med.id}
                className={`group surface hud-frame relative overflow-hidden rounded-xl transition-all hover:-translate-y-0.5 hover:border-primary/40 ${
                  med.active ? "" : "opacity-60"
                } ${isNext ? "ring-1 ring-primary/40" : ""}`}
              >
                {/* hover sheen */}
                <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-[hsl(var(--guardian-glow)/0.08)] to-transparent transition-transform duration-1000 group-hover:translate-x-full" />

                {/* top accent rail */}
                <div
                  className={`absolute inset-x-0 top-0 h-0.5 ${
                    med.active
                      ? "bg-gradient-to-r from-transparent via-primary to-transparent"
                      : "bg-muted-foreground/30"
                  }`}
                />

                {/* corner index */}
                <span className="terminal absolute right-3 top-3 text-[10px] tracking-widest text-muted-foreground/40">
                  {String(i + 1).padStart(2, "0")}
                </span>

                <div className="relative p-5">
                  <div className="flex items-start gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 shadow-[0_0_20px_-6px_hsl(var(--guardian-cyan)/0.6)]">
                      <Pill className="h-5 w-5 text-primary" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate font-display text-lg font-semibold leading-tight">
                        {med.name}
                      </h3>
                      <p className="terminal text-xs text-muted-foreground">
                        {med.dosage || "—"}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    {isNext && (
                      <span className="inline-flex items-center gap-1 rounded border border-primary/40 bg-primary/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-widest text-primary animate-pulse-glow">
                        <Target className="h-3 w-3" />
                        Next
                      </span>
                    )}
                    {med.slot_number != null && (
                      <span className="terminal rounded border border-primary/30 px-2 py-0.5 text-[10px] uppercase tracking-wider text-primary">
                        Slot {med.slot_number}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 rounded border border-border bg-muted/40 px-2 py-0.5 text-[10px] text-muted-foreground">
                      <Repeat className="h-3 w-3 text-primary/70" />
                      {freqLabel[med.frequency]}
                    </span>
                    {!med.active && (
                      <span className="rounded bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Paused
                      </span>
                    )}
                  </div>

                  {med.frequency !== "as_needed" &&
                    med.times &&
                    med.times.length > 0 && (
                      <div className="mt-4">
                        <p className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                          <Clock className="h-3 w-3" />
                          Schedule
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {med.times.map((t) => {
                            const hot = isNext && nextDose?.time === t;
                            return (
                              <span
                                key={t}
                                className={`terminal rounded px-2 py-1 text-xs ${
                                  hot
                                    ? "border border-primary/50 bg-primary/15 text-primary glow-text"
                                    : "border border-border bg-muted/60"
                                }`}
                              >
                                {t}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    )}

                  {med.instructions && (
                    <p className="mt-4 flex gap-2 rounded-md border-l-2 border-primary/40 bg-muted/30 py-2 pl-2.5 pr-2 text-xs italic text-muted-foreground">
                      <Info className="mt-0.5 h-3 w-3 shrink-0 text-primary/70" />
                      {med.instructions}
                    </p>
                  )}

                  <div className="mt-4 flex gap-2 border-t border-border/60 pt-3 opacity-0 transition-opacity group-hover:opacity-100">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1 gap-1"
                      onClick={() => openEdit(med)}
                    >
                      <Pencil className="h-3 w-3" />
                      Edit
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1 text-destructive hover:border-destructive/40 hover:bg-destructive/10"
                      onClick={() => remove(med)}
                      aria-label="Delete"
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <MedicationFormModal
          initial={editing}
          takenSlots={takenSlots}
          onClose={() => setModalOpen(false)}
          onSaved={load}
        />
      )}
    </div>
  );
}

function HudStat({
  label,
  children,
  mono = true,
}: {
  label: string;
  children: React.ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="rounded-lg border border-border/60 bg-card/40 px-4 py-3 backdrop-blur-sm">
      <div
        className={`text-2xl font-bold text-foreground ${
          mono ? "terminal" : "font-display"
        }`}
      >
        {children}
      </div>
      <div className="terminal mt-0.5 text-[9px] uppercase tracking-[0.25em] text-muted-foreground">
        {label}
      </div>
    </div>
  );
}

function DispenseCard({
  icon: Icon,
  label,
  value,
  hint,
  accent = false,
  warn = false,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  hint: string;
  accent?: boolean;
  warn?: boolean;
}) {
  const tone = warn ? "text-amber-500" : accent ? "text-primary" : "text-foreground";
  return (
    <div className="flex items-center gap-3 rounded-lg border border-border/60 bg-card/40 px-4 py-3 backdrop-blur-sm">
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
          warn ? "bg-amber-500/10" : "bg-primary/10"
        } ${tone}`}
      >
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <p className="terminal text-[9px] uppercase tracking-[0.25em] text-muted-foreground">
          {label}
        </p>
        <p className={`font-display text-lg font-bold leading-tight ${tone}`}>
          {value}
        </p>
        <p className="truncate text-[11px] text-muted-foreground">{hint}</p>
      </div>
    </div>
  );
}

function EmptyState({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="hud-frame relative overflow-hidden rounded-2xl border border-dashed border-border py-16 text-center">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10">
        <PillBottle className="h-7 w-7 text-primary" />
      </div>
      <h3 className="font-display text-lg font-semibold">No medications yet</h3>
      <p className="mb-5 mt-1 text-sm text-muted-foreground">
        Add a prescription to start tracking adherence.
      </p>
      <Button className="gap-2" onClick={onCreate}>
        <Plus className="h-4 w-4" />
        Add Medication
      </Button>
    </div>
  );
}
