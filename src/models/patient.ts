import { z } from "zod";

export const BiologicalSex = z.enum(["male", "female", "other", "prefer_not"]);
export type BiologicalSex = z.infer<typeof BiologicalSex>;

export const PatientSchema = z.object({
  id: z.string().uuid().optional(),
  caregiver_id: z.string().uuid().optional(),
  full_name: z.string().min(2, "Name too short").max(120),
  date_of_birth: z.string().refine((v) => !isNaN(Date.parse(v)), "Invalid date"),
  biological_sex: BiologicalSex,
  height_cm: z.number().positive().max(300).nullable(),
  weight_kg: z.number().positive().max(500).nullable(),
  primary_condition: z.string().max(200).optional(),
  ethnicity: z.string().max(80).optional(),
  religion: z.string().max(80).optional(),
  address: z.string().max(400).optional(),
  guardian_name: z.string().max(120).optional(),
  guardian_relationship: z.string().max(60).optional(),
  guardian_phone: z.string().max(30).optional(),
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
});

export type Patient = z.infer<typeof PatientSchema>;

export const PatientCreateSchema = PatientSchema.omit({
  id: true,
  caregiver_id: true,
  created_at: true,
  updated_at: true,
});
export type PatientCreate = z.infer<typeof PatientCreateSchema>;
