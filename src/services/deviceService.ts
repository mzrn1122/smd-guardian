import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { Device, Appointment, Inventory } from "@/models/device";

export const deviceService = {
  async listAll(): Promise<Device[]> {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("devices")
      .select("*")
      .order("last_heartbeat", { ascending: false, nullsFirst: false });
    if (error) throw error;
    return data as Device[];
  },

  async getByDeviceId(deviceId: string): Promise<Device | null> {
    const supabase = createServiceClient();
    const { data } = await supabase
      .from("devices")
      .select("*")
      .eq("device_id", deviceId)
      .single();
    return data as Device | null;
  },

  async upsertHeartbeat(payload: {
    device_id: string;
    rssi?: number | null;
    battery?: number | null;
    firmware_version?: string | null;
    uptime_seconds?: number | null;
  }): Promise<void> {
    const supabase = createServiceClient();
    const { error } = await supabase.from("devices").upsert(
      {
        ...payload,
        status: "online",
        last_heartbeat: new Date().toISOString(),
      },
      { onConflict: "device_id" },
    );
    if (error) throw error;
  },
};

export const appointmentService = {
  async upcoming(patientId: string): Promise<Appointment[]> {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("appointments")
      .select("*")
      .eq("patient_id", patientId)
      .gte("scheduled_at", new Date(Date.now() - 86_400_000).toISOString())
      .order("scheduled_at", { ascending: true });
    if (error) throw error;
    return data as Appointment[];
  },

  async create(input: Omit<Appointment, "id" | "created_at">): Promise<Appointment> {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("appointments")
      .insert(input)
      .select()
      .single();
    if (error) throw error;
    return data as Appointment;
  },

  async remove(id: string): Promise<void> {
    const supabase = await createClient();
    const { error } = await supabase.from("appointments").delete().eq("id", id);
    if (error) throw error;
  },
};

export const inventoryService = {
  async get(patientId: string): Promise<Inventory | null> {
    const supabase = await createClient();
    const { data } = await supabase
      .from("inventory")
      .select("*")
      .eq("patient_id", patientId)
      .single();
    return data as Inventory | null;
  },

  async decrement(patientId: string): Promise<void> {
    const supabase = createServiceClient();
    const { data: current } = await supabase
      .from("inventory")
      .select("virtual_stock")
      .eq("patient_id", patientId)
      .single();
    if (!current) return;
    await supabase
      .from("inventory")
      .update({
        virtual_stock: Math.max(0, current.virtual_stock - 1),
        updated_at: new Date().toISOString(),
      })
      .eq("patient_id", patientId);
  },
};
