import { NextRequest } from "next/server";
import { appointmentController } from "@/controllers/appointmentController";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return appointmentController.update(req, id);
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return appointmentController.remove(req, id);
}
