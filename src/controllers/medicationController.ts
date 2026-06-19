import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  MedicationCreateSchema,
  MedicationUpdateSchema,
} from "@/models/medication";
import { medicationService } from "@/services/medicationService";

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}

export const medicationController = {
  async list(req: NextRequest) {
    const user = await requireUser();
    if (!user)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const queryPatientId = req.nextUrl.searchParams.get("patientId");
    const patientId =
      queryPatientId ?? (await medicationService.resolvePatientId(user.id));
    if (!patientId) return NextResponse.json({ medications: [] });

    const medications = await medicationService.listByPatient(patientId);
    return NextResponse.json({ medications });
  },

  async create(req: NextRequest) {
    const user = await requireUser();
    if (!user)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    if (!body.patient_id) {
      body.patient_id = await medicationService.resolvePatientId(user.id);
    }

    const parsed = MedicationCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: parsed.error.issues },
        { status: 400 },
      );
    }
    const medication = await medicationService.create(parsed.data);
    return NextResponse.json({ medication }, { status: 201 });
  },

  async update(req: NextRequest, id: string) {
    const user = await requireUser();
    if (!user)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const parsed = MedicationUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: parsed.error.issues },
        { status: 400 },
      );
    }
    // RLS restricts updates to the caregiver's own patients.
    const medication = await medicationService.update(id, parsed.data);
    return NextResponse.json({ medication });
  },

  async remove(_req: NextRequest, id: string) {
    const user = await requireUser();
    if (!user)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await medicationService.remove(id);
    return NextResponse.json({ ok: true });
  },
};
