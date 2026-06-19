import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyDeviceSignature } from "@/lib/auth/device";
import { deviceService, inventoryService } from "@/services/deviceService";
import { doseService } from "@/services/medicationService";

const HeartbeatSchema = z.object({
  device_id: z.string().min(1).max(64),
  rssi: z.number().int().optional(),
  battery: z.number().int().min(0).max(100).optional(),
  firmware_version: z.string().optional(),
  uptime_seconds: z.number().int().optional(),
});

const DoseLogSchema = z.object({
  device_id: z.string().min(1).max(64),
  patient_id: z.string().uuid(),
  medication_id: z.string().uuid().nullable().optional(),
  event: z.enum(["taken", "missed", "skipped"]),
  scheduled_for: z.string(),
  occurred_at: z.string(),
  verified_face: z.boolean().default(false),
  verified_ir: z.boolean().default(false),
  verified_load: z.boolean().default(false),
  confidence: z.number().min(0).max(1).nullable().optional(),
  remaining_stock: z.number().int().min(0).nullable().optional(),
});

async function verifyAndParse<T extends z.ZodSchema>(req: NextRequest, schema: T) {
  const rawBody = await req.text();
  const sig = req.headers.get("X-Device-Signature");
  if (!verifyDeviceSignature(rawBody, sig)) {
    return { error: NextResponse.json({ error: "Invalid signature" }, { status: 401 }) };
  }
  let parsed;
  try {
    parsed = schema.safeParse(JSON.parse(rawBody));
  } catch {
    return { error: NextResponse.json({ error: "Invalid JSON" }, { status: 400 }) };
  }
  if (!parsed.success) {
    return {
      error: NextResponse.json(
        { error: "Validation failed", issues: parsed.error.issues },
        { status: 400 },
      ),
    };
  }
  return { data: parsed.data };
}

export const deviceController = {
  async heartbeat(req: NextRequest) {
    const result = await verifyAndParse(req, HeartbeatSchema);
    if ("error" in result) return result.error;
    await deviceService.upsertHeartbeat(result.data);
    return NextResponse.json({ ok: true, server_time: new Date().toISOString() });
  },

  async logDose(req: NextRequest) {
    const result = await verifyAndParse(req, DoseLogSchema);
    if ("error" in result) return result.error;
    const event = await doseService.ingestFromDevice(result.data);
    if (result.data.event === "taken") {
      await inventoryService.decrement(result.data.patient_id);
    }
    return NextResponse.json({ ok: true, dose_id: event.id }, { status: 201 });
  },

  async listDevices() {
    const devices = await deviceService.listAll();
    return NextResponse.json({ devices });
  },
};
