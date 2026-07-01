import { adminService } from "@/services/adminService";
import { DispatchBoard } from "@/components/admin/dispatch-board";

export const dynamic = "force-dynamic";

export default async function AdminDispatchPage() {
  const errors = await adminService.errors(100);
  const open = errors
    .filter((e) => !e.resolved)
    .map((e) => ({
      id: e.id,
      device_id: e.device_id,
      message: e.message,
      code: e.code,
      severity: e.severity,
      occurred_at: e.occurred_at,
    }));

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="font-display text-3xl font-bold text-amber-500">
          Technician Dispatch
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          When a dispenser reports a fault, route the nearest available responder —
          a certified technician for repairs, or a trained community volunteer for
          a quick on-site check. Ranked by availability, then distance.
        </p>
      </div>

      <DispatchBoard faults={open} />
    </div>
  );
}
