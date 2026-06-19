"use client";

import { useEffect, useState } from "react";
import { Activity, Heart, Clock } from "lucide-react";
import { VitalsLine } from "@/components/dashboard/vitals-line";

type Status = "stable" | "warning" | "critical";

const statusConfig: Record<Status, { label: string; color: string; bgClass: string; ringClass: string }> = {
    stable: {
        label: "Stable",
        color: "text-emerald-500",
        bgClass: "bg-emerald-500/10",
        ringClass: "ring-emerald-500/30",
    },
    warning: {
        label: "Needs attention",
        color: "text-amber-500",
        bgClass: "bg-amber-500/10",
        ringClass: "ring-amber-500/30",
    },
    critical: {
        label: "Critical",
        color: "text-red-500",
        bgClass: "bg-red-500/10",
        ringClass: "ring-red-500/30",
    },
};

/**
 * Hero patient-status card.
 *
 * For now this is hardcoded to a single patient + stable status — same as the
 * old component. To wire to real data later: pull the active patient from
 * useActivePatient() (or props), and pull status from a heuristic over recent
 * dose_events + device heartbeat.
 */
export function PatientStatusHero({
    patientName = "John Doe",
    status = "stable" as Status,
    nextDoseAt = "04:00 PM",
    nextDoseMed = "Antibiotics",
}: {
    patientName?: string;
    status?: Status;
    nextDoseAt?: string;
    nextDoseMed?: string;
}) {
    const cfg = statusConfig[status];
    const [countdown, setCountdown] = useState<string>("--:--");

    // Tick a "time until next dose" countdown.
    useEffect(() => {
        const target = parseTimeString(nextDoseAt);
        if (!target) return;

        const tick = () => {
            const now = new Date();
            let diffMs = target.getTime() - now.getTime();
            // If the time has passed today, target tomorrow
            if (diffMs < 0) diffMs += 24 * 60 * 60 * 1000;

            const hours = Math.floor(diffMs / 3_600_000);
            const minutes = Math.floor((diffMs % 3_600_000) / 60_000);
            setCountdown(`${hours}h ${minutes}m`);
        };

        tick();
        const interval = setInterval(tick, 30_000);
        return () => clearInterval(interval);
    }, [nextDoseAt]);

    return (
        <div className="surface hud-frame p-5 md:p-6 relative overflow-hidden">
            {/* Decorative status halo */}
            <div className={`absolute -top-16 -right-16 h-52 w-52 rounded-full ${cfg.bgClass} blur-3xl pointer-events-none`} />
            {/* Ambient ECG trace running behind the panel */}
            <VitalsLine className="absolute inset-x-0 bottom-0 h-20 w-full opacity-[0.18] pointer-events-none" />

            {/* Terminal readout header */}
            <div className="relative flex items-center gap-2 mb-4 text-[10px] terminal uppercase tracking-[0.22em] text-primary/70">
                <Activity className="h-3 w-3" />
                <span>Guardian // Active Monitoring</span>
                <span className="hidden sm:inline text-muted-foreground/50">
                    ····························
                </span>
                <span className={`ml-auto inline-flex items-center gap-1.5 ${cfg.color}`}>
                    <span className="pulse-dot !h-1.5 !w-1.5" />
                    Link Stable
                </span>
            </div>

            <div className="relative flex flex-col lg:flex-row lg:items-center gap-5">
                {/* Patient identity — the focal point */}
                <div className="flex items-center gap-4 flex-1 min-w-0">
                    <div className={`relative h-16 w-16 rounded-full ${cfg.bgClass} ring-4 ${cfg.ringClass} flex items-center justify-center shrink-0 animate-pulse-glow`}>
                        <Heart className={`h-7 w-7 ${cfg.color}`} strokeWidth={2.2} />
                        <span className={`absolute inset-0 rounded-full ring-1 ${cfg.ringClass} animate-ping opacity-30`} />
                    </div>
                    <div className="min-w-0">
                        <p className="terminal text-[10px] uppercase tracking-[0.22em] text-muted-foreground mb-1.5">
                            Currently Monitoring
                        </p>
                        <h2 className="font-display text-3xl md:text-4xl xl:text-5xl font-bold leading-[1.05] tracking-tight truncate glow-text">
                            {patientName}
                        </h2>
                        <div className="mt-2 inline-flex items-center gap-2">
                            <span className={`h-2 w-2 rounded-full ${cfg.color.replace("text-", "bg-")} animate-pulse`} />
                            <span className={`terminal text-xs uppercase tracking-[0.18em] font-semibold ${cfg.color}`}>
                                {cfg.label}
                            </span>
                        </div>
                    </div>
                </div>

                {/* Divider for desktop */}
                <div className="hidden lg:block h-16 w-px bg-gradient-to-b from-transparent via-primary/40 to-transparent shrink-0" />

                {/* Next dose countdown — the live anchor of the whole page */}
                <div className="relative flex items-center gap-4 px-6 py-4 rounded-xl border border-primary/40 bg-gradient-to-br from-primary/10 to-primary/[0.02] shrink-0 overflow-hidden hud-frame">
                    <div className="relative shrink-0">
                        <span className="pulse-dot absolute -top-1 -right-1 !h-2.5 !w-2.5" />
                        <Clock className="h-7 w-7 text-primary" />
                    </div>
                    <div>
                        <p className="terminal text-[10px] uppercase tracking-[0.22em] text-primary/70 mb-1">
                            Next Dose In
                        </p>
                        <p className="terminal text-4xl font-bold tabular-nums leading-none text-primary glow-text">
                            {countdown}
                        </p>
                        <p className="text-[11px] text-muted-foreground mt-1.5">
                            {nextDoseMed} • {nextDoseAt}
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}

/**
 * Parse "04:00 PM" into a Date object for today at that time.
 * Returns null on parse failure.
 */
function parseTimeString(raw: string): Date | null {
    const m = raw.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
    if (!m) return null;
    let hours = parseInt(m[1], 10);
    const minutes = parseInt(m[2], 10);
    const meridiem = m[3]?.toUpperCase();
    if (meridiem === "PM" && hours < 12) hours += 12;
    if (meridiem === "AM" && hours === 12) hours = 0;

    const target = new Date();
    target.setHours(hours, minutes, 0, 0);
    return target;
}