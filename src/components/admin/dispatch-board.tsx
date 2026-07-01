"use client";

import { useMemo, useState } from "react";
import {
  Wrench,
  HeartHandshake,
  MapPin,
  Star,
  Phone,
  Navigation,
  Clock,
  X,
  CheckCircle2,
  Zap,
} from "lucide-react";
import {
  TECHNICIANS,
  rankForDispatch,
  STATUS_LABEL,
  type Technician,
  type TechStatus,
} from "@/lib/admin/technicians";
import { SeverityBadge, formatWhen } from "@/components/admin/fleet-ui";

interface Fault {
  id: string;
  device_id: string;
  message: string | null;
  code: string | null;
  severity: string | null;
  occurred_at: string | null;
}

const roleIcon = (r: Technician["role"]) =>
  r === "technician" ? Wrench : HeartHandshake;

const statusTone: Record<TechStatus, string> = {
  available: "text-emerald-500 border-emerald-500/30 bg-emerald-500/5",
  on_job: "text-amber-500 border-amber-500/30 bg-amber-500/5",
  off_duty: "text-muted-foreground border-border bg-muted/30",
};

function initials(name: string) {
  return name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("");
}

// Realistic faults for demoing the dispatch flow when no live fault exists.
const DEMO_FAULTS: Omit<Fault, "id" | "occurred_at">[] = [
  {
    device_id: "SMD-PICO-014",
    message: "Carousel jam — no pill reached the cup after auto-retry.",
    code: "DOSE_NOT_DELIVERED",
    severity: "error",
  },
  {
    device_id: "SMD-PICO-022",
    message: "Load-cell reading drifted beyond calibration bounds.",
    code: "LOADCELL_DRIFT",
    severity: "warning",
  },
  {
    device_id: "SMD-PICO-031",
    message: "HuskyLens camera not responding on the I2C bus.",
    code: "CAMERA_OFFLINE",
    severity: "critical",
  },
  {
    device_id: "SMD-PICO-007",
    message: "Carousel exhausted — reload required.",
    code: "CAROUSEL_EMPTY",
    severity: "warning",
  },
  {
    device_id: "SMD-PICO-018",
    message: "RTC lost time — clock resync failed.",
    code: "RTC_FAULT",
    severity: "warning",
  },
];

export function DispatchBoard({ faults: initialFaults }: { faults: Fault[] }) {
  const [faults, setFaults] = useState<Fault[]>(initialFaults);
  // faultId -> technicianId
  const [assignments, setAssignments] = useState<Record<string, string>>({});

  const simulateFault = () => {
    const t = DEMO_FAULTS[Math.floor(Math.random() * DEMO_FAULTS.length)];
    setFaults((f) => [
      { ...t, id: `demo-${Date.now()}`, occurred_at: new Date().toISOString() },
      ...f,
    ]);
  };

  const resolveFault = (faultId: string) => {
    setFaults((f) => f.filter((x) => x.id !== faultId));
    setAssignments((a) => {
      const n = { ...a };
      delete n[faultId];
      return n;
    });
  };

  const ranked = useMemo(() => rankForDispatch(TECHNICIANS), []);
  const assignedTechIds = useMemo(
    () => new Set(Object.values(assignments)),
    [assignments],
  );

  const techById = (id: string) => TECHNICIANS.find((t) => t.id === id);
  const faultForTech = (techId: string) =>
    Object.entries(assignments).find(([, tid]) => tid === techId)?.[0];

  const dispatchNearest = (faultId: string) => {
    const pick = ranked.find(
      (t) => t.status === "available" && !assignedTechIds.has(t.id),
    );
    if (pick) setAssignments((a) => ({ ...a, [faultId]: pick.id }));
  };
  const assignTo = (faultId: string, techId: string) => {
    if (!techId) return;
    setAssignments((a) => ({ ...a, [faultId]: techId }));
  };
  const recall = (faultId: string) =>
    setAssignments((a) => {
      const n = { ...a };
      delete n[faultId];
      return n;
    });

  const availableCount = TECHNICIANS.filter(
    (t) => t.status === "available" && !assignedTechIds.has(t.id),
  ).length;
  const dispatchedCount = Object.keys(assignments).length;

  return (
    <div className="space-y-6">
      {/* Summary strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Open Faults" value={faults.length} tone="text-amber-500" />
        <Stat label="Dispatched" value={dispatchedCount} tone="text-primary" />
        <Stat label="Available Now" value={availableCount} tone="text-emerald-500" />
        <Stat label="Network Size" value={TECHNICIANS.length} tone="text-foreground" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* ── Faults needing a responder ── */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-semibold uppercase tracking-[0.18em]">
              Needs Dispatch{" "}
              <span className="text-muted-foreground">({faults.length})</span>
            </h2>
            <button
              onClick={simulateFault}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/5 px-2.5 py-1.5 text-[11px] font-medium text-amber-500 hover:bg-amber-500/10 transition-colors"
            >
              <Zap className="h-3.5 w-3.5" />
              Simulate fault
            </button>
          </div>

          {faults.length === 0 ? (
            <div className="surface rounded-xl px-5 py-10 text-center text-sm text-muted-foreground">
              No open faults — nothing to dispatch. 🎉
              <br />
              <span className="text-xs">
                Hit{" "}
                <span className="text-amber-500 font-medium">Simulate fault</span>{" "}
                to see the dispatch flow.
              </span>
            </div>
          ) : (
            <ul className="space-y-3">
              {faults.map((f) => {
                const tech = assignments[f.id] ? techById(assignments[f.id]) : null;
                return (
                  <li key={f.id} className="surface rounded-xl p-4">
                    <div className="flex items-start gap-3">
                      <SeverityBadge severity={f.severity} />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm">
                          {f.message ?? f.code ?? "Unknown fault"}
                        </p>
                        <p className="terminal text-[11px] text-muted-foreground truncate">
                          {f.device_id}
                          {f.code ? ` · ${f.code}` : ""} ·{" "}
                          {formatWhen(f.occurred_at)}
                        </p>
                      </div>
                      <button
                        onClick={() => resolveFault(f.id)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-2.5 py-1.5 text-[11px] font-medium text-emerald-500 hover:bg-emerald-500/10 transition-colors"
                        title="Mark this fault resolved"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Resolve
                      </button>
                    </div>

                    {tech ? (
                      <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-primary/30 bg-primary/5 p-3">
                        <ResponderAvatar tech={tech} />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium">
                            {tech.name}{" "}
                            <span className="terminal text-[10px] uppercase tracking-wider text-primary">
                              en route
                            </span>
                          </p>
                          <p className="terminal text-[11px] text-muted-foreground">
                            ETA {tech.etaMin} min · {tech.distanceKm} km ·{" "}
                            {tech.area}
                          </p>
                        </div>
                        <a
                          href={`tel:${tech.phone.replace(/\s/g, "")}`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-[11px] hover:bg-muted/60"
                        >
                          <Phone className="h-3.5 w-3.5" />
                          Call
                        </a>
                        <button
                          onClick={() => recall(f.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-[11px] text-muted-foreground hover:text-destructive hover:border-destructive/40"
                        >
                          <X className="h-3.5 w-3.5" />
                          Recall
                        </button>
                      </div>
                    ) : (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <button
                          onClick={() => dispatchNearest(f.id)}
                          disabled={availableCount === 0}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/10 px-3 py-1.5 text-[11px] font-medium text-primary hover:bg-primary/20 disabled:opacity-40"
                        >
                          <Navigation className="h-3.5 w-3.5" />
                          Dispatch nearest
                        </button>
                        <select
                          defaultValue=""
                          onChange={(e) => assignTo(f.id, e.target.value)}
                          className="h-8 rounded-lg border border-input bg-background/40 px-2 text-[11px] focus:outline-none focus:ring-1 focus:ring-ring"
                        >
                          <option value="" disabled>
                            Assign specific…
                          </option>
                          {ranked.map((t) => (
                            <option
                              key={t.id}
                              value={t.id}
                              disabled={
                                t.status !== "available" ||
                                assignedTechIds.has(t.id)
                              }
                            >
                              {t.name} · {t.distanceKm} km ·{" "}
                              {STATUS_LABEL[t.status]}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* ── Responder roster ── */}
        <section className="space-y-3">
          <h2 className="font-display text-sm font-semibold uppercase tracking-[0.18em]">
            Partner Network{" "}
            <span className="text-muted-foreground">({TECHNICIANS.length})</span>
          </h2>
          <p className="terminal text-[10px] uppercase tracking-wider text-muted-foreground/70">
            Ranked by availability, then distance from the device
          </p>

          <ul className="space-y-2.5">
            {ranked.map((t) => {
              const enRouteFault = faultForTech(t.id);
              const effectiveStatus: TechStatus = enRouteFault
                ? "on_job"
                : t.status;
              return (
                <li key={t.id} className="surface rounded-xl p-3.5">
                  <div className="flex items-start gap-3">
                    <ResponderAvatar tech={t} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold truncate">{t.name}</p>
                        <span
                          className={`terminal rounded border px-1.5 py-0.5 text-[9px] uppercase tracking-wider ${statusTone[effectiveStatus]}`}
                        >
                          {enRouteFault
                            ? "En route"
                            : STATUS_LABEL[effectiveStatus]}
                        </span>
                      </div>
                      <p className="terminal text-[11px] text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-0.5">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {t.area} · {t.distanceKm} km
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {t.etaMin} min
                        </span>
                        <span className="inline-flex items-center gap-1 text-amber-500">
                          <Star className="h-3 w-3 fill-current" />
                          {t.rating.toFixed(1)}
                        </span>
                        <span>{t.jobs} jobs</span>
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {t.skills.map((s) => (
                          <span
                            key={s}
                            className="terminal rounded border border-border bg-muted/40 px-1.5 py-0.5 text-[9px] text-muted-foreground"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}

function ResponderAvatar({ tech }: { tech: Technician }) {
  const Icon = roleIcon(tech.role);
  return (
    <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-muted/40 font-display text-sm font-bold">
      {initials(tech.name)}
      <span
        className={`absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full border border-background ${
          tech.role === "technician"
            ? "bg-primary/20 text-primary"
            : "bg-emerald-500/20 text-emerald-500"
        }`}
        title={tech.role === "technician" ? "Certified technician" : "Community volunteer"}
      >
        <Icon className="h-2.5 w-2.5" />
      </span>
    </div>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: string;
}) {
  return (
    <div className="surface rounded-xl px-4 py-3">
      <p className={`font-display text-2xl font-bold ${tone}`}>{value}</p>
      <p className="terminal mt-0.5 text-[9px] uppercase tracking-[0.2em] text-muted-foreground">
        {label}
      </p>
    </div>
  );
}
