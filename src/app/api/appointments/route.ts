import { NextRequest } from "next/server";
import { appointmentController } from "@/controllers/appointmentController";

export async function GET(req: NextRequest) {
  return appointmentController.list(req);
}

export async function POST(req: NextRequest) {
  return appointmentController.create(req);
}
