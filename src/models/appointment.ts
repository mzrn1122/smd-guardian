import { z } from "zod";

export const AppointmentStatus = z.enum([
  "scheduled",
  "completed",
  "cancelled",
  "missed",
]);
export type AppointmentStatus = z.infer<typeof AppointmentStatus>;

export const AppointmentSchema = z.object({
  id: z.string().uuid().optional(),
  patient_id: z.string().uuid(),
  title: z.string().min(2, "Title too short").max(200),
  scheduled_at: z
    .string()
    .refine((v) => !isNaN(Date.parse(v)), "Invalid date/time"),
  duration_minutes: z.number().int().positive().max(1440).default(30),
  location: z.string().max(200).nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
  status: AppointmentStatus.default("scheduled"),
  created_at: z.string().optional(),
});

export type Appointment = z.infer<typeof AppointmentSchema>;

export const AppointmentCreateSchema = AppointmentSchema.omit({
  id: true,
  created_at: true,
});
export type AppointmentCreate = z.infer<typeof AppointmentCreateSchema>;

export const AppointmentUpdateSchema = AppointmentCreateSchema.partial().omit({
  patient_id: true,
});
export type AppointmentUpdate = z.infer<typeof AppointmentUpdateSchema>;
