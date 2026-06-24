import { createClient } from "@/lib/supabase/server";
import { LiveRefresh } from "@/components/dashboard/live-refresh";
import { SectionHeading } from "@/components/dashboard/section-heading";
import {
  CheckCircle2,
  XCircle,
  SkipForward,
  AlertTriangle,
  Radio,
  Rss,
  type LucideIcon,
} from "lucide-react";

export const dynamic = "force-dynamic";

const KL = "Asia/Kuala_Lumpur";

type FeedKind = "taken" | "missed" | "skipped" | "error" | "device";

interface FeedItem {
  id: string;
  kind: FeedKind;
  at: string;
  title: string;
  detail: string;
  med?: string | null;
  checks?: { face: boolean; ir: boolean; load: boolean };
}

interface ErrRow {
  id: string;
  severity: string | null;
  code: string | null;
  message: string | null;
  occurred_at: string;
}

function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-MY", {
    timeZone: KL,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function dayKey(iso: string) {
  return new Date(iso).toLocaleDateString("en-CA", { timeZone: KL });
}

function dayLabel(key: string) {
  const today = new Date().toLocaleDateString("en-CA", { timeZone: KL });
  const yesterday = new Date(Date.now() - 86_400_000).toLocaleDateString("en-CA", {
    timeZone: KL,
  });
  if (key === today) return "Today";
  if (key === yesterday) return "Yesterday";
  return new Date(`${key}T00:00:00+08:00`).toLocaleDateString("en-MY", {
    timeZone: KL,
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

export default async function FeedPage() {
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

  const items: FeedItem[] = [];

  if (patient) {
    const [{ data: evs }, { data: meds }, { data: device }] = await Promise.all([
      supabase
        .from("dose_events")
        .select(
          "id, medication_id, event, occurred_at, verified_face, verified_ir, verified_load, confidence",
        )
        .eq("patient_id", patient.id)
        .order("occurred_at", { ascending: false })
        .limit(50),
      supabase.from("medications").select("id, name").eq("patient_id", patient.id),
      supabase
        .from("devices")
        .select("device_id, status, last_heartbeat")
        .eq("patient_id", patient.id)
        .order("last_heartbeat", { ascending: false, nullsFirst: false })
        .limit(1)
        .single(),
    ]);

    const medNames: Record<string, string> = Object.fromEntries(
      (meds ?? []).map((m) => [m.id, m.name]),
    );

    let errs: ErrRow[] = [];
    if (device?.device_id) {
      const { data } = await supabase
        .from("hardware_errors")
        .select("id, severity, code, message, occurred_at")
        .eq("device_id", device.device_id)
        .order("occurred_at", { ascending: false })
        .limit(10);
      errs = (data as ErrRow[]) ?? [];
    }

    for (const e of evs ?? []) {
      const med = e.medication_id ? medNames[e.medication_id] ?? null : null;
      const checks = {
        face: e.verified_face,
        ir: e.verified_ir,
        load: e.verified_load,
      };
      const verified = [
        checks.face && "Face ID",
        checks.ir && "IR drop",
        checks.load && "Load cell",
      ].filter(Boolean);
      items.push({
        id: `dose-${e.id}`,
        kind: e.event,
        at: e.occurred_at,
        title:
          e.event === "taken"
            ? "Dose Confirmed"
            : e.event === "missed"
              ? "Dose Missed"
              : "Dose Skipped",
        detail: verified.length
          ? `Verified via ${verified.join(", ")}${
              e.confidence != null
                ? ` · ${Math.round(e.confidence * 100)}% confidence`
                : ""
            }.`
          : e.event === "missed"
            ? "No dispense detected within the scheduled window."
            : "Manually skipped at the dispenser.",
        med,
        checks,
      });
    }

    for (const er of errs) {
      items.push({
        id: `err-${er.id}`,
        kind: "error",
        at: er.occurred_at,
        title: er.code ?? er.severity ?? "Hardware Alert",
        detail: er.message ?? "No detail reported.",
      });
    }

    if (device?.last_heartbeat) {
      const stale =
        Date.now() - new Date(device.last_heartbeat).getTime() > 120_000;
      items.push({
        id: `dev-${device.device_id}`,
        kind: "device",
        at: device.last_heartbeat,
        title: stale ? "Dispenser Offline" : "Dispenser Online",
        detail: stale
          ? "No heartbeat in the last 2 minutes."
          : `${device.device_id} reporting normally.`,
      });
    }
  }

  items.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

  const groups: { label: string; items: FeedItem[] }[] = [];
  const byDay = new Map<string, FeedItem[]>();
  for (const it of items) {
    const k = dayKey(it.at);
    if (!byDay.has(k)) {
      const arr: FeedItem[] = [];
      byDay.set(k, arr);
      groups.push({ label: dayLabel(k), items: arr });
    }
    byDay.get(k)!.push(it);
  }

  return (
    <div className="space-y-6 animate-fade-up">
      <LiveRefresh intervalMs={15_000} />

      <header className="surface hud-frame scan-frame relative overflow-hidden rounded-2xl p-6 sm:p-8">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-transparent" />
        <div className="relative">
          <p className="terminal mb-2 flex items-center gap-2 text-[10px] uppercase tracking-[0.35em] text-primary">
            <span className="pulse-dot" /> Live Activity Feed
          </p>
          <h1 className="aurora-text font-display text-4xl font-extrabold tracking-tight">
            Activity
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Every dose, alert &amp; device event
            {patient ? ` · ${patient.full_name}` : ""}
          </p>
        </div>
      </header>

      {groups.length === 0 ? (
        <div className="surface hud-frame rounded-2xl p-12 text-center">
          <Rss className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
          <p className="font-display text-lg font-semibold">No activity yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Events will appear here as the dispenser reports them.
          </p>
        </div>
      ) : (
        groups.map((group) => (
          <section key={group.label} className="space-y-3">
            <SectionHeading
              title={group.label}
              hint={`${group.items.length} event${group.items.length > 1 ? "s" : ""}`}
            />
            <div className="relative space-y-3 pl-6 before:absolute before:bottom-2 before:left-2 before:top-2 before:w-px before:bg-gradient-to-b before:from-primary/40 before:via-border before:to-transparent">
              {group.items.map((it) => (
                <FeedCard key={it.id} item={it} />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}

const STYLE: Record<FeedKind, { icon: LucideIcon; dot: string; tone: string }> = {
  taken: {
    icon: CheckCircle2,
    dot: "border-primary shadow-[0_0_8px_hsl(var(--guardian-cyan))]",
    tone: "text-primary",
  },
  missed: { icon: XCircle, dot: "border-destructive", tone: "text-destructive" },
  skipped: { icon: SkipForward, dot: "border-amber-500", tone: "text-amber-500" },
  error: { icon: AlertTriangle, dot: "border-destructive", tone: "text-destructive" },
  device: { icon: Radio, dot: "border-primary", tone: "text-primary" },
};

function FeedCard({ item }: { item: FeedItem }) {
  const s = STYLE[item.kind];
  const Icon = s.icon;
  const titleTone = item.kind === "taken" || item.kind === "device" ? s.tone : "";
  return (
    <div className="group relative">
      <span
        className={`absolute -left-[18px] top-3 h-3 w-3 rounded-full border-2 bg-card ${s.dot}`}
      />
      <div className="rounded-lg border border-border bg-muted/30 p-3 transition-colors hover:border-primary/30 hover:bg-muted/50">
        <div className="mb-1 flex items-center justify-between gap-2">
          <p className={`flex items-center gap-2 text-sm font-medium ${titleTone}`}>
            <Icon className={`h-4 w-4 shrink-0 ${s.tone}`} />
            {item.title}
            {item.med && (
              <span className="text-xs font-normal text-muted-foreground">
                · {item.med}
              </span>
            )}
          </p>
          <span className="terminal shrink-0 text-[11px] text-muted-foreground">
            {fmtTime(item.at)}
          </span>
        </div>
        <p className="text-xs text-muted-foreground">{item.detail}</p>
        {item.checks && item.kind === "taken" && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Chip ok={item.checks.face} label="Face ID" />
            <Chip ok={item.checks.ir} label="IR Drop" />
            <Chip ok={item.checks.load} label="Load Cell" />
          </div>
        )}
      </div>
    </div>
  );
}

function Chip({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span
      className={`terminal rounded-full border px-2.5 py-0.5 text-[10px] ${
        ok
          ? "border-primary/40 text-primary glow-text"
          : "border-border text-muted-foreground line-through opacity-60"
      }`}
    >
      {label}
    </span>
  );
}
