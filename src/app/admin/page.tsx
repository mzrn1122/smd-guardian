import Link from "next/link";
import { Cpu, Wifi, WifiOff, AlertTriangle, BatteryLow, Users } from "lucide-react";
import { adminService } from "@/services/adminService";
import { SectionHeading } from "@/components/dashboard/section-heading";
import {
  StatCard,
  StatusPill,
  SeverityBadge,
  formatWhen,
  isStale,
} from "@/components/admin/fleet-ui";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  const [stats, fleet, errors] = await Promise.all([
    adminService.stats(),
    adminService.fleet(),
    adminService.errors(5),
  ]);

  const onlinePct =
    stats.total_devices > 0
      ? Math.round((stats.online / stats.total_devices) * 100)
      : 0;

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="font-display text-3xl font-bold text-amber-500">Fleet Control</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Hardware health across every Guardian dispenser — telemetry only, no patient data.
        </p>
      </div>

      {/* KPIs */}
      <section className="space-y-3">
        <SectionHeading index="01" title="Fleet Health" hint="live" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <StatCard
            label="Total Devices"
            value={stats.total_devices}
            icon={<Cpu className="h-4 w-4" />}
          />
          <StatCard
            label="Online"
            value={stats.online}
            hint={`${onlinePct}% of fleet`}
            tone={onlinePct >= 80 ? "good" : onlinePct >= 50 ? "warning" : "critical"}
            icon={<Wifi className="h-4 w-4" />}
          />
          <StatCard
            label="Offline"
            value={stats.offline}
            tone={stats.offline > 0 ? "warning" : "good"}
            icon={<WifiOff className="h-4 w-4" />}
          />
          <StatCard
            label="Open Errors"
            value={stats.open_errors}
            tone={stats.open_errors > 0 ? "critical" : "good"}
            icon={<AlertTriangle className="h-4 w-4" />}
          />
          <StatCard
            label="Low Battery"
            value={stats.low_battery}
            hint="below 20%"
            tone={stats.low_battery > 0 ? "warning" : "good"}
            icon={<BatteryLow className="h-4 w-4" />}
          />
          <StatCard
            label="Active Patients"
            value={stats.active_patients}
            hint="headcount only"
            icon={<Users className="h-4 w-4" />}
          />
        </div>
      </section>

      {/* Device snapshot */}
      <section className="space-y-3">
        <SectionHeading
          index="02"
          title="Devices"
          hint={`${fleet.length} units`}
          action={
            <Link
              href="/admin/devices"
              className="terminal text-[11px] uppercase tracking-wider text-amber-500 hover:underline"
            >
              View all →
            </Link>
          }
        />
        <div className="surface rounded-xl overflow-hidden">
          {fleet.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">
              No devices registered yet.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {fleet.slice(0, 6).map((d) => {
                const live = !isStale(d.last_heartbeat);
                return (
                  <li key={d.device_id} className="flex items-center justify-between gap-4 px-5 py-3">
                    <div className="min-w-0">
                      <p className="terminal text-sm font-medium truncate">{d.device_id}</p>
                      <p className="text-[11px] text-muted-foreground">
                        Last seen {formatWhen(d.last_heartbeat)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      {d.open_errors > 0 && (
                        <span className="text-[11px] font-medium text-red-500">
                          {d.open_errors} err
                        </span>
                      )}
                      <span className="terminal text-xs text-muted-foreground tabular-nums">
                        {d.battery == null ? "—" : `${d.battery}%`}
                      </span>
                      <StatusPill live={live} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      {/* Recent errors */}
      <section className="space-y-3">
        <SectionHeading
          title="Recent Errors"
          action={
            <Link
              href="/admin/errors"
              className="terminal text-[11px] uppercase tracking-wider text-amber-500 hover:underline"
            >
              Console →
            </Link>
          }
        />
        <div className="surface rounded-xl overflow-hidden">
          {errors.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">
              No hardware errors reported. 🎉
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {errors.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-4 px-5 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <SeverityBadge severity={e.severity} />
                    <div className="min-w-0">
                      <p className="text-sm truncate">{e.message ?? e.code ?? "Unknown error"}</p>
                      <p className="terminal text-[11px] text-muted-foreground truncate">
                        {e.device_id} · {formatWhen(e.occurred_at)}
                      </p>
                    </div>
                  </div>
                  {e.resolved && (
                    <span className="text-[11px] text-emerald-500 shrink-0">resolved</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
