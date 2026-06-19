import { createClient } from "@/lib/supabase/server";
import { SettingsTabs } from "@/components/settings/settings-tabs";

export default async function SettingsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user!.id)
    .single();

  const { data: patient } = await supabase
    .from("patients")
    .select("*")
    .eq("caregiver_id", user!.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .single();

  const { data: device } = await supabase
    .from("devices")
    .select("*")
    .eq("patient_id", patient?.id ?? "")
    .limit(1)
    .maybeSingle();

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="font-display text-3xl font-bold text-primary">Settings</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Manage your profile, patient details, biometrics, and device
        </p>
      </div>

      <SettingsTabs
        profile={profile}
        patient={patient}
        device={device}
        email={user!.email ?? ""}
      />
    </div>
  );
}
