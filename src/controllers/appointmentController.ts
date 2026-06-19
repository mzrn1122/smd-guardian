import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  AppointmentCreateSchema,
  AppointmentUpdateSchema,
} from "@/models/appointment";
import { appointmentService } from "@/services/appointmentService";

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}

export const appointmentController = {
  async list(req: NextRequest) {
    const user = await requireUser();
    if (!user)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const queryPatientId = req.nextUrl.searchParams.get("patientId");
    const patientId =
      queryPatientId ?? (await appointmentService.resolvePatientId(user.id));
    if (!patientId)
      return NextResponse.json({ appointments: [] });

    const appointments = await appointmentService.listForPatient(patientId);
    return NextResponse.json({ appointments });
  },

  async create(req: NextRequest) {
    const user = await requireUser();
    if (!user)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    // Default to the caregiver's patient when not supplied by the client.
    if (!body.patient_id) {
      body.patient_id = await appointmentService.resolvePatientId(user.id);
    }

    const parsed = AppointmentCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: parsed.error.issues },
        { status: 400 },
      );
    }
    const appointment = await appointmentService.create(parsed.data);
    return NextResponse.json({ appointment }, { status: 201 });
  },

  async update(req: NextRequest, id: string) {
    const user = await requireUser();
    if (!user)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const parsed = AppointmentUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: parsed.error.issues },
        { status: 400 },
      );
    }
    // RLS restricts updates to the caregiver's own patients.
    const appointment = await appointmentService.update(id, parsed.data);
    return NextResponse.json({ appointment });
  },

  async remove(_req: NextRequest, id: string) {
    const user = await requireUser();
    if (!user)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await appointmentService.remove(id);
    return NextResponse.json({ ok: true });
  },
};
