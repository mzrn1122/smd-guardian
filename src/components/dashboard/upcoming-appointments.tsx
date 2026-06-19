"use client";

import { useCallback, useEffect, useState } from "react";
import { Calendar, Plus, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  AppointmentFormModal,
  type AppointmentDraft,
} from "@/components/dashboard/appointment-form-modal";

interface Appointment {
  id: string;
  title: string;
  scheduled_at: string;
  duration_minutes: number | null;
  location: string | null;
  notes: string | null;
  status: "scheduled" | "completed" | "cancelled" | "missed";
}

export function UpcomingAppointments({ patientId }: { patientId?: string }) {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AppointmentDraft | null>(null);

  const load = useCallback(async () => {
    const qs = patientId ? `?patientId=${patientId}` : "";
    try {
      const res = await fetch(`/api/appointments${qs}`);
      if (!res.ok) return;
      const json = await res.json();
      // Only show appointments that are actually upcoming: still "scheduled"
      // and dated in the future. Completed/cancelled/missed or past ones
      // belong in history, not on this card.
      const now = Date.now();
      const upcoming = ((json.appointments ?? []) as Appointment[])
        .filter(
          (a) =>
            a.status === "scheduled" &&
            new Date(a.scheduled_at).getTime() >= now,
        )
        .sort(
          (a, b) =>
            new Date(a.scheduled_at).getTime() -
            new Date(b.scheduled_at).getTime(),
        )
        .slice(0, 4);
      setAppointments(upcoming);
    } catch {
      /* dashboard widget — fail silently */
    }
  }, [patientId]);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (a: Appointment) => {
    setEditing({
      id: a.id,
      title: a.title,
      scheduled_at: a.scheduled_at,
      duration_minutes: a.duration_minutes ?? 30,
      location: a.location ?? "",
      notes: a.notes ?? "",
      status: a.status,
    });
    setModalOpen(true);
  };

  const remove = async (a: Appointment) => {
    if (!confirm(`Delete "${a.title}"?`)) return;
    try {
      const res = await fetch(`/api/appointments/${a.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete");
      toast.success("Appointment deleted");
      setAppointments((prev) => prev.filter((x) => x.id !== a.id));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Delete failed");
    }
  };

  return (
    <Card className="hud-frame">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 normal-case tracking-normal font-display text-base text-foreground">
            <Calendar className="h-4 w-4 text-primary" />
            Upcoming Appointments
          </CardTitle>
          <Button
            variant="outline"
            size="sm"
            className="gap-1"
            onClick={openCreate}
          >
            <Plus className="h-3 w-3" />
            Add
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {appointments.length === 0 ? (
          <p className="text-center text-sm text-muted-foreground py-6">
            No appointments scheduled yet
          </p>
        ) : (
          <div className="grid gap-2">
            {appointments.map((appt) => {
              const d = new Date(appt.scheduled_at);
              const dateStr = d.toLocaleDateString("en-MY", {
                year: "numeric",
                month: "short",
                day: "numeric",
              });
              const timeStr = d.toLocaleTimeString("en-MY", {
                hour: "2-digit",
                minute: "2-digit",
              });
              return (
                <div
                  key={appt.id}
                  className="p-3 rounded-lg border border-border bg-muted/30 hover:bg-muted/50 hover:-translate-y-0.5 transition-all duration-200 group"
                >
                  <div className="flex items-start justify-between mb-1.5">
                    <h3 className="font-medium text-sm">{appt.title}</h3>
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        className="p-1 hover:text-primary"
                        aria-label="Edit"
                        onClick={() => openEdit(appt)}
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        className="p-1 hover:text-destructive"
                        aria-label="Delete"
                        onClick={() => remove(appt)}
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                  <p className="terminal text-xs text-muted-foreground mb-2">
                    {dateStr} • {timeStr}
                  </p>
                  <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-primary/10 text-primary font-semibold">
                    {appt.status}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>

      {modalOpen && (
        <AppointmentFormModal
          initial={editing}
          onClose={() => setModalOpen(false)}
          onSaved={load}
        />
      )}
    </Card>
  );
}
