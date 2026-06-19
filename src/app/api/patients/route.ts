import { NextRequest } from "next/server";
import { patientController } from "@/controllers/patientController";

export async function GET(req: NextRequest) {
  return patientController.list(req);
}

export async function POST(req: NextRequest) {
  return patientController.create(req);
}
