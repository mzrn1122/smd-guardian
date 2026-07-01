import { adminService } from "@/services/adminService";
import { formatWhen } from "@/components/admin/fleet-ui";

export const dynamic = "force-dynamic";

const actionLabel: Record<string, string> = {
  resolve_error: "Resolved hardware error",
  register_device: "Registered new device",
  maintenance_on: "Flagged for maintenance",
  maintenance_off: "Returned to service",
  decommission_device: "Decommissioned device",
  run_triage: "Ran AI fleet triage",
};

export default async function AdminAuditPage() {
  const entries = await adminService.audit(100);

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="font-display text-3xl font-bold text-amber-500">Audit Log</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Accountability trail of admin actions (PDPA Security Principle).
        </p>
      </div>

      <div className="surface rounded-xl overflow-hidden">
        {entries.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-muted-foreground">
            No admin actions recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left terminal text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                  <th className="px-5 py-3 font-medium">When</th>
                  <th className="px-4 py-3 font-medium">Actor</th>
                  <th className="px-4 py-3 font-medium">Action</th>
                  <th className="px-4 py-3 font-medium">Target</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {entries.map((a) => (
                  <tr key={a.id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-5 py-3 text-muted-foreground whitespace-nowrap">
                      {formatWhen(a.created_at)}
                    </td>
                    <td className="px-4 py-3 terminal">{a.actor_email ?? "—"}</td>
                    <td className="px-4 py-3">{actionLabel[a.action] ?? a.action}</td>
                    <td className="px-4 py-3 terminal text-muted-foreground truncate max-w-[220px]">
                      {a.target ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
