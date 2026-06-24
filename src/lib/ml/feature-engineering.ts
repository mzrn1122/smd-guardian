/**
 * Turns raw dose_events into the 8-feature vectors the adherence model uses.
 * Feature order (all normalised to 0–1):
 *   [0] hour_of_day / 24
 *   [1] day_of_week / 7        (Sun=0 … Sat=6)
 *   [2] is_weekend             (0|1)
 *   [3] streak_taken / 10
 *   [4] streak_missed / 10
 *   [5] avg_punctuality_min / 60
 *   [6] adherence_7d           (0–1)
 *   [7] doses_today / 5
 */

export interface DoseEvent {
  event: "taken" | "missed" | "skipped";
  occurred_at: string;
  scheduled_for: string;
}

export const FEATURE_NAMES = [
  "hour_of_day",
  "day_of_week",
  "is_weekend",
  "streak_taken",
  "streak_missed",
  "avg_punctuality",
  "adherence_7d",
  "doses_today",
] as const;

const KL = "Asia/Kuala_Lumpur";

/** Local (MYT) hour, weekday (0=Sun) and YYYY-MM-DD for an ISO timestamp. */
function mytParts(iso: string): { hour: number; day: number; dateKey: string } {
  const d = new Date(iso);
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: KL,
    hour: "2-digit",
    hour12: false,
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const hour = parseInt(get("hour"), 10) % 24;
  const map: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  const day = map[get("weekday")] ?? 0;
  return { hour, day, dateKey: `${get("year")}-${get("month")}-${get("day")}` };
}

function buildVector(
  history: DoseEvent[],
  hour: number,
  day: number,
  dosesToday: number,
  targetMs: number,
): number[] {
  let streakTaken = 0;
  let streakMissed = 0;
  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i].event === "taken") {
      if (streakMissed > 0) break;
      streakTaken++;
    } else {
      if (streakTaken > 0) break;
      streakMissed++;
    }
  }

  const takenRecent = history.filter((h) => h.event === "taken").slice(-10);
  const avgPunc = takenRecent.length
    ? takenRecent.reduce(
        (a, h) =>
          a +
          Math.abs(
            new Date(h.occurred_at).getTime() -
              new Date(h.scheduled_for).getTime(),
          ) /
            60_000,
        0,
      ) / takenRecent.length
    : 0;

  const weekAgo = targetMs - 7 * 86_400_000;
  const window = history.filter(
    (h) => new Date(h.scheduled_for).getTime() >= weekAgo,
  );
  const adherence7d = window.length
    ? window.filter((h) => h.event === "taken").length / window.length
    : 0.8;

  const isWeekend = day === 0 || day === 6 ? 1 : 0;
  return [
    hour / 24,
    day / 7,
    isWeekend,
    Math.min(streakTaken, 10) / 10,
    Math.min(streakMissed, 10) / 10,
    Math.min(avgPunc, 60) / 60,
    Math.max(0, Math.min(1, adherence7d)),
    Math.min(dosesToday, 5) / 5,
  ];
}

/**
 * Build (features, labels) for supervised training from a patient's real
 * history. Each event's features are derived ONLY from events before it.
 */
export function extractFeatures(events: DoseEvent[]): {
  features: number[][];
  labels: number[];
} {
  const sorted = [...events].sort(
    (a, b) =>
      new Date(a.scheduled_for).getTime() - new Date(b.scheduled_for).getTime(),
  );

  const features: number[][] = [];
  const labels: number[] = [];

  for (let i = 0; i < sorted.length; i++) {
    const ev = sorted[i];
    const history = sorted.slice(0, i);
    const { hour, day, dateKey } = mytParts(ev.scheduled_for);
    const dosesToday = history.filter(
      (h) => mytParts(h.scheduled_for).dateKey === dateKey,
    ).length;
    features.push(
      buildVector(
        history,
        hour,
        day,
        dosesToday,
        new Date(ev.scheduled_for).getTime(),
      ),
    );
    labels.push(ev.event === "taken" ? 1 : 0);
  }

  return { features, labels };
}

/** Features for the NEXT upcoming dose (for live prediction). */
export function predictFeatures(
  events: DoseEvent[],
  nextHour: number,
  nextDay: number,
): number[] {
  const sorted = [...events].sort(
    (a, b) =>
      new Date(a.scheduled_for).getTime() - new Date(b.scheduled_for).getTime(),
  );
  const todayKey = new Intl.DateTimeFormat("en-CA", { timeZone: KL }).format(
    new Date(),
  );
  const dosesToday = sorted.filter(
    (h) => mytParts(h.scheduled_for).dateKey === todayKey,
  ).length;
  return buildVector(sorted, nextHour, nextDay, dosesToday, Date.now());
}
