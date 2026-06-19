"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  X,
  CalendarPlus,
  CalendarClock,
  MapPin,
  StickyNote,
  Clock,
  Activity,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export interface AppointmentDraft {
  id?: string;
  title: string;
  scheduled_at: string;
  duration_minutes: number;
  location: string;
  notes: string;
  status: "scheduled" | "completed" | "cancelled" | "missed";
}

const EMPTY: AppointmentDraft = {
  title: "",
  scheduled_at: "",
  duration_minutes: 30,
  location: "",
  notes: "",
  status: "scheduled",
};

/** Convert an ISO timestamp to a `datetime-local` input value (local tz). */
function toLocalInput(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 16);
}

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

export function AppointmentFormModal({
  initial,
  onClose,
  onSaved,
}: {
  initial?: AppointmentDraft | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = Boolean(initial?.id);
  const [mounted, setMounted] = useState(false);
  const [form, setForm] = useState<AppointmentDraft>(
    initial
      ? { ...initial, scheduled_at: toLocalInput(initial.scheduled_at) }
      : EMPTY,
  );
  const [saving, setSaving] = useState(false);

  // Portal + body scroll lock + Escape-to-close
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

  const update = <K extends keyof AppointmentDraft>(
    k: K,
    v: AppointmentDraft[K],
  ) => setForm((p) => ({ ...p, [k]: v }));

  const submit = async () => {
    if (!form.title.trim() || !form.scheduled_at) {
      toast.error("Title and date/time are required");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        scheduled_at: new Date(form.scheduled_at).toISOString(),
        duration_minutes: Number(form.duration_minutes) || 30,
        location: form.location.trim() || null,
        notes: form.notes.trim() || null,
        status: form.status,
      };
      const res = await fetch(
        isEdit ? `/api/appointments/${initial!.id}` : "/api/appointments",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? "Failed to save appointment");
      }
      toast.success(isEdit ? "Appointment updated" : "Appointment created");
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
                <CalendarPlus className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h2 className="font-display text-xl font-bold text-foreground">
                  {isEdit ? "Edit Appointment" : "New Appointment"}
                </h2>
                <p className="terminal text-[11px] text-muted-foreground">
                  {isEdit
                    ? "Update the clinical visit details"
                    : "Schedule a clinical visit or follow-up"}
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
          <div className="space-y-2">
            <FieldLabel icon={Activity} required>
              Title
            </FieldLabel>
            <Input
              autoFocus
              value={form.title}
              onChange={(e) => update("title", e.target.value)}
              placeholder="e.g. Cardiology Consult"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <FieldLabel icon={CalendarClock} required>
                Date &amp; Time
              </FieldLabel>
              <Input
                type="datetime-local"
                value={form.scheduled_at}
                onChange={(e) => update("scheduled_at", e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <FieldLabel icon={Clock}>Duration (min)</FieldLabel>
              <Input
                type="number"
                min={1}
                value={form.duration_minutes}
                onChange={(e) =>
                  update("duration_minutes", parseInt(e.target.value) || 30)
                }
              />
            </div>
          </div>

          <div className="space-y-2">
            <FieldLabel icon={MapPin}>Location</FieldLabel>
            <Input
              value={form.location}
              onChange={(e) => update("location", e.target.value)}
              placeholder="e.g. Klinik Mediviron, KL"
            />
          </div>

          <div className="space-y-2">
            <FieldLabel icon={StickyNote}>Notes</FieldLabel>
            <textarea
              value={form.notes}
              onChange={(e) => update("notes", e.target.value)}
              rows={3}
              placeholder="Optional notes for this visit"
              className="flex w-full rounded-lg border border-input bg-background/40 px-3 py-2 text-sm resize-none placeholder:text-muted-foreground/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 ring-offset-background transition-all"
            />
          </div>

          {isEdit && (
            <div className="space-y-2">
              <FieldLabel icon={Activity}>Status</FieldLabel>
              <select
                value={form.status}
                onChange={(e) =>
                  update("status", e.target.value as AppointmentDraft["status"])
                }
                className="flex h-11 w-full rounded-lg border border-input bg-background/40 px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="scheduled">Scheduled</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
                <option value="missed">Missed</option>
              </select>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-3 px-6 py-4 border-t border-border bg-muted/30">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={saving} className="gap-2">
            <CalendarPlus className="h-4 w-4" />
            {saving ? "Saving…" : isEdit ? "Save Changes" : "Create Appointment"}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
