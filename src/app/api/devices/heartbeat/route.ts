import { NextRequest } from "next/server";
import { deviceController } from "@/controllers/deviceController";

export async function POST(req: NextRequest) {
  return deviceController.heartbeat(req);
}
