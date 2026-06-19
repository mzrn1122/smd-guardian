import { createClient } from "@/lib/supabase/server";
import { PatientCreate, Patient } from "@/models/patient";

export const patientService = {
  async listForCaregiver(caregiverId: string): Promise<Patient[]> {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("patients")
      .select("*")
      .eq("caregiver_id", caregiverId)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data as Patient[];
  },

  async getById(id: string): Promise<Patient | null> {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("patients")
      .select("*")
      .eq("id", id)
      .single();
    if (error) return null;
    return data as Patient;
  },

  async create(input: PatientCreate, caregiverId: string): Promise<Patient> {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("patients")
      .insert({ ...input, caregiver_id: caregiverId })
      .select()
      .single();
    if (error) throw error;
    return data as Patient;
  },

  async update(id: string, patch: Partial<PatientCreate>): Promise<Patient> {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("patients")
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select()
      .single();
    if (error) throw error;
    return data as Patient;
  },
};
