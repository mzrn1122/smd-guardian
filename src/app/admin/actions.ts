"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/**
 * Mark a hardware error resolved. Runs with the admin's session cookies, so
 * the `admin_resolve_error` RPC re-checks is_admin() server-side and records
 * the action in audit_log.
 */
export async function resolveError(formData: FormData) {
  const id = formData.get("id");
  if (typeof id !== "string" || !id) return;

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_resolve_error", { p_error_id: id });
  if (error) throw error;

  revalidatePath("/admin/errors");
  revalidatePath("/admin");
}

/* ── Device lifecycle ──────────────────────────────────────────────────
   Each RPC re-checks is_admin() in the database and writes audit_log, so
   these stay inside the PDPA boundary even though they mutate the fleet.
   They operate on device_id only — no patient linkage is ever touched. */

/** Register a brand-new dispenser by its device ID (no patient binding). */
export async function registerDevice(deviceId: string, firmware?: string) {
  const id = deviceId?.trim();
  if (!id) return { error: "Device ID is required." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_register_device", {
    p_device_id: id,
    p_firmware: firmware?.trim() || null,
  });
  if (error) return { error: error.message };

  revalidatePath("/admin/devices");
  revalidatePath("/admin");
  return { ok: true as const };
}

/** Flag or unflag a unit for maintenance. */
export async function setMaintenance(deviceId: string, on: boolean) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_maintenance", {
    p_device_id: deviceId,
    p_on: on,
  });
  if (error) return { error: error.message };

  revalidatePath("/admin/devices");
  revalidatePath("/admin");
  return { ok: true as const };
}

/** Decommission (remove) a retired unit. Dose history is retained. */
export async function decommissionDevice(deviceId: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_decommission_device", {
    p_device_id: deviceId,
  });
  if (error) return { error: error.message };

  revalidatePath("/admin/devices");
  revalidatePath("/admin");
  return { ok: true as const };
}
