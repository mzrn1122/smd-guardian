import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { Medication, DoseEvent } from "@/models/medication";

export const medicationService = {
  /** Resolve the caregiver's most recently registered patient. */
  async resolvePatientId(caregiverId: string): Promise<string | null> {
    const supabase = await createClient();
    const { data } = await supabase
      .from("patients")
      .select("id")
      .eq("caregiver_id", caregiverId)
      .order("created_at", { ascending: false })
      .limit(1)
      .single();
    return data?.id ?? null;
  },

  async listByPatient(patientId: string): Promise<Medication[]> {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("medications")
      .select("*")
      .eq("patient_id", patientId)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data as Medication[];
  },

  async create(med: Omit<Medication, "id" | "created_at">): Promise<Medication> {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("medications")
      .insert(med)
      .select()
      .single();
    if (error) throw error;
    return data as Medication;
  },

  async update(id: string, patch: Partial<Medication>): Promise<Medication> {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("medications")
      .update(patch)
      .eq("id", id)
      .select()
      .single();
    if (error) throw error;
    return data as Medication;
  },

  async deactivate(id: string): Promise<void> {
    const supabase = await createClient();
    const { error } = await supabase
      .from("medications")
      .update({ active: false })
      .eq("id", id);
    if (error) throw error;
  },

  async remove(id: string): Promise<void> {
    const supabase = await createClient();
    const { error } = await supabase.from("medications").delete().eq("id", id);
    if (error) throw error;
  },
};

export const doseService = {
  async recentForPatient(patientId: string, limit = 60): Promise<DoseEvent[]> {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("dose_events")
      .select("*")
      .eq("patient_id", patientId)
      .order("occurred_at", { ascending: false })
      .limit(limit);
    if (error) throw error;
    return data as DoseEvent[];
  },

  /** Called by device ingestion route. Uses service role to bypass RLS. */
  async ingestFromDevice(event: Omit<DoseEvent, "id">): Promise<DoseEvent> {
    const supabase = createServiceClient();
    const { data, error } = await supabase
      .from("dose_events")
      .insert(event)
      .select()
      .single();
    if (error) throw error;
    return data as DoseEvent;
  },

  /** Compute adherence % for the last N days */
  async adherenceRate(patientId: string, days = 30): Promise<number> {
    const supabase = await createClient();
    const since = new Date(Date.now() - days * 86_400_000).toISOString();
    const { data, error } = await supabase
      .from("dose_events")
      .select("event")
      .eq("patient_id", patientId)
      .gte("occurred_at", since);
    if (error) throw error;
    if (!data || data.length === 0) return 0;
    const taken = data.filter((d) => d.event === "taken").length;
    return Math.round((taken / data.length) * 100);
  },
};
