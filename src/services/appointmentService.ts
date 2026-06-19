import { createClient } from "@/lib/supabase/server";
import {
  Appointment,
  AppointmentCreate,
  AppointmentUpdate,
} from "@/models/appointment";

export const appointmentService = {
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

  async listForPatient(patientId: string): Promise<Appointment[]> {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("appointments")
      .select("*")
      .eq("patient_id", patientId)
      .order("scheduled_at", { ascending: true });
    if (error) throw error;
    return data as Appointment[];
  },

  async create(input: AppointmentCreate): Promise<Appointment> {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("appointments")
      .insert(input)
      .select()
      .single();
    if (error) throw error;
    return data as Appointment;
  },

  async update(id: string, patch: AppointmentUpdate): Promise<Appointment> {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("appointments")
      .update(patch)
      .eq("id", id)
      .select()
      .single();
    if (error) throw error;
    return data as Appointment;
  },

  async remove(id: string): Promise<void> {
    const supabase = await createClient();
    const { error } = await supabase
      .from("appointments")
      .delete()
      .eq("id", id);
    if (error) throw error;
  },
};
