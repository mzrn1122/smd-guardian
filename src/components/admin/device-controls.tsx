"use client";

import { useState, useTransition } from "react";
import { Plus, Wrench, Power, Loader2, X } from "lucide-react";
import {
  registerDevice,
  setMaintenance,
  decommissionDevice,
} from "@/app/admin/actions";
import { cn } from "@/lib/utils";

/* ── Register a new dispenser ─────────────────────────────────────────── */
export function RegisterDeviceForm() {
  const [open, setOpen] = useState(false);
  const [deviceId, setDeviceId] = useState("");
  const [firmware, setFirmware] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function submit() {
    setError(null);
    start(async () => {
      const res = await registerDevice(deviceId, firmware);
      if (res?.error) {
        setError(res.error);
        return;
      }
      setDeviceId("");
      setFirmware("");
      setOpen(false);
    });
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-1.5 text-[11px] font-medium text-amber-500 hover:bg-amber-500/10 transition-colors"
      >
        <Plus className="h-3.5 w-3.5" />
        Register device
      </button>
    );
  }

  return (
    <div className="surface rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="terminal text-[11px] uppercase tracking-[0.18em] text-amber-500">
          Register dispenser
        </h3>
        <button
          onClick={() => setOpen(false)}
          className="text-muted-foreground hover:text-foreground"
          aria-label="Cancel"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label className="terminal text-[10px] uppercase tracking-wider text-muted-foreground">
            Device ID
          </label>
          <input
            value={deviceId}
            onChange={(e) => setDeviceId(e.target.value)}
            placeholder="GRD-0001"
            className="terminal w-full rounded-lg border border-border bg-background/60 px-3 py-2 text-sm outline-none focus:border-amber-500/50"
          />
        </div>
        <div className="space-y-1">
          <label className="terminal text-[10px] uppercase tracking-wider text-muted-foreground">
            Firmware <span className="opacity-60">(optional)</span>
          </label>
          <input
            value={firmware}
            onChange={(e) => setFirmware(e.target.value)}
            placeholder="v1.0.0"
            className="terminal w-full rounded-lg border border-border bg-background/60 px-3 py-2 text-sm outline-none focus:border-amber-500/50"
          />
        </div>
      </div>
      {error && <p className="text-[11px] text-red-500">{error}</p>}
      <div className="flex items-center gap-2">
        <button
          onClick={submit}
          disabled={pending || !deviceId.trim()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-[11px] font-medium text-amber-500 hover:bg-amber-500/15 transition-colors disabled:opacity-50"
        >
          {pending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Plus className="h-3.5 w-3.5" />
          )}
          Add to fleet
        </button>
      </div>
    </div>
  );
}

/* ── Per-row maintenance toggle + decommission ───────────────────────── */
export function DeviceRowActions({
  deviceId,
  maintenance,
}: {
  deviceId: string;
  maintenance: boolean;
}) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function toggleMaintenance() {
    setError(null);
    start(async () => {
      const res = await setMaintenance(deviceId, !maintenance);
      if (res?.error) setError(res.error);
    });
  }

  function decommission() {
    setError(null);
    start(async () => {
      const res = await decommissionDevice(deviceId);
      if (res?.error) {
        setError(res.error);
        setConfirming(false);
      }
    });
  }

  return (
    <div className="flex items-center justify-end gap-2">
      {error && <span className="text-[10px] text-red-500">{error}</span>}

      <button
        onClick={toggleMaintenance}
        disabled={pending}
        title={maintenance ? "Return to service" : "Flag for maintenance"}
        className={cn(
          "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-medium transition-colors disabled:opacity-50",
          maintenance
            ? "border-amber-500/40 bg-amber-500/10 text-amber-500 hover:bg-amber-500/15"
            : "border-border text-muted-foreground hover:text-foreground hover:bg-muted/50",
        )}
      >
        <Wrench className="h-3 w-3" />
        {maintenance ? "In service" : "Maintain"}
      </button>

      {confirming ? (
        <span className="inline-flex items-center gap-1">
          <button
            onClick={decommission}
            disabled={pending}
            className="inline-flex items-center gap-1 rounded-md border border-red-500/40 bg-red-500/10 px-2 py-1 text-[10px] font-medium text-red-500 hover:bg-red-500/15 disabled:opacity-50"
          >
            {pending ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Power className="h-3 w-3" />
            )}
            Confirm
          </button>
          <button
            onClick={() => setConfirming(false)}
            disabled={pending}
            className="rounded-md border border-border px-2 py-1 text-[10px] text-muted-foreground hover:text-foreground"
          >
            Cancel
          </button>
        </span>
      ) : (
        <button
          onClick={() => setConfirming(true)}
          title="Decommission unit"
          className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-[10px] font-medium text-muted-foreground hover:border-red-500/40 hover:text-red-500 transition-colors"
        >
          <Power className="h-3 w-3" />
          Decommission
        </button>
      )}
    </div>
  );
}
