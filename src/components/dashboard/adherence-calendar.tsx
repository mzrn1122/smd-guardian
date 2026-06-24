"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

type DayStatus = "taken" | "missed" | "today" | "future" | null;

const DAYS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

interface ApptMark {
  time: string;
  title: string;
}

export function AdherenceCalendar({ patientId }: { patientId?: string }) {
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  // ── Appointments, keyed by "YYYY-M-D" so we can stamp them onto days ──
  const [apptsByDay, setApptsByDay] = useState<Record<string, ApptMark[]>>({});

  // ── Real adherence per day-of-month for the visible month (no mock data, so
  // a brand-new patient correctly shows an empty calendar). ──
  const [statusByDay, setStatusByDay] = useState<Record<number, "taken" | "missed">>({});

  const loadAdherence = useCallback(async () => {
    if (!patientId) {
      setStatusByDay({});
      return;
    }
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const start = new Date(year, month, 1).toISOString();
    const end = new Date(year, month + 1, 1).toISOString();
    const supabase = createClient();
    const { data } = await supabase
      .from("dose_events")
      .select("event, occurred_at, scheduled_for")
      .eq("patient_id", patientId)
      .gte("occurred_at", start)
      .lt("occurred_at", end);

    const map: Record<number, "taken" | "missed"> = {};
    for (const e of data ?? []) {
      const ts = e.occurred_at ?? e.scheduled_for;
      if (!ts) continue;
      const day = new Date(ts).getDate();
      // A day with any missed/skipped dose is flagged; otherwise taken.
      if (e.event === "missed" || e.event === "skipped") map[day] = "missed";
      else if (e.event === "taken" && map[day] !== "missed") map[day] = "taken";
    }
    setStatusByDay(map);
  }, [patientId, cursor]);

  useEffect(() => {
    loadAdherence();
    // Keep the calendar live — refresh on a short interval.
    const id = setInterval(loadAdherence, 15_000);
    return () => clearInterval(id);
  }, [loadAdherence]);

  const loadAppts = useCallback(async () => {
    const qs = patientId ? `?patientId=${patientId}` : "";
    try {
      const res = await fetch(`/api/appointments${qs}`);
      if (!res.ok) return;
      const json = await res.json();
      const map: Record<string, ApptMark[]> = {};
      for (const a of json.appointments ?? []) {
        if (a.status === "cancelled" || !a.scheduled_at) continue;
        const d = new Date(a.scheduled_at);
        const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
        (map[key] ??= []).push({
          time: d.toLocaleTimeString("en-MY", {
            hour: "2-digit",
            minute: "2-digit",
          }),
          title: a.title,
        });
      }
      setApptsByDay(map);
    } catch {
      /* dashboard widget — fail silently */
    }
  }, [patientId]);

  useEffect(() => {
    loadAppts();
  }, [loadAppts]);

  const { weeks, monthLabel, todayDay, isCurrentMonth, isPastMonth, year, month } =
    useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const today = new Date();
    const isCurrentMonth =
      today.getFullYear() === year && today.getMonth() === month;
    const isPastMonth =
      year < today.getFullYear() ||
      (year === today.getFullYear() && month < today.getMonth());
    const todayDay = today.getDate();

    const cells: (number | null)[] = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    while (cells.length % 7 !== 0) cells.push(null);

    const weeks: (number | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) {
      weeks.push(cells.slice(i, i + 7));
    }

    return {
      weeks,
      monthLabel: cursor.toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      }),
      todayDay: isCurrentMonth ? todayDay : -1,
      isCurrentMonth,
      isPastMonth,
      year,
      month,
    };
  }, [cursor]);

  return (
    <Card className="hud-frame">
      <CardContent className="pt-4">
        <div className="w-full">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-xl font-semibold">{monthLabel}</h2>
          <div className="flex gap-1">
            <Button
              variant="outline"
              size="icon"
              onClick={() =>
                setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))
              }
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={() =>
                setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))
              }
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1.5 mb-2">
          {DAYS.map((d) => (
            <div
              key={d}
              className="text-center text-[11px] uppercase tracking-wider text-muted-foreground font-semibold py-1"
            >
              {d}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {weeks.flat().map((day, idx) => {
            const isFuture =
              (!isCurrentMonth && !isPastMonth) ||
              (isCurrentMonth && day != null && day > todayDay);
            const status: DayStatus = !day
              ? null
              : isCurrentMonth && day === todayDay
                ? "today"
                : isFuture
                  ? "future"
                  : statusByDay[day] ?? null;
            const appts = day
              ? apptsByDay[`${year}-${month}-${day}`] ?? []
              : [];
            const remark =
              appts.length > 0
                ? `${monthLabel.split(" ")[0]} ${day}\n` +
                  appts.map((a) => `• ${a.time}  ${a.title}`).join("\n")
                : day
                ? `${monthLabel.split(" ")[0]} ${day}`
                : undefined;
            return (
              <div
                key={idx}
                title={remark}
                className={cn(
                  "h-16 rounded-lg border flex flex-col items-center justify-center text-sm relative transition-all duration-150 overflow-hidden px-1",
                  day
                    ? "border-border/60 hover:scale-[1.08] hover:z-10 hover:border-primary/50 cursor-default"
                    : "border-transparent",
                  status === "taken" &&
                    "bg-primary/15 border-primary/30 text-primary font-medium",
                  status === "missed" &&
                    "bg-destructive/15 border-destructive/40 text-destructive font-medium",
                  status === "today" &&
                    "bg-primary/10 border-primary ring-1 ring-primary/40 text-primary font-bold",
                  appts.length > 0 && "border-amber-500/50",
                )}
              >
                {day && <span>{day}</span>}
                {status === "today" && isCurrentMonth && (
                  <span className="pulse-dot absolute bottom-1 !h-1.5 !w-1.5" />
                )}
                {appts.length > 0 && (
                  <>
                    <span className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-amber-500" />
                    <span className="mt-0.5 max-w-full truncate text-[9px] leading-tight text-amber-600 dark:text-amber-400 font-medium">
                      {appts.length === 1
                        ? appts[0].title
                        : `${appts.length} appts`}
                    </span>
                  </>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-center gap-5 mt-3 text-xs text-muted-foreground">
          <Legend color="bg-primary/15 border border-primary/30" label="Taken" />
          <Legend color="bg-destructive/15 border border-destructive/40" label="Missed" />
          <Legend color="bg-primary/10 border border-primary ring-1 ring-primary/40" label="Today" />
          <Legend color="bg-amber-500" label="Appointment" />
        </div>
        </div>
      </CardContent>
    </Card>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={cn("h-3 w-3 rounded-sm", color)} />
      {label}
    </span>
  );
}
