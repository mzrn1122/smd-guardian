import { TrendingUp } from "lucide-react";
import { adminService } from "@/services/adminService";
import { SectionHeading } from "@/components/dashboard/section-heading";
import { isStale } from "@/components/admin/fleet-ui";
import {
  DonutChart,
  HBarChart,
  TrendAreaChart,
} from "@/components/admin/trend-charts";

export const dynamic = "force-dynamic";

// Shared palette so charts stay consistent with the app's tones.
const C = {
  emerald: "#10b981",
  amber: "#f59e0b",
  red: "#ef4444",
  orange: "#fb923c",
  muted: "#94a3b8",
  cyan: "#06b6d4",
} as const;

export default async function AdminTrendsPage() {
  const [fleet, errors] = await Promise.all([
    adminService.fleet(),
    adminService.errors(500),
  ]);

  const total = fleet.length;

  // ── Status breakdown (mutually exclusive, so the donut sums to total) ──
  const live = fleet.filter((d) => !isStale(d.last_heartbeat)).length;
  const offline = total - live;
  const maintenance = fleet.filter(
    (d) => !isStale(d.last_heartbeat) && d.maintenance,
  ).length;
  const healthy = live - maintenance;

  // ── Battery health bands ──────────────────────────────────────────
  const batt = { full: 0, ok: 0, low: 0, critical: 0, unknown: 0 };
  for (const d of fleet) {
    if (d.battery == null) batt.unknown++;
    else if (d.battery < 20) batt.critical++;
    else if (d.battery < 40) batt.low++;
    else if (d.battery < 80) batt.ok++;
    else batt.full++;
  }

  // ── Firmware distribution ─────────────────────────────────────────
  const fwMap = new Map<string, number>();
  for (const d of fleet) {
    const k = d.firmware_version ?? "unknown";
    fwMap.set(k, (fwMap.get(k) ?? 0) + 1);
  }
  const firmware = [...fwMap.entries()].sort((a, b) => b[1] - a[1]);

  // ── Error severity (all reported) ─────────────────────────────────
  const sev = { info: 0, warning: 0, error: 0, critical: 0 };
  for (const e of errors) {
    const k = (e.severity ?? "info") as keyof typeof sev;
    if (k in sev) sev[k]++;
  }
  const totalErrors = errors.length || 1;

  // ── 7-day fault trend ─────────────────────────────────────────────
  const days: { label: string; count: number }[] = [];
  const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const count = errors.filter(
      (e) => e.occurred_at.slice(0, 10) === key,
    ).length;
    days.push({
      label: d.toLocaleDateString("en-MY", { weekday: "short" }),
      count,
    });
  }

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="font-display text-3xl font-bold text-amber-500">Fleet Trends</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Aggregate hardware analytics — counts and distributions only. No
          individual patient is identifiable from anything on this page.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Connectivity — donut */}
        <section className="space-y-3">
          <SectionHeading index="01" title="Connectivity" hint={`${total} units`} />
          <div className="surface rounded-xl p-5">
            <DonutChart
              centerUnit="devices"
              data={[
                { name: "Online", value: healthy, color: C.emerald },
                { name: "In maintenance", value: maintenance, color: C.amber },
                { name: "Offline / stale", value: offline, color: C.muted },
              ]}
            />
          </div>
        </section>

        {/* Battery — donut */}
        <section className="space-y-3">
          <SectionHeading index="02" title="Battery Health" />
          <div className="surface rounded-xl p-5">
            <DonutChart
              centerUnit="devices"
              data={[
                { name: "Full (80–100%)", value: batt.full, color: C.emerald },
                { name: "OK (40–79%)", value: batt.ok, color: C.cyan },
                { name: "Low (20–39%)", value: batt.low, color: C.amber },
                { name: "Critical (<20%)", value: batt.critical, color: C.red },
                { name: "Unknown", value: batt.unknown, color: C.muted },
              ].filter((d) => d.value > 0)}
            />
          </div>
        </section>

        {/* Firmware — horizontal bars */}
        <section className="space-y-3">
          <SectionHeading index="03" title="Firmware Spread" hint={`${firmware.length} versions`} />
          <div className="surface rounded-xl p-5">
            {firmware.length === 0 ? (
              <p className="text-sm text-muted-foreground">No devices yet.</p>
            ) : (
              <HBarChart
                data={firmware.map(([ver, count]) => ({
                  name: ver,
                  value: count,
                  color: C.cyan,
                }))}
              />
            )}
          </div>
        </section>

        {/* Error severity — horizontal bars */}
        <section className="space-y-3">
          <SectionHeading index="04" title="Reported Faults" hint={`${errors.length} total`} />
          <div className="surface rounded-xl p-5">
            <HBarChart
              data={[
                { name: "Critical", value: sev.critical, color: C.red },
                { name: "Error", value: sev.error, color: C.orange },
                { name: "Warning", value: sev.warning, color: C.amber },
                { name: "Info", value: sev.info, color: C.muted },
              ]}
            />
          </div>
        </section>
      </div>

      {/* 7-day trend — interactive area chart */}
      <section className="space-y-3">
        <SectionHeading
          title="Faults — last 7 days"
          action={
            <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
              <TrendingUp className="h-3.5 w-3.5" /> daily count · hover for detail
            </span>
          }
        />
        <div className="surface rounded-xl p-5">
          <TrendAreaChart data={days} color={C.amber} />
        </div>
      </section>
    </div>
  );
}
