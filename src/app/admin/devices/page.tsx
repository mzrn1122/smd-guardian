import { adminService } from "@/services/adminService";
import {
  StatusPill,
  formatUptime,
  formatWhen,
  batteryTone,
  isStale,
} from "@/components/admin/fleet-ui";
import {
  RegisterDeviceForm,
  DeviceRowActions,
} from "@/components/admin/device-controls";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const battTextTone = {
  neutral: "text-muted-foreground",
  good: "text-emerald-500",
  warning: "text-amber-500",
  critical: "text-red-500",
} as const;

export default async function AdminDevicesPage() {
  const fleet = await adminService.fleet();

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-amber-500">Devices</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Every registered dispenser, keyed by device ID. No patient is linked here.
          </p>
        </div>
        <RegisterDeviceForm />
      </div>

      <div className="surface rounded-xl overflow-hidden">
        {fleet.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-muted-foreground">
            No devices registered yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left terminal text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                  <th className="px-5 py-3 font-medium">Device ID</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Firmware</th>
                  <th className="px-4 py-3 font-medium">Battery</th>
                  <th className="px-4 py-3 font-medium">Signal</th>
                  <th className="px-4 py-3 font-medium">Uptime</th>
                  <th className="px-4 py-3 font-medium">Last Heartbeat</th>
                  <th className="px-4 py-3 font-medium text-right">Errors</th>
                  <th className="px-4 py-3 font-medium text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {fleet.map((d) => {
                  const live = !isStale(d.last_heartbeat);
                  const bt = batteryTone(d.battery);
                  return (
                    <tr key={d.device_id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-5 py-3 terminal font-medium">{d.device_id}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <StatusPill live={live} />
                          {d.maintenance && (
                            <span className="inline-flex items-center rounded-full border border-amber-500/30 bg-amber-500/5 px-2 py-0.5 text-[10px] font-medium text-amber-500">
                              maintenance
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 terminal text-muted-foreground">
                        {d.firmware_version ?? "—"}
                      </td>
                      <td className={cn("px-4 py-3 tabular-nums font-medium", battTextTone[bt])}>
                        {d.battery == null ? "—" : `${d.battery}%`}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-muted-foreground">
                        {d.rssi == null ? "—" : `${d.rssi} dBm`}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-muted-foreground">
                        {formatUptime(d.uptime_seconds)}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                        {formatWhen(d.last_heartbeat)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {d.open_errors > 0 ? (
                          <span className="font-medium text-red-500">{d.open_errors}</span>
                        ) : (
                          <span className="text-muted-foreground">0</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <DeviceRowActions
                          deviceId={d.device_id}
                          maintenance={d.maintenance}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
