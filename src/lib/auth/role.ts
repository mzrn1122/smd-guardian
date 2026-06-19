import { createClient } from "@/lib/supabase/server";

export type Role = "admin" | "caregiver";

/**
 * Resolve the current user's role from their profile.
 * Returns null when unauthenticated; defaults to "caregiver" when a profile
 * exists without an explicit role.
 */
export async function getRole(): Promise<Role | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  return (data?.role as Role) ?? "caregiver";
}

/** Destination after login, based on role. */
export function homeForRole(role: Role | null): string {
  return role === "admin" ? "/admin" : "/dashboard";
}
