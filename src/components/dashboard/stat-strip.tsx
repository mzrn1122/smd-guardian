"use client";

import { ReactNode } from "react";
import { Pill, TrendingUp, Package, Wifi } from "lucide-react";

type Trend = "up" | "down" | "flat";

interface StatProps {
    icon: ReactNode;
    label: string;
    value: string;
    hint?: string;
    trend?: Trend;
    accent?: "primary" | "success" | "warning" | "danger";
    live?: boolean;
}

const accentMap = {
    primary: "text-primary",
    success: "text-emerald-500",
    warning: "text-amber-500",
    danger: "text-red-500",
} as const;

const accentBar = {
    primary: "bg-primary",
    success: "bg-emerald-500",
    warning: "bg-amber-500",
    danger: "bg-red-500",
} as const;

const iconBg = {
    primary: "bg-primary/10",
    success: "bg-emerald-500/10",
    warning: "bg-amber-500/10",
    danger: "bg-red-500/10",
} as const;

function StatCard({ icon, label, value, hint, accent = "primary", live }: StatProps) {
    return (
        <div className="surface hud-frame group relative overflow-hidden p-4 flex items-center gap-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40">
            <span
                className={`absolute left-0 top-0 h-full w-1 ${accentBar[accent]}`}
            />
            <div className={`relative h-11 w-11 rounded-lg flex items-center justify-center shrink-0 ${iconBg[accent]} ${accentMap[accent]} transition-transform duration-300 group-hover:scale-110`}>
                {icon}
            </div>
            <div className="min-w-0 flex-1">
                <p className="terminal text-[9px] uppercase tracking-[0.22em] text-muted-foreground truncate mb-0.5">
                    {label}
                </p>
                <p className={`terminal text-2xl font-bold tabular-nums leading-none flex items-center gap-2 ${accentMap[accent]} group-hover:glow-text transition-all`}>
                    {value}
                    {live && <span className="pulse-dot !h-2 !w-2" />}
                </p>
                {hint && (
                    <p className="text-[10px] text-muted-foreground truncate mt-1">{hint}</p>
                )}
            </div>
        </div>
    );
}

/**
 * The four stat cards strip below the hero.
 *
 * Values are placeholders for now — wire to real queries later:
 *   - Doses today: count dose_events where DATE(occurred_at) = today
 *   - Adherence: % taken / total scheduled in last 7 days
 *   - Days to refill: from inventory table, virtual_stock / avg_daily_use
 *   - Device status: devices.status = 'online' for this patient
 */
export function StatStrip({
    dosesToday = "3 / 4",
    adherenceWeek = "92%",
    daysToRefill = 11,
    deviceOnline = true,
}: {
    dosesToday?: string;
    adherenceWeek?: string;
    daysToRefill?: number;
    deviceOnline?: boolean;
}) {
    const refillAccent: StatProps["accent"] =
        daysToRefill <= 3 ? "danger" : daysToRefill <= 7 ? "warning" : "success";

    return (
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
            <StatCard
                icon={<Pill className="h-5 w-5" />}
                label="Doses Today"
                value={dosesToday}
                hint="Taken vs scheduled"
                accent="primary"
            />
            <StatCard
                icon={<TrendingUp className="h-5 w-5" />}
                label="Adherence (7d)"
                value={adherenceWeek}
                hint="Last week"
                accent="success"
            />
            <StatCard
                icon={<Package className="h-5 w-5" />}
                label="Days to Refill"
                value={String(daysToRefill)}
                hint="Virtual stock"
                accent={refillAccent}
            />
            <StatCard
                icon={<Wifi className="h-5 w-5" />}
                label="Device"
                value={deviceOnline ? "Online" : "Offline"}
                hint={deviceOnline ? "Connected" : "Check connection"}
                accent={deviceOnline ? "success" : "danger"}
                live={deviceOnline}
            />
        </div>
    );
}