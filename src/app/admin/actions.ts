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
