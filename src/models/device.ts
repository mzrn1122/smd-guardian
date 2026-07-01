import { z } from "zod";

export const DeviceSchema = z.object({
  id: z.string().uuid().optional(),
  device_id: z.string().max(64),
  patient_id: z.string().uuid().nullable(),
  status: z.enum(["online", "offline", "warning", "error"]).default("offline"),
  rssi: z.number().int().nullable(),
  battery: z.number().int().min(0).max(100).nullable(),
  firmware_version: z.string().max(32).nullable(),
  uptime_seconds: z.number().int().nullable(),
  last_heartbeat: z.string().nullable(),
  created_at: z.string().optional(),
});
export type Device = z.infer<typeof DeviceSchema>;

export const AppointmentSchema = z.object({
  id: z.string().uuid().optional(),
  patient_id: z.string().uuid(),
  title: z.string().min(1).max(160),
  scheduled_at: z.string(),
  duration_minutes: z.number().int().default(30),
  location: z.string().max(200).optional(),
  notes: z.string().max(1000).optional(),
  status: z.enum(["scheduled", "completed", "cancelled", "missed"]).default("scheduled"),
  created_at: z.string().optional(),
});
export type Appointment = z.infer<typeof AppointmentSchema>;

export const InventorySchema = z.object({
  id: z.string().uuid().optional(),
  patient_id: z.string().uuid(),
  virtual_stock: z.number().int().min(0),
  physical_slots: z.number().int().min(0).max(31),
  refill_threshold: z.number().int().default(7),
  last_refilled: z.string().nullable(),
  updated_at: z.string().optional(),
});
export type Inventory = z.infer<typeof InventorySchema>;
