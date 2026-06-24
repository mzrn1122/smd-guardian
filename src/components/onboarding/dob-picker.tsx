"use client";

import { useEffect, useMemo, useState } from "react";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const selectClass =
  "flex h-11 w-full rounded-lg border border-input bg-background/40 px-3 py-2 text-sm focus-visible:outline-none focus-visible:shadow-[0_0_0_1px_hsl(var(--guardian-cyan)/0.5)]";

/**
 * Friendly date-of-birth input — three dropdowns (day / month / year) instead
 * of the native date picker, which is painful for old birth dates because you
 * have to page the calendar back decade by decade. Emits an ISO "YYYY-MM-DD"
 * string up to the parent only once all three parts are chosen.
 */
export function DobPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (iso: string) => void;
}) {
  // Local state holds each part independently, so a partial selection (e.g.
  // only the day) sticks instead of being wiped while the date is incomplete.
  const [day, setDay] = useState("");
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");

  // Hydrate from an incoming value (e.g. when editing an existing date).
  useEffect(() => {
    if (value) {
      const [y, m, d] = value.split("-");
      setYear(y ?? "");
      setMonth(String(Number(m)));
      setDay(String(Number(d)));
    }
    // Only sync when the external value actually changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const thisYear = new Date().getFullYear();
  // Reasonable human range: 120 years back. Newest first (patients skew older).
  const years = useMemo(
    () => Array.from({ length: 121 }, (_, i) => thisYear - i),
    [thisYear],
  );

  // Days available depend on the chosen month/year (handles Feb / 30-day months).
  const daysInMonth = useMemo(() => {
    const m = Number(month);
    const y = Number(year);
    if (!m || !y) return 31;
    return new Date(y, m, 0).getDate();
  }, [month, year]);
  const days = useMemo(
    () => Array.from({ length: daysInMonth }, (_, i) => i + 1),
    [daysInMonth],
  );

  const age = useMemo(() => {
    const d = Number(day), m = Number(month), y = Number(year);
    if (!d || !m || !y) return null;
    const dob = new Date(y, m - 1, d);
    const now = new Date();
    let a = now.getFullYear() - dob.getFullYear();
    const mm = now.getMonth() - dob.getMonth();
    if (mm < 0 || (mm === 0 && now.getDate() < dob.getDate())) a--;
    return a >= 0 && a <= 120 ? a : null;
  }, [day, month, year]);

  // Whenever a part changes, recompute and push the ISO date up (or "" if not
  // yet complete). Clamps the day if the month/year has fewer days.
  function update(nextDay: string, nextMonth: string, nextYear: string) {
    const d = Number(nextDay), m = Number(nextMonth), y = Number(nextYear);
    let dd = nextDay;
    if (d && m && y) {
      const maxDay = new Date(y, m, 0).getDate();
      if (d > maxDay) dd = String(maxDay);
    }
    setDay(dd);
    setMonth(nextMonth);
    setYear(nextYear);

    if (Number(dd) && m && y) {
      onChange(
        `${y}-${String(m).padStart(2, "0")}-${String(Number(dd)).padStart(2, "0")}`,
      );
    } else {
      onChange("");
    }
  }

  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-3 gap-2">
        <select
          aria-label="Day"
          className={selectClass}
          value={day}
          onChange={(e) => update(e.target.value, month, year)}
        >
          <option value="">Day</option>
          {days.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
        <select
          aria-label="Month"
          className={selectClass}
          value={month}
          onChange={(e) => update(day, e.target.value, year)}
        >
          <option value="">Month</option>
          {MONTHS.map((name, i) => (
            <option key={name} value={i + 1}>{name}</option>
          ))}
        </select>
        <select
          aria-label="Year"
          className={selectClass}
          value={year}
          onChange={(e) => update(day, month, e.target.value)}
        >
          <option value="">Year</option>
          {years.map((y) => (
            <option key={y} value={y}>{y}</option>
          ))}
        </select>
      </div>
      {age !== null && (
        <p className="text-xs text-muted-foreground">
          Age: <span className="font-medium text-foreground">{age}</span> years old
        </p>
      )}
    </div>
  );
}
