import { createClient } from "@/lib/supabase/server";

/**
 * Admin (hardware/fleet) data access.
 *
 * Every read here is hardware-only by construction: device telemetry comes
 * from the SECURITY DEFINER function `admin_device_fleet()` which strips the
 * patient linkage, and KPIs come from `admin_fleet_stats()` which returns
 * counts only. No method in this service can return patient medical data —
 * the RLS migration removes that access entirely. See
 * supabase/migration-admin-rbac.sql.
 */

export type DeviceStatus = "online" | "offline" | "warning" | "error";

export type FleetDevice = {
  device_id: string;
  status: DeviceStatus;
  maintenance: boolean;
  rssi: number | null;
  battery: number | null;
  firmware_version: string | null;
  uptime_seconds: number | null;
  last_heartbeat: string | null;
  created_at: string;
  open_errors: number;
};

export type FleetStats = {
  total_devices: number;
  online: number;
  offline: number;
  open_errors: number;
  low_battery: number;
  active_patients: number;
};

export type HardwareError = {
  id: string;
  device_id: string;
  severity: "info" | "warning" | "error" | "critical" | null;
  code: string | null;
  message: string | null;
  resolved: boolean;
  occurred_at: string;
};

export type AuditEntry = {
  id: string;
  actor_email: string | null;
  action: string;
  target: string | null;
  created_at: string;
};

const EMPTY_STATS: FleetStats = {
  total_devices: 0,
  online: 0,
  offline: 0,
  open_errors: 0,
  low_battery: 0,
  active_patients: 0,
};

export const adminService = {
  async fleet(): Promise<FleetDevice[]> {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("admin_device_fleet");
    if (error) throw error;
    return (data ?? []) as FleetDevice[];
  },

  async stats(): Promise<FleetStats> {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("admin_fleet_stats");
    if (error) throw error;
    return (data as FleetStats) ?? EMPTY_STATS;
  },

  async errors(limit = 100): Promise<HardwareError[]> {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("hardware_errors")
      .select("*")
      .order("occurred_at", { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data ?? []) as HardwareError[];
  },

  async audit(limit = 100): Promise<AuditEntry[]> {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("audit_log")
      .select("id, actor_email, action, target, created_at")
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data ?? []) as AuditEntry[];
  },
};
