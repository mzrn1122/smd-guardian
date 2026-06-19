"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  MapPin,
  Pencil,
  Trash2,
  Clock,
  CalendarX2,
  Radar,
  History,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { StatCounter } from "@/components/dashboard/stat-counter";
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

const statusStyles: Record<
  string,
  { badge: string; bar: string; dot: string; ring: string }
> = {
  scheduled: {
    badge: "bg-primary/10 text-primary border-primary/30",
    bar: "bg-primary",
    dot: "bg-primary shadow-[0_0_10px_hsl(var(--guardian-cyan))]",
    ring: "ring-primary/40",
  },
  completed: {
    badge: "bg-emerald-500/10 text-emerald-500 border-emerald-500/30",
    bar: "bg-emerald-500",
    dot: "bg-emerald-500",
    ring: "ring-emerald-500/40",
  },
  cancelled: {
    badge: "bg-muted text-muted-foreground border-border",
    bar: "bg-muted-foreground/40",
    dot: "bg-muted-foreground/40",
    ring: "ring-border",
  },
  missed: {
    badge: "bg-destructive/10 text-destructive border-destructive/30",
    bar: "bg-destructive",
    dot: "bg-destructive shadow-[0_0_10px_hsl(var(--destructive))]",
    ring: "ring-destructive/40",
  },
};

/** Format an ms duration as a T-minus countdown string. */
function countdown(ms: number): string {
  if (ms <= 0) return "NOW";
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return d > 0
    ? `${d}d ${pad(h)}:${pad(m)}:${pad(sec)}`
    : `${pad(h)}:${pad(m)}:${pad(sec)}`;
}

export default function AppointmentsPage() {
  const [appts, setAppts] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AppointmentDraft | null>(null);
  const [nowTs, setNowTs] = useState(() => Date.now());

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/appointments");
      if (!res.ok) throw new Error("Failed to load appointments");
      const json = await res.json();
      setAppts(json.appointments ?? []);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Load failed");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Drive the live countdown.
  useEffect(() => {
    const id = setInterval(() => setNowTs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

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
      setAppts((prev) => prev.filter((x) => x.id !== a.id));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Delete failed");
    }
  };

  const { upcoming, history, nextAppt, completedCount } = useMemo(() => {
    const sorted = [...appts].sort(
      (a, b) =>
        new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime(),
    );
    const up = sorted.filter(
      (a) =>
        new Date(a.scheduled_at).getTime() >= nowTs && a.status === "scheduled",
    );
    const past = sorted
      .filter(
        (a) =>
          new Date(a.scheduled_at).getTime() < nowTs ||
          a.status !== "scheduled",
      )
      .reverse();
    return {
      upcoming: up,
      history: past,
      nextAppt: up[0] ?? null,
      completedCount: appts.filter((a) => a.status === "completed").length,
    };
  }, [appts, nowTs]);

  return (
    <div className="space-y-8 animate-fade-up">
      {/* ── Command header ── */}
      <header className="surface hud-frame scan-frame relative overflow-hidden rounded-2xl p-6 sm:p-8">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-transparent" />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="terminal mb-2 flex items-center gap-2 text-[10px] uppercase tracking-[0.35em] text-primary">
              <span className="pulse-dot" />
              Clinical Timeline
            </p>
            <h1 className="aurora-text font-display text-4xl font-extrabold tracking-tight">
              Appointments
            </h1>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Hospital visits, follow-ups &amp; clinical reviews
            </p>
          </div>
          <Button className="group gap-2" onClick={openCreate}>
            <Plus className="h-4 w-4 transition-transform group-hover:rotate-90" />
            New Appointment
          </Button>
        </div>

        <div className="relative mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <HudStat label="Total">
            <StatCounter value={appts.length} pad={2} />
          </HudStat>
          <HudStat label="Upcoming">
            <StatCounter value={upcoming.length} pad={2} />
          </HudStat>
          <HudStat label="Completed">
            <StatCounter value={completedCount} pad={2} />
          </HudStat>

          {/* Live next-visit beacon */}
          <div className="rounded-lg border border-primary/30 bg-primary/5 px-4 py-3">
            <div className="terminal flex items-center gap-1.5 text-xl font-bold text-primary glow-text">
              <Radar className="h-4 w-4 animate-spin [animation-duration:4s]" />
              {nextAppt
                ? countdown(new Date(nextAppt.scheduled_at).getTime() - nowTs)
                : "—"}
            </div>
            <div className="terminal mt-0.5 truncate text-[9px] uppercase tracking-[0.2em] text-muted-foreground">
              {nextAppt ? `Next · ${nextAppt.title}` : "No upcoming visits"}
            </div>
          </div>
        </div>
      </header>

      {/* ── Body ── */}
      {loading ? (
        <div className="grid gap-4">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="scan-frame h-28 rounded-xl border border-border bg-muted/20"
            />
          ))}
        </div>
      ) : appts.length === 0 ? (
        <EmptyState onCreate={openCreate} />
      ) : (
        <div className="space-y-8">
          {upcoming.length > 0 && (
            <Timeline
              title="Upcoming"
              icon={<Radar className="h-3.5 w-3.5" />}
              items={upcoming}
              nextId={nextAppt?.id}
              nowTs={nowTs}
              onEdit={openEdit}
              onRemove={remove}
            />
          )}
          {history.length > 0 && (
            <Timeline
              title="History"
              icon={<History className="h-3.5 w-3.5" />}
              items={history}
              nowTs={nowTs}
              dim
              onEdit={openEdit}
              onRemove={remove}
            />
          )}
        </div>
      )}

      {modalOpen && (
        <AppointmentFormModal
          initial={editing}
          onClose={() => setModalOpen(false)}
          onSaved={load}
        />
      )}
    </div>
  );
}

function Timeline({
  title,
  icon,
  items,
  nextId,
  nowTs,
  dim = false,
  onEdit,
  onRemove,
}: {
  title: string;
  icon: React.ReactNode;
  items: Appointment[];
  nextId?: string;
  nowTs: number;
  dim?: boolean;
  onEdit: (a: Appointment) => void;
  onRemove: (a: Appointment) => void;
}) {
  return (
    <section>
      <h2 className="terminal mb-4 flex items-center gap-2 text-[11px] uppercase tracking-[0.3em] text-muted-foreground">
        {icon}
        {title}
        <span className="text-primary">[{String(items.length).padStart(2, "0")}]</span>
      </h2>

      {/* The glowing spine */}
      <div className="relative space-y-4 pl-6 before:absolute before:bottom-2 before:left-[7px] before:top-2 before:w-px before:bg-gradient-to-b before:from-primary/40 before:via-border before:to-transparent">
        {items.map((a) => {
          const d = new Date(a.scheduled_at);
          const day = d.toLocaleDateString("en-MY", { day: "2-digit" });
          const month = d
            .toLocaleDateString("en-MY", { month: "short" })
            .toUpperCase();
          const weekday = d
            .toLocaleDateString("en-MY", { weekday: "short" })
            .toUpperCase();
          const timeStr = d.toLocaleTimeString("en-MY", {
            hour: "2-digit",
            minute: "2-digit",
          });
          const s = statusStyles[a.status] ?? statusStyles.scheduled;
          const isNext = a.id === nextId;
          const diff = d.getTime() - nowTs;

          return (
            <div key={a.id} className="relative">
              {/* node */}
              <span
                className={`absolute -left-[22px] top-6 h-3 w-3 rounded-full ring-4 ring-background ${s.dot} ${
                  isNext ? "animate-pulse-glow" : ""
                }`}
              />

              <article
                className={`group surface hud-frame relative flex items-stretch overflow-hidden rounded-xl transition-all hover:-translate-y-0.5 hover:border-primary/40 ${
                  dim ? "opacity-60 hover:opacity-100" : ""
                } ${isNext ? `ring-1 ${s.ring}` : ""}`}
              >
                {isNext && (
                  <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-[hsl(var(--guardian-glow)/0.08)] to-transparent transition-transform duration-1000 group-hover:translate-x-full" />
                )}
                <div className={`w-1 shrink-0 ${s.bar}`} />

                {/* date tile */}
                <div className="flex min-w-[88px] flex-col items-center justify-center border-r border-border bg-muted/30 px-5 py-4">
                  <span className="terminal text-2xl font-bold leading-none text-foreground">
                    {day}
                  </span>
                  <span className="mt-1 text-[10px] font-semibold tracking-[0.18em] text-primary">
                    {month}
                  </span>
                  <span className="terminal mt-0.5 text-[9px] tracking-widest text-muted-foreground">
                    {weekday}
                  </span>
                </div>

                {/* details */}
                <div className="min-w-0 flex-1 px-5 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="truncate font-display text-lg font-semibold">
                      {a.title}
                    </h3>
                    <div className="flex shrink-0 items-center gap-2">
                      {isNext && diff > 0 && (
                        <span className="terminal hidden rounded border border-primary/40 bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary sm:inline-block">
                          T- {countdown(diff)}
                        </span>
                      )}
                      <span
                        className={`rounded border px-2 py-1 text-[10px] font-semibold uppercase tracking-wider ${s.badge}`}
                      >
                        {a.status}
                      </span>
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span className="terminal flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {timeStr}
                      {a.duration_minutes ? ` · ${a.duration_minutes} min` : ""}
                    </span>
                    {a.location && (
                      <span className="flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        {a.location}
                      </span>
                    )}
                  </div>
                  {a.notes && (
                    <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">
                      {a.notes}
                    </p>
                  )}
                </div>

                {/* actions */}
                <div className="flex flex-col justify-center gap-1 pr-4 opacity-0 transition-opacity group-hover:opacity-100">
                  <button
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary"
                    aria-label="Edit"
                    onClick={() => onEdit(a)}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                    aria-label="Delete"
                    onClick={() => onRemove(a)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </article>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function HudStat({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-border/60 bg-card/40 px-4 py-3 backdrop-blur-sm">
      <div className="terminal text-2xl font-bold text-foreground">{children}</div>
      <div className="terminal mt-0.5 text-[9px] uppercase tracking-[0.25em] text-muted-foreground">
        {label}
      </div>
    </div>
  );
}

function EmptyState({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="hud-frame relative overflow-hidden rounded-2xl border border-dashed border-border py-16 text-center">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10">
        <CalendarX2 className="h-7 w-7 text-primary" />
      </div>
      <h3 className="font-display text-lg font-semibold">
        No appointments yet
      </h3>
      <p className="mb-5 mt-1 text-sm text-muted-foreground">
        Schedule the first clinical visit to start tracking follow-ups.
      </p>
      <Button className="gap-2" onClick={onCreate}>
        <Plus className="h-4 w-4" />
        New Appointment
      </Button>
    </div>
  );
}
