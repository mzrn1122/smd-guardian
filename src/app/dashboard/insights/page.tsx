import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { LiveRefresh } from "@/components/dashboard/live-refresh";
import { SectionHeading } from "@/components/dashboard/section-heading";
import {
  AdherenceRing,
  MeterBar,
} from "@/components/dashboard/insight-visuals";
import {
  CheckCircle2,
  AlertCircle,
  XCircle,
  SkipForward,
  Wrench,
  Download,
  Scan,
  Activity as ActivityIcon,
  Wifi,
  WifiOff,
  BatteryMedium,
  Cpu,
  Signal,
  PackageOpen,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";

export const dynamic = "force-dynamic";

interface DoseEventRow {
  id: string;
  medication_id: string | null;
  event: "taken" | "missed" | "skipped";
  occurred_at: string;
  scheduled_for: string;
  verified_face: boolean;
  verified_ir: boolean;
  verified_load: boolean;
  confidence: number | null;
  remaining_stock: number | null;
}

interface HwError {
  id: string;
  severity: "info" | "warning" | "error" | "critical" | null;
  code: string | null;
  message: string | null;
  resolved: boolean;
  occurred_at: string;
}

function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-MY", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}
function fmtDateTime(iso: string) {
  return new Date(iso).toLocaleString("en-MY", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}
function rssiLabel(dbm: number | null) {
  if (dbm == null) return "Wi-Fi RSSI";
  if (dbm >= -50) return "Excellent signal";
  if (dbm >= -60) return "Very good signal";
  if (dbm >= -70) return "Good signal";
  if (dbm >= -80) return "Weak signal";
  return "Very weak signal";
}
function relative(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}
function pct(n: number, d: number) {
  return d === 0 ? 0 : Math.round((n / d) * 100);
}

export default async function InsightsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: patient } = await supabase
    .from("patients")
    .select("id, full_name")
    .eq("caregiver_id", user!.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .single();

  let device: {
    device_id: string;
    status: string;
    battery: number | null;
    rssi: number | null;
    firmware_version: string | null;
    last_heartbeat: string | null;
  } | null = null;
  let events: DoseEventRow[] = [];
  let errors: HwError[] = [];
  let medNames: Record<string, string> = {};
  let inventory: { virtual_stock: number; refill_threshold: number } | null =
    null;

  if (patient) {
    const { data: dev } = await supabase
      .from("devices")
      .select("device_id, status, battery, rssi, firmware_version, last_heartbeat")
      .eq("patient_id", patient.id)
      .order("last_heartbeat", { ascending: false, nullsFirst: false })
      .limit(1)
      .single();
    device = dev;

    // Pull a wider window for metrics; the timeline renders the latest slice.
    const { data: evs } = await supabase
      .from("dose_events")
      .select(
        "id, medication_id, event, occurred_at, scheduled_for, verified_face, verified_ir, verified_load, confidence, remaining_stock",
      )
      .eq("patient_id", patient.id)
      .order("occurred_at", { ascending: false })
      .limit(60);
    events = (evs as DoseEventRow[]) ?? [];

    const { data: meds } = await supabase
      .from("medications")
      .select("id, name")
      .eq("patient_id", patient.id);
    medNames = Object.fromEntries((meds ?? []).map((m) => [m.id, m.name]));

    const { data: inv } = await supabase
      .from("inventory")
      .select("virtual_stock, refill_threshold")
      .eq("patient_id", patient.id)
      .single();
    inventory = inv;

    if (device?.device_id) {
      const { data: errs } = await supabase
        .from("hardware_errors")
        .select("id, severity, code, message, resolved, occurred_at")
        .eq("device_id", device.device_id)
        .order("occurred_at", { ascending: false })
        .limit(8);
      errors = (errs as HwError[]) ?? [];
    }
  }

  const timeline = events.slice(0, 15);
  const latest = events[0] ?? null;
  const heartbeatStale = device?.last_heartbeat
    ? Date.now() - new Date(device.last_heartbeat).getTime() > 120_000
    : true;
  const online = device?.status === "online" && !heartbeatStale;

  const activeErrors = errors.filter((e) => !e.resolved);
  const lowStock =
    inventory && inventory.virtual_stock <= inventory.refill_threshold;

  // ── Compliance metrics over the fetched window ──
  const total = events.length;
  const takenEvents = events.filter((e) => e.event === "taken");
  const takenCount = takenEvents.length;
  const missedCount = events.filter((e) => e.event === "missed").length;
  const skippedCount = events.filter((e) => e.event === "skipped").length;
  const adherence = pct(takenCount, total);
  const onTimeCount = takenEvents.filter((e) => {
    const delta = Math.abs(
      new Date(e.occurred_at).getTime() -
        new Date(e.scheduled_for).getTime(),
    );
    return delta <= 30 * 60_000;
  }).length;
  const faceRate = pct(events.filter((e) => e.verified_face).length, total);
  const irRate = pct(events.filter((e) => e.verified_ir).length, total);
  const loadRate = pct(events.filter((e) => e.verified_load).length, total);

  // ── Hero dose status ──
  const heroMap = {
    taken: {
      icon: CheckCircle2,
      label: "Dose Completed",
      tone: "text-primary border-primary",
      glow: "bg-primary/20",
    },
    missed: {
      icon: XCircle,
      label: "Dose Missed",
      tone: "text-destructive border-destructive",
      glow: "bg-destructive/20",
    },
    skipped: {
      icon: SkipForward,
      label: "Dose Skipped",
      tone: "text-amber-500 border-amber-500",
      glow: "bg-amber-500/20",
    },
  } as const;
  const hero = latest ? heroMap[latest.event] : null;
  const HeroIcon = hero?.icon ?? CheckCircle2;

  return (
    <div className="space-y-6 animate-fade-up">
      <LiveRefresh intervalMs={15_000} />

      {/* ── Command header ── */}
      <header className="surface hud-frame scan-frame relative overflow-hidden rounded-2xl p-6 sm:p-8">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-transparent" />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="terminal mb-2 flex items-center gap-2 text-[10px] uppercase tracking-[0.35em] text-primary">
              <span className={online ? "pulse-dot" : "inline-block h-2 w-2 rounded-full bg-muted-foreground"} />
              {online ? "Telemetry Streaming" : "Telemetry · Last Known"}
            </p>
            <h1 className="aurora-text font-display text-4xl font-extrabold tracking-tight">
              Patient Insights
            </h1>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Live device telemetry &amp; compliance intelligence
              {patient ? ` · ${patient.full_name}` : ""}
            </p>
          </div>
          <Button asChild variant="outline" className="group gap-2">
            <a href="/api/insights/export" download>
              <Download className="h-4 w-4 transition-transform group-hover:translate-y-0.5" />
              Doctor Export (30 Days)
            </a>
          </Button>
        </div>
      </header>

      {/* ── 01 · Compliance overview ── */}
      <section className="space-y-3">
        <SectionHeading
          index="01"
          title="Compliance Overview"
          hint={`last ${total} events`}
        />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="surface hud-frame relative flex flex-col items-center justify-center overflow-hidden rounded-2xl p-8">
          <AdherenceRing value={adherence} />
          <p className="terminal mt-5 text-center text-[11px] text-muted-foreground">
            {takenCount}/{total || 0} doses confirmed · last {total} events
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4 lg:col-span-2 lg:grid-cols-4">
          <MetricTile
            icon={CheckCircle2}
            label="Taken"
            value={takenCount}
            tone="text-primary"
          />
          <MetricTile
            icon={XCircle}
            label="Missed"
            value={missedCount}
            tone="text-destructive"
          />
          <MetricTile
            icon={SkipForward}
            label="Skipped"
            value={skippedCount}
            tone="text-amber-500"
          />
          <MetricTile
            icon={ShieldCheck}
            label="On-Time"
            value={onTimeCount}
            tone="text-primary"
          />

          <div className="surface hud-frame col-span-2 space-y-3 rounded-xl p-5 lg:col-span-4">
            <p className="terminal flex items-center gap-2 text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
              <Scan className="h-3.5 w-3.5 text-primary" />
              Sensor-Fusion Verification
            </p>
            <MeterBar
              label="Face ID"
              value={faceRate}
              count={`${events.filter((e) => e.verified_face).length}/${total}`}
            />
            <MeterBar
              label="IR Drop"
              value={irRate}
              count={`${events.filter((e) => e.verified_ir).length}/${total}`}
            />
            <MeterBar
              label="Load Cell"
              value={loadRate}
              count={`${events.filter((e) => e.verified_load).length}/${total}`}
            />
          </div>
        </div>
      </div>
      </section>

      {/* ── 02 · Device telemetry strip ── */}
      <section className="space-y-3">
        <SectionHeading index="02" title="Device Telemetry" />
      <div className="surface hud-frame rounded-2xl p-5">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <Telemetry
            icon={online ? Wifi : WifiOff}
            label="Connection"
            value={device ? (online ? "Online" : "Offline") : "No device"}
            tone={online ? "text-primary" : "text-muted-foreground"}
            sub={
              device?.last_heartbeat
                ? `Seen ${relative(device.last_heartbeat)}`
                : "Awaiting pairing"
            }
          />
          <Telemetry
            icon={BatteryMedium}
            label="Battery"
            value={device?.battery != null ? `${device.battery}%` : "—"}
            tone={
              device?.battery != null && device.battery < 20
                ? "text-destructive"
                : "text-foreground"
            }
            sub="Dispenser unit"
            bar={device?.battery ?? null}
          />
          <Telemetry
            icon={Signal}
            label="Signal"
            value={device?.rssi != null ? `${device.rssi} dBm` : "—"}
            tone={
              device?.rssi == null
                ? "text-muted-foreground"
                : device.rssi >= -60
                  ? "text-primary"
                  : device.rssi >= -70
                    ? "text-foreground"
                    : "text-destructive"
            }
            sub={rssiLabel(device?.rssi ?? null)}
          />
          <Telemetry
            icon={Cpu}
            label="Firmware"
            value={device?.firmware_version ?? "—"}
            tone="text-foreground"
            sub={device?.device_id ?? "Unregistered"}
          />
        </div>
      </div>
      </section>

      {/* ── 03 · Latest dose + alerts ── */}
      <section className="space-y-3">
        <SectionHeading index="03" title="Latest Dose & Alerts" />
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Latest dose status */}
        <div className="surface hud-frame scan-frame relative overflow-hidden rounded-2xl lg:col-span-2">
          <div className="flex flex-col items-center px-6 py-10">
            {latest && hero ? (
              <>
                <div className="relative">
                  <span
                    className={`absolute inset-0 rounded-full ${hero.glow} animate-pulse-glow`}
                  />
                  <span className="absolute inset-0 rounded-full border border-primary/30 animate-ring-expand" />
                  <div
                    className={`relative flex h-24 w-24 items-center justify-center rounded-full border-2 bg-card ${hero.tone}`}
                  >
                    <HeroIcon className="h-12 w-12" strokeWidth={1.5} />
                  </div>
                </div>
                <h2 className="mt-6 font-display text-4xl font-bold">
                  {hero.label}
                </h2>
                <p className="terminal mt-2 flex items-center gap-2 text-sm text-primary">
                  <span className="pulse-dot" />
                  {fmtDateTime(latest.occurred_at)}
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <VerifyChip ok={latest.verified_face} label="Face ID" />
                  <VerifyChip ok={latest.verified_ir} label="IR Drop" />
                  <VerifyChip ok={latest.verified_load} label="Load Cell" />
                  {latest.confidence != null && (
                    <span className="terminal rounded-full border border-primary/40 px-3 py-1 text-xs text-primary glow-text">
                      {Math.round(latest.confidence * 100)}% conf
                    </span>
                  )}
                </div>
                {latest.medication_id && medNames[latest.medication_id] && (
                  <p className="mt-4 text-xs text-muted-foreground">
                    {medNames[latest.medication_id]}
                  </p>
                )}
              </>
            ) : (
              <div className="py-6 text-center">
                <PackageOpen className="mx-auto mb-3 h-12 w-12 text-muted-foreground" />
                <h2 className="font-display text-2xl font-bold">
                  No dose events yet
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Telemetry will appear here once the dispenser reports its
                  first event.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* System alerts */}
        <div className="surface hud-frame rounded-2xl">
          <div className="flex items-center justify-between p-6 pb-3">
            <span className="flex items-center gap-2 font-display text-base font-semibold">
              <AlertCircle className="h-4 w-4 text-destructive" />
              System Alerts
            </span>
            <span
              className={`rounded px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                activeErrors.length || lowStock
                  ? "bg-destructive/10 text-destructive"
                  : "bg-primary/10 text-primary"
              }`}
            >
              {activeErrors.length + (lowStock ? 1 : 0)} Active
            </span>
          </div>
          <div className="space-y-3 p-6 pt-0">
            {lowStock && (
              <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3">
                <div className="mb-2 flex items-start gap-2">
                  <PackageOpen className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                  <p className="text-sm font-medium">Refill Required</p>
                </div>
                <p className="terminal text-xs leading-relaxed text-muted-foreground">
                  Virtual stock low: {inventory!.virtual_stock} doses remaining
                  (threshold {inventory!.refill_threshold}).
                </p>
              </div>
            )}

            {activeErrors.map((e) => (
              <div
                key={e.id}
                className="rounded-lg border border-destructive/30 bg-destructive/5 p-3"
              >
                <div className="mb-2 flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                  <p className="text-sm font-medium">
                    {e.code ?? e.severity ?? "Hardware Alert"}
                  </p>
                </div>
                <p className="terminal text-xs leading-relaxed text-muted-foreground">
                  {e.message ?? "No detail reported."}
                </p>
                <p className="terminal mt-2 text-[10px] text-muted-foreground/70">
                  {fmtDateTime(e.occurred_at)}
                </p>
              </div>
            ))}

            {errors
              .filter((e) => e.resolved)
              .slice(0, 2)
              .map((e) => (
                <div
                  key={e.id}
                  className="rounded-lg border border-border bg-muted/30 p-3 opacity-60"
                >
                  <div className="mb-1 flex items-start gap-2">
                    <Wrench className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                    <p className="text-sm font-medium">
                      {e.code ?? "Resolved"}
                    </p>
                  </div>
                  <p className="terminal text-xs text-muted-foreground">
                    Resolved · {fmtDateTime(e.occurred_at)}
                  </p>
                </div>
              ))}

            {!activeErrors.length && !lowStock && (
              <div className="rounded-lg border border-primary/20 bg-primary/5 p-4 text-center">
                <CheckCircle2 className="mx-auto mb-2 h-6 w-6 text-primary" />
                <p className="text-sm font-medium">All systems nominal</p>
                <p className="terminal mt-1 text-xs text-muted-foreground">
                  No active hardware faults
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
      </section>

      {/* ── 04 · Activity log ── */}
      <section className="space-y-3">
        <SectionHeading index="04" title="Activity Log" hint="latest 15" />
      <div className="surface hud-frame rounded-2xl">
        <div className="flex items-center justify-between p-6 pb-3">
          <span className="flex items-center gap-2 font-display text-base font-semibold">
            <ActivityIcon className="h-4 w-4 text-primary" />
            Live Activity Timeline
          </span>
          <span className="terminal flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <span
              className={
                online
                  ? "pulse-dot"
                  : "inline-block h-2 w-2 rounded-full bg-muted-foreground"
              }
            />
            {online ? "Streaming" : "Last known"}
          </span>
        </div>
        <div className="p-6 pt-0">
          {timeline.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              No device activity recorded yet.
            </p>
          ) : (
            <div className="relative space-y-3 pl-6 before:absolute before:bottom-2 before:left-2 before:top-2 before:w-px before:bg-gradient-to-b before:from-primary/40 before:via-border before:to-transparent">
              {timeline.map((evt) => {
                const isTaken = evt.event === "taken";
                const title =
                  evt.event === "taken"
                    ? "Dose Confirmed"
                    : evt.event === "missed"
                      ? "Dose Missed"
                      : "Dose Skipped";
                const checks = [
                  evt.verified_face && "Face ID",
                  evt.verified_ir && "IR drop",
                  evt.verified_load && "Load cell",
                ].filter(Boolean);
                const detail =
                  checks.length > 0
                    ? `Verified via ${checks.join(", ")}${
                        evt.confidence != null
                          ? ` · ${Math.round(evt.confidence * 100)}% confidence`
                          : ""
                      }.`
                    : evt.event === "missed"
                      ? "No dispense detected within the scheduled window."
                      : "Manually skipped at the dispenser.";
                const medName = evt.medication_id
                  ? medNames[evt.medication_id]
                  : null;
                return (
                  <div key={evt.id} className="group relative">
                    <span
                      className={`absolute -left-[18px] top-3 h-3 w-3 rounded-full border-2 bg-card ${
                        isTaken
                          ? "border-primary shadow-[0_0_8px_hsl(var(--guardian-cyan))]"
                          : evt.event === "missed"
                            ? "border-destructive"
                            : "border-amber-500"
                      }`}
                    />
                    <div className="rounded-lg border border-border bg-muted/30 p-3 transition-colors hover:border-primary/30 hover:bg-muted/50">
                      <div className="mb-1 flex items-center justify-between">
                        <p
                          className={`flex items-center gap-2 text-sm font-medium ${
                            isTaken ? "text-primary" : ""
                          }`}
                        >
                          {evt.verified_face && <Scan className="h-3 w-3" />}
                          {title}
                          {medName && (
                            <span className="text-xs font-normal text-muted-foreground">
                              · {medName}
                            </span>
                          )}
                        </p>
                        <span
                          className="terminal text-[11px] text-muted-foreground"
                          title={fmtDateTime(evt.occurred_at)}
                        >
                          {fmtTime(evt.occurred_at)}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">{detail}</p>
                      {evt.remaining_stock != null && (
                        <p className="terminal mt-1 text-[10px] text-muted-foreground/70">
                          {evt.remaining_stock} doses remaining in unit
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
      </section>
    </div>
  );
}

function MetricTile({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: LucideIcon;
  label: string;
  value: number;
  tone: string;
}) {
  return (
    <div className="surface hud-frame relative overflow-hidden rounded-xl p-5">
      <Icon className={`h-5 w-5 ${tone}`} />
      <p className={`terminal mt-3 text-3xl font-bold ${tone}`}>
        {String(value).padStart(2, "0")}
      </p>
      <p className="terminal mt-0.5 text-[9px] uppercase tracking-[0.25em] text-muted-foreground">
        {label}
      </p>
    </div>
  );
}

function Telemetry({
  icon: Icon,
  label,
  value,
  sub,
  tone,
  bar,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  sub: string;
  tone: string;
  bar?: number | null;
}) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/5">
        <Icon className={`h-5 w-5 ${tone}`} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          {label}
        </p>
        <p className={`truncate text-sm font-bold ${tone}`}>{value}</p>
        {bar != null ? (
          <div className="mt-1 h-1 overflow-hidden rounded-full bg-muted">
            <div
              className={`h-full rounded-full ${
                bar < 20 ? "bg-destructive" : "bg-primary"
              }`}
              style={{ width: `${Math.max(0, Math.min(100, bar))}%` }}
            />
          </div>
        ) : (
          <p className="terminal truncate text-[10px] text-muted-foreground/70">
            {sub}
          </p>
        )}
      </div>
    </div>
  );
}

function VerifyChip({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span
      className={`terminal rounded-full border px-3 py-1 text-xs ${
        ok
          ? "border-primary/40 text-primary glow-text"
          : "border-border text-muted-foreground line-through opacity-60"
      }`}
    >
      {label}
    </span>
  );
}
