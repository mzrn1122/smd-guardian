"use client";

import { Pill, Clock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type DoseStatus = "upcoming" | "overdue" | "taken" | "missed" | "skipped";

interface Dose {
    id: string;
    time: string;
    medication: string;
    dosage?: string;
    status: DoseStatus;
}

// Placeholder doses — shown only when no patient/schedule exists yet
const mockDoses: Dose[] = [
    { id: "1", time: "04:00 PM", medication: "Antibiotics", dosage: "500mg", status: "taken" },
    { id: "2", time: "08:00 PM", medication: "Blood pressure", dosage: "10mg", status: "upcoming" },
    { id: "3", time: "10:00 PM", medication: "Sleep aid", dosage: "5mg", status: "upcoming" },
];

const statusStyles: Record<DoseStatus, string> = {
    upcoming: "bg-muted/50 text-muted-foreground border-border",
    overdue: "bg-amber-500/10 text-amber-500 border-amber-500/30",
    taken: "bg-primary/10 text-primary border-primary/30",
    missed: "bg-red-500/10 text-red-500 border-red-500/30",
    skipped: "bg-amber-500/10 text-amber-500 border-amber-500/30",
} as const;

const statusLabel: Record<DoseStatus, string> = {
    upcoming: "Upcoming",
    overdue: "Overdue",
    taken: "Taken",
    missed: "Missed",
    skipped: "Skipped",
} as const;

export function UpcomingDosesList({ doses = mockDoses }: { doses?: Dose[] }) {
    // Only show doses still pending — a "taken"/"missed"/"skipped" dose is no
    // longer upcoming and belongs in history, not on this card.
    const upcoming = doses
        .filter((d) => d.status === "upcoming" || d.status === "overdue")
        .slice(0, 4);

    return (
        <Card className="hud-frame">
            <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 normal-case tracking-normal font-display text-base text-foreground">
                    <Pill className="h-4 w-4 text-primary" />
                    Upcoming Doses
                    <span className="ml-auto text-[10px] terminal uppercase tracking-wider text-muted-foreground">
                        Next 24h
                    </span>
                </CardTitle>
            </CardHeader>
            <CardContent>
                {upcoming.length === 0 ? (
                    <p className="text-center text-sm text-muted-foreground py-6">
                        No doses pending — all caught up
                    </p>
                ) : (
                    <div className="space-y-2">
                        {upcoming.map((dose, i) => {
                            const isNext = i === 0;
                            return (
                                <div
                                    key={dose.id}
                                    style={{ animationDelay: `${i * 60}ms` }}
                                    className={`group flex items-center gap-3 p-3 rounded-lg border transition-all duration-200 animate-fade-up hover:-translate-y-0.5 ${
                                        isNext
                                            ? "border-primary/50 bg-gradient-to-r from-primary/10 to-transparent shadow-[0_0_20px_-8px_hsl(var(--guardian-cyan)/0.4)]"
                                            : "border-border bg-muted/30 hover:bg-muted/50"
                                    }`}
                                >
                                    <div
                                        className={`relative h-10 w-10 rounded-full flex items-center justify-center shrink-0 ${
                                            isNext ? "bg-primary/15" : "bg-primary/10"
                                        }`}
                                    >
                                        {isNext && (
                                            <span className="pulse-dot absolute -top-0.5 -right-0.5 !h-2.5 !w-2.5" />
                                        )}
                                        <Clock className="h-4 w-4 text-primary" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="terminal text-xl font-bold tabular-nums leading-none">
                                            {dose.time}
                                        </p>
                                        <p className="text-xs text-muted-foreground truncate mt-1">
                                            {dose.medication}
                                            {dose.dosage && <> • {dose.dosage}</>}
                                        </p>
                                    </div>
                                    {isNext && (
                                        <span className="text-[10px] uppercase tracking-wider px-2.5 py-1 rounded bg-primary text-primary-foreground font-semibold shadow-[0_0_12px_-2px_hsl(var(--guardian-cyan)/0.6)]">
                                            Next up
                                        </span>
                                    )}
                                    <span
                                        className={`text-[10px] uppercase tracking-wider px-2.5 py-1 rounded border font-semibold ${statusStyles[dose.status]}`}
                                    >
                                        {statusLabel[dose.status]}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}