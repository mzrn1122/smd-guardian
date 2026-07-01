"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  X,
  Pill,
  Hash,
  Repeat,
  Clock,
  FileText,
  CalendarRange,
  Plus,
  Power,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TOTAL_SLOTS } from "@/models/medication";

type Frequency = "daily" | "twice_daily" | "weekly" | "as_needed";

export interface MedicationDraft {
  id?: string;
  name: string;
  dosage: string;
  frequency: Frequency;
  times: string[];
  slot_number: number | null;
  instructions: string;
  active: boolean;
  start_date: string;
  end_date: string | null;
}

const today = () => new Date().toISOString().slice(0, 10);

const EMPTY: MedicationDraft = {
  name: "",
  dosage: "",
  frequency: "daily",
  times: ["08:00"],
  slot_number: 1,
  instructions: "",
  active: true,
  start_date: today(),
  end_date: null,
};

function FieldLabel({
  icon: Icon,
  children,
  required,
}: {
  icon: LucideIcon;
  children: React.ReactNode;
  required?: boolean;
}) {
  return (
    <label className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
      <Icon className="h-3.5 w-3.5 text-primary/70" />
      {children}
      {required && <span className="text-primary">*</span>}
    </label>
  );
}

export function MedicationFormModal({
  initial,
  takenSlots = [],
  onClose,
  onSaved,
}: {
  initial?: MedicationDraft | null;
  /** Slots already assigned to OTHER medications — cannot be re-selected. */
  takenSlots?: number[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = Boolean(initial?.id);
  const [mounted, setMounted] = useState(false);
  const [form, setForm] = useState<MedicationDraft>(() => {
    if (initial) return initial;
    // New med: pre-select the lowest FREE slot so the default is never a
    // taken (disabled) one. null only if all slots are already assigned.
    const taken = new Set(takenSlots);
    let firstFree: number | null = null;
    for (let n = 1; n <= TOTAL_SLOTS; n++) {
      if (!taken.has(n)) {
        firstFree = n;
        break;
      }
    }
    return { ...EMPTY, slot_number: firstFree };
  });
  const [saving, setSaving] = useState(false);

  // Slots taken by other meds; the one this med already owns stays selectable.
  const takenSet = useMemo(() => new Set(takenSlots), [takenSlots]);
  const usedCount =
    takenSet.size +
    (form.slot_number != null && !takenSet.has(form.slot_number) ? 1 : 0);
  const freeSlots = TOTAL_SLOTS - usedCount;

  useEffect(() => {
    setMounted(true);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const update = <K extends keyof MedicationDraft>(
    k: K,
    v: MedicationDraft[K],
  ) => setForm((p) => ({ ...p, [k]: v }));

  const setTime = (idx: number, v: string) =>
    setForm((p) => ({
      ...p,
      times: p.times.map((t, i) => (i === idx ? v : t)),
    }));
  const addTime = () =>
    setForm((p) => ({ ...p, times: [...p.times, "12:00"] }));
  const removeTime = (idx: number) =>
    setForm((p) => ({ ...p, times: p.times.filter((_, i) => i !== idx) }));

  const submit = async () => {
    // Everything except Instructions (and End date) is required.
    if (!form.name.trim()) {
      toast.error("Medication name is required");
      return;
    }
    if (!form.dosage.trim()) {
      toast.error("Dosage is required");
      return;
    }
    if (form.slot_number == null) {
      toast.error("Please assign a dispenser slot");
      return;
    }
    if (
      form.frequency !== "as_needed" &&
      form.times.filter((t) => t.trim()).length === 0
    ) {
      toast.error("Add at least one schedule time");
      return;
    }
    if (!form.start_date) {
      toast.error("Start date is required");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        dosage: form.dosage.trim(),
        frequency: form.frequency,
        times: form.frequency === "as_needed" ? [] : form.times,
        slot_number: form.slot_number,
        instructions: form.instructions.trim() || undefined,
        active: form.active,
        start_date: form.start_date,
        end_date: form.end_date || null,
      };
      const res = await fetch(
        isEdit ? `/api/medications/${initial!.id}` : "/api/medications",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? "Failed to save medication");
      }
      toast.success(isEdit ? "Medication updated" : "Medication added");
      onSaved();
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  if (!mounted) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-fade-up"
      style={{ animationDuration: "0.2s" }}
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-primary/20 bg-card shadow-[0_24px_80px_-20px_hsl(var(--guardian-deep)/0.9)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Gradient header */}
        <div className="relative overflow-hidden border-b border-border px-6 py-5">
          <div className="absolute inset-0 bg-gradient-to-br from-primary/15 via-primary/5 to-transparent pointer-events-none" />
          <div className="relative flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-xl bg-primary/15 border border-primary/30 flex items-center justify-center shadow-[0_0_20px_-6px_hsl(var(--guardian-cyan)/0.7)]">
                <Pill className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h2 className="font-display text-xl font-bold text-foreground">
                  {isEdit ? "Edit Medication" : "Add Medication"}
                </h2>
                <p className="terminal text-[11px] text-muted-foreground">
                  Prescription schedule &amp; dispenser slot
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="h-8 w-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="px-6 py-6 space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <FieldLabel icon={Pill} required>
                Name
              </FieldLabel>
              <Input
                autoFocus
                value={form.name}
                onChange={(e) => update("name", e.target.value)}
                placeholder="e.g. Lisinopril"
              />
            </div>
            <div className="space-y-2">
              <FieldLabel icon={Hash} required>
                Dosage
              </FieldLabel>
              <Input
                value={form.dosage}
                onChange={(e) => update("dosage", e.target.value)}
                placeholder="e.g. 10mg"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <FieldLabel icon={Repeat} required>
                Frequency
              </FieldLabel>
              <select
                value={form.frequency}
                onChange={(e) =>
                  update("frequency", e.target.value as Frequency)
                }
                className="flex h-11 w-full rounded-lg border border-input bg-background/40 px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="daily">Daily</option>
                <option value="twice_daily">Twice daily</option>
                <option value="weekly">Weekly</option>
                <option value="as_needed">As needed</option>
              </select>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <FieldLabel icon={Hash} required>
                  Dispenser slot
                </FieldLabel>
                <span className="terminal text-[10px] uppercase tracking-wider text-primary">
                  {freeSlots}/{TOTAL_SLOTS} free
                </span>
              </div>
              <select
                value={form.slot_number ?? ""}
                onChange={(e) =>
                  update(
                    "slot_number",
                    e.target.value ? parseInt(e.target.value) : null,
                  )
                }
                className="flex h-11 w-full rounded-lg border border-input bg-background/40 px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">No slot</option>
                {Array.from({ length: TOTAL_SLOTS }, (_, i) => i + 1).map((n) => {
                  const taken = takenSet.has(n);
                  return (
                    <option key={n} value={n} disabled={taken}>
                      Slot {n}
                      {taken ? " — in use" : ""}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          {form.frequency !== "as_needed" && (
            <div className="space-y-2">
              <FieldLabel icon={Clock} required>
                Schedule times
              </FieldLabel>
              <div className="flex flex-wrap gap-2">
                {form.times.map((t, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-1 rounded-lg border border-border bg-muted/40 pl-2 pr-1 py-1"
                  >
                    <input
                      type="time"
                      value={t}
                      onChange={(e) => setTime(i, e.target.value)}
                      className="bg-transparent terminal text-sm focus:outline-none"
                    />
                    {form.times.length > 1 && (
                      <button
                        onClick={() => removeTime(i)}
                        className="text-muted-foreground hover:text-destructive"
                        aria-label="Remove time"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
                <button
                  onClick={addTime}
                  className="flex items-center gap-1 rounded-lg border border-dashed border-primary/40 px-3 py-1.5 text-xs text-primary hover:bg-primary/10 transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add time
                </button>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <FieldLabel icon={FileText}>Instructions</FieldLabel>
            <textarea
              value={form.instructions}
              onChange={(e) => update("instructions", e.target.value)}
              rows={2}
              placeholder="e.g. Take with food"
              className="flex w-full rounded-lg border border-input bg-background/40 px-3 py-2 text-sm resize-none placeholder:text-muted-foreground/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ring-offset-background transition-all"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <FieldLabel icon={CalendarRange} required>
                Start date
              </FieldLabel>
              <Input
                type="date"
                value={form.start_date}
                onChange={(e) => update("start_date", e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <FieldLabel icon={CalendarRange}>End date</FieldLabel>
              <Input
                type="date"
                value={form.end_date ?? ""}
                onChange={(e) => update("end_date", e.target.value || null)}
              />
            </div>
          </div>

          <button
            onClick={() => update("active", !form.active)}
            className="flex items-center gap-3 w-full rounded-lg border border-border bg-muted/30 px-4 py-3 hover:bg-muted/50 transition-colors"
          >
            <span
              className={`h-9 w-9 rounded-lg flex items-center justify-center ${
                form.active
                  ? "bg-primary/15 text-primary"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              <Power className="h-4 w-4" />
            </span>
            <span className="text-left">
              <span className="block text-sm font-medium">
                {form.active ? "Active" : "Inactive"}
              </span>
              <span className="block text-xs text-muted-foreground">
                {form.active
                  ? "Counted in adherence & dispensed"
                  : "Paused — not dispensed"}
              </span>
            </span>
            <span
              className={`ml-auto h-6 w-11 rounded-full p-0.5 transition-colors ${
                form.active ? "bg-primary" : "bg-muted-foreground/30"
              }`}
            >
              <span
                className={`block h-5 w-5 rounded-full bg-white transition-transform ${
                  form.active ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </span>
          </button>
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-3 px-6 py-4 border-t border-border bg-muted/30">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={saving} className="gap-2">
            <Pill className="h-4 w-4" />
            {saving ? "Saving…" : isEdit ? "Save Changes" : "Add Medication"}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
