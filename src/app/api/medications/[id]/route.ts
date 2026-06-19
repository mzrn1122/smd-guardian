import { NextRequest } from "next/server";
import { medicationController } from "@/controllers/medicationController";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return medicationController.update(req, id);
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return medicationController.remove(req, id);
}
