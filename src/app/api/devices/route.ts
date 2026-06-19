import { deviceController } from "@/controllers/deviceController";

export async function GET() {
  return deviceController.listDevices();
}
