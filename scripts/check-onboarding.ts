/**
 * Diagnostic: print every profile's onboarding state + patient count, using the
 * service-role key (bypasses RLS). Reads env from .env.local.
 *
 * Run:  npx tsx scripts/check-onboarding.ts
 *       npx tsx scripts/check-onboarding.ts --complete <email>   (flip a user complete)
 */
import { readFileSync } from "fs";
import { join } from "path";
import { createClient } from "@supabase/supabase-js";

// Minimal .env.local loader (tsx doesn't auto-load it).
for (const line of readFileSync(join(process.cwd(), ".env.local"), "utf-8").split("\n")) {
  const m = line.match(/^\s*([\w.-]+)\s*=\s*(.*)\s*$/);
  if (m) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}

const sb = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false } },
);

async function main() {
  const completeEmail = process.argv.includes("--complete")
    ? process.argv[process.argv.indexOf("--complete") + 1]
    : null;

  const { data: profiles, error } = await sb
    .from("profiles")
    .select("id, email, full_name, role, onboarding_complete");
  if (error) { console.error("Query failed:", error.message); return; }

  console.log(`\n${profiles?.length ?? 0} profile(s):`);
  for (const p of profiles ?? []) {
    const { count } = await sb
      .from("patients")
      .select("id", { count: "exact", head: true })
      .eq("caregiver_id", p.id);
    console.log(
      `  ${p.email ?? "(no email)"}  | role=${p.role} | onboarded=${p.onboarding_complete} | patients=${count ?? 0} | name=${p.full_name ?? "—"}`,
    );
  }

  if (completeEmail) {
    const { error: upErr } = await sb
      .from("profiles")
      .update({ onboarding_complete: true })
      .eq("email", completeEmail);
    console.log(
      upErr
        ? `\n!! Could not mark ${completeEmail} complete: ${upErr.message}`
        : `\n✓ Marked ${completeEmail} onboarding_complete = true`,
    );
  }
}

main();
