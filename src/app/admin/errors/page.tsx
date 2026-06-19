import { CheckCircle2 } from "lucide-react";
import { adminService } from "@/services/adminService";
import { SeverityBadge, formatWhen } from "@/components/admin/fleet-ui";
import { resolveError } from "@/app/admin/actions";

export const dynamic = "force-dynamic";

export default async function AdminErrorsPage() {
  const errors = await adminService.errors(100);
  const open = errors.filter((e) => !e.resolved);
  const resolved = errors.filter((e) => e.resolved);

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="font-display text-3xl font-bold text-amber-500">Hardware Errors</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Faults reported by dispensers. Resolving one is recorded in the audit log.
        </p>
      </div>

      {/* Open errors */}
      <section className="space-y-3">
        <h2 className="font-display text-sm font-semibold uppercase tracking-[0.18em]">
          Open <span className="text-muted-foreground">({open.length})</span>
        </h2>
        <div className="surface rounded-xl overflow-hidden">
          {open.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-muted-foreground">
              No open errors. All dispensers nominal. 🎉
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {open.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-4 px-5 py-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <SeverityBadge severity={e.severity} />
                    <div className="min-w-0">
                      <p className="text-sm">{e.message ?? e.code ?? "Unknown error"}</p>
                      <p className="terminal text-[11px] text-muted-foreground truncate">
                        {e.device_id}
                        {e.code ? ` · ${e.code}` : ""} · {formatWhen(e.occurred_at)}
                      </p>
                    </div>
                  </div>
                  <form action={resolveError} className="shrink-0">
                    <input type="hidden" name="id" value={e.id} />
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-3 py-1.5 text-[11px] font-medium text-emerald-500 hover:bg-emerald-500/10 transition-colors"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Resolve
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Resolved history */}
      {resolved.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-sm font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Resolved <span>({resolved.length})</span>
          </h2>
          <div className="surface rounded-xl overflow-hidden opacity-75">
            <ul className="divide-y divide-border">
              {resolved.slice(0, 30).map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-4 px-5 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <SeverityBadge severity={e.severity} />
                    <p className="text-sm text-muted-foreground truncate">
                      {e.message ?? e.code ?? "Unknown error"}
                    </p>
                  </div>
                  <span className="terminal text-[11px] text-muted-foreground whitespace-nowrap">
                    {e.device_id} · {formatWhen(e.occurred_at)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </div>
  );
}
