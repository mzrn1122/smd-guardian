import { NextRequest } from "next/server";
import { medicationController } from "@/controllers/medicationController";

export async function GET(req: NextRequest) {
  return medicationController.list(req);
}

export async function POST(req: NextRequest) {
  return medicationController.create(req);
}
