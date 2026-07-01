import { z } from "zod";

export const FrequencyType = z.enum(["daily", "twice_daily", "weekly", "as_needed"]);

/** Physical dispenser compartments — must match CAROUSEL_CAPACITY in the Pico firmware. */
export const TOTAL_SLOTS = 31;

export const MedicationSchema = z.object({
  id: z.string().uuid().optional(),
  patient_id: z.string().uuid(),
  name: z.string().min(1).max(120),
  dosage: z.string().max(60),
  frequency: FrequencyType,
  times: z.array(z.string()).default([]),
  slot_number: z.number().int().min(1).max(TOTAL_SLOTS).nullable(),
  instructions: z.string().max(500).optional(),
  active: z.boolean().default(true),
  start_date: z.string(),
  end_date: z.string().nullable().optional(),
  created_at: z.string().optional(),
});
export type Medication = z.infer<typeof MedicationSchema>;

export const MedicationCreateSchema = MedicationSchema.omit({
  id: true,
  created_at: true,
});
export type MedicationCreate = z.infer<typeof MedicationCreateSchema>;

export const MedicationUpdateSchema = MedicationCreateSchema.partial().omit({
  patient_id: true,
});
export type MedicationUpdate = z.infer<typeof MedicationUpdateSchema>;

export const DoseEventSchema = z.object({
  id: z.string().uuid().optional(),
  patient_id: z.string().uuid(),
  medication_id: z.string().uuid().nullable(),
  device_id: z.string().max(64),
  event: z.enum(["taken", "missed", "skipped"]),
  scheduled_for: z.string(),
  verified_face: z.boolean().default(false),
  verified_ir: z.boolean().default(false),
  verified_load: z.boolean().default(false),
  confidence: z.number().min(0).max(1).nullable().optional(),
  remaining_stock: z.number().int().min(0).nullable(),
  occurred_at: z.string(),
});
export type DoseEvent = z.infer<typeof DoseEventSchema>;
