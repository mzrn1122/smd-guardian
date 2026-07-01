import { createClient } from "@/lib/supabase/server";
import { PatientStatusHero } from "@/components/dashboard/patient-status-hero";
import { StatStrip } from "@/components/dashboard/stat-strip";
import { UpcomingDosesList } from "@/components/dashboard/upcoming-doses-list";
import { AdherenceCalendar } from "@/components/dashboard/adherence-calendar";
import { UpcomingAppointments } from "@/components/dashboard/upcoming-appointments";
import { CareTip } from "@/components/dashboard/care-tip";
import { MicroLearning, type Concern } from "@/components/dashboard/micro-learning";
import { RiskGauge } from "@/components/dashboard/risk-gauge";
import { SectionHeading } from "@/components/dashboard/section-heading";
import { WelcomeTour } from "@/components/dashboard/welcome-tour";
import { LiveRefresh } from "@/components/dashboard/live-refresh";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // ── Fetch patient for this caregiver ──
  const { data: patient } = await supabase
    .from("patients")
    .select("*")
    .eq("caregiver_id", user!.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .single();

    
  const patientName = patient?.full_name ?? "No Patient Registered";
  const patientCondition = patient?.primary_condition ?? "";

  // ── Fetch medications for this patient ──
  let nextDoseAt = "--:--";
  let nextDoseMed = "No medication";
  let totalScheduled = 0;
  const doses: {
    id: string;
    time: string;
    medication: string;
    dosage?: string;
    status: "upcoming" | "overdue" | "taken" | "missed" | "skipped";
  }[] = [];

  if (patient) {
    // ── "Now" and "today" must be Malaysia local, not the server clock ──
    // (a UTC server is 8h behind MYT, which made past doses look upcoming).
    const KL = "Asia/Kuala_Lumpur";
    const hhmm = (h: number, m: number) =>
      `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
    const klTime = new Date().toLocaleTimeString("en-GB", {
      timeZone: KL,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    const [nowH, nowM] = klTime.split(":").map(Number);
    const nowMinutes = nowH * 60 + nowM;

    // Start of *today* in MYT, so we only reconcile against today's events.
    const klDate = new Date().toLocaleDateString("en-CA", { timeZone: KL });
    const startOfDay = new Date(`${klDate}T00:00:00+08:00`).toISOString();

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);

    // ── Every query below depends only on patient.id + the date constants
    // above, never on each other. Firing them sequentially was a 6-deep
    // round-trip waterfall that stalled every navigation; run them in
    // parallel instead. ──
    const [
      { data: meds },
      { data: todayEvents },
      { count: takenCount },
      { data: device },
      { data: inventory },
      { count: takenWeek },
    ] = await Promise.all([
      supabase
        .from("medications")
        .select("*")
        .eq("patient_id", patient.id)
        .eq("active", true)
        .order("created_at"),
      supabase
        .from("dose_events")
        .select("medication_id, event, scheduled_for")
        .eq("patient_id", patient.id)
        .gte("scheduled_for", startOfDay),
      supabase
        .from("dose_events")
        .select("*", { count: "exact", head: true })
        .eq("patient_id", patient.id)
        .eq("event", "taken")
        .gte("occurred_at", todayStart.toISOString()),
      supabase
        .from("devices")
        .select("status, last_heartbeat")
        .eq("patient_id", patient.id)
        .order("last_heartbeat", { ascending: false, nullsFirst: false })
        .limit(1)
        .single(),
      supabase
        .from("inventory")
        .select("virtual_stock")
        .eq("patient_id", patient.id)
        .single(),
      supabase
        .from("dose_events")
        .select("*", { count: "exact", head: true })
        .eq("patient_id", patient.id)
        .eq("event", "taken")
        .gte("occurred_at", weekAgo.toISOString()),
    ]);

    if (meds && meds.length > 0) {
      // Map each event to its slot: "<medId>|<HH:MM MYT of scheduled_for>".
      const eventBySlot = new Map<string, "taken" | "missed" | "skipped">();
      for (const e of todayEvents ?? []) {
        if (!e.medication_id || !e.scheduled_for) continue;
        const t = new Date(e.scheduled_for).toLocaleTimeString("en-GB", {
          timeZone: KL,
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        });
        eventBySlot.set(`${e.medication_id}|${t}`, e.event);
      }

      for (const med of meds) {
        const times: string[] = med.times ?? [];
        for (const t of times) {
          totalScheduled++;
          const parsed = parseTime(t);
          const medMinutes = parsed ? parsed.hours * 60 + parsed.minutes : 0;
          const slotKey = parsed
            ? `${med.id}|${hhmm(parsed.hours, parsed.minutes)}`
            : `${med.id}|${t}`;

          const recorded = eventBySlot.get(slotKey);
          const status = recorded
            ? recorded // taken | missed | skipped
            : medMinutes >= nowMinutes
            ? "upcoming"
            : "overdue"; // time passed but the device logged nothing yet

          doses.push({
            id: `${med.id}-${t}`,
            time: t,
            medication: med.name,
            dosage: med.dosage ?? undefined,
            status,
          });
        }
      }

      // Sort by time
      doses.sort((a, b) => {
        const ta = parseTime(a.time);
        const tb = parseTime(b.time);
        return (ta ? ta.hours * 60 + ta.minutes : 0) - (tb ? tb.hours * 60 + tb.minutes : 0);
      });

      // Next dose = earliest slot still genuinely upcoming today
      const upcoming = doses.find((d) => d.status === "upcoming");
      if (upcoming) {
        nextDoseAt = upcoming.time;
        nextDoseMed = upcoming.medication;
      } else if (doses.length > 0) {
        // Nothing left today — show the first slot (tomorrow's first dose)
        nextDoseAt = doses[0].time;
        nextDoseMed = doses[0].medication;
      }
    }

    // ── Doses taken today ──
    var dosesToday = `${takenCount ?? 0} / ${totalScheduled || 0}`;

    // ── Device status ──
    // Same liveness rule as the Insights page: the devices.status column is
    // only ever set to "online"/"error" and never reset to offline on its
    // own, so trust it ONLY if a heartbeat arrived in the last 120s.
    const heartbeatStale = device?.last_heartbeat
      ? Date.now() - new Date(device.last_heartbeat).getTime() > 120_000
      : true;
    var deviceOnline = device?.status === "online" && !heartbeatStale;

    // ── Inventory: rough estimate, virtual_stock / scheduled_per_day ──
    const dailyDoses = totalScheduled || 1;
    var daysToRefill = inventory?.virtual_stock
      ? Math.floor(inventory.virtual_stock / dailyDoses)
      : 0;

    // ── Adherence (7 days) ──
    const scheduledWeek = totalScheduled * 7;
    var adherenceWeek =
      scheduledWeek > 0
        ? `${Math.round(((takenWeek ?? 0) / scheduledWeek) * 100)}%`
        : "—";
  } else {
    var dosesToday = "0 / 0";
    var deviceOnline = false;
    var daysToRefill = 0;
    var adherenceWeek = "—";
  }

  // Determine status heuristic
  const status: "stable" | "warning" | "critical" = !patient
    ? "stable"
    : adherenceWeek === "—"
    ? "stable"
    : parseInt(adherenceWeek) >= 80
    ? "stable"
    : parseInt(adherenceWeek) >= 50
    ? "warning"
    : "critical";

  // ── Orientation: greeting + the single most important thing to look at ──
  const KL_TZ = "Asia/Kuala_Lumpur";
  const klHour = parseInt(
    new Date().toLocaleTimeString("en-GB", {
      timeZone: KL_TZ,
      hour: "2-digit",
      hour12: false,
    }),
    10,
  );
  const greeting =
    klHour < 12 ? "Good morning" : klHour < 18 ? "Good afternoon" : "Good evening";
  const todayStr = new Date().toLocaleDateString("en-MY", {
    timeZone: KL_TZ,
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const overdueCount = doses.filter((d) => d.status === "overdue").length;
  const attention: { tone: "good" | "warning" | "critical" | "neutral"; text: string } =
    !patient
      ? { tone: "neutral", text: "No patient registered yet — add a patient to begin monitoring." }
      : !deviceOnline
      ? { tone: "warning", text: "Dispenser offline — check the device connection." }
      : overdueCount > 0
      ? {
          tone: "critical",
          text: `${overdueCount} dose${overdueCount > 1 ? "s" : ""} overdue — follow up now.`,
        }
      : daysToRefill > 0 && daysToRefill <= 3
      ? {
          tone: "warning",
          text: `Medication runs out in ${daysToRefill} day${daysToRefill > 1 ? "s" : ""} — arrange a refill.`,
        }
      : status === "critical"
      ? { tone: "critical", text: "Adherence is low this week — review the schedule." }
      : status === "warning"
      ? { tone: "warning", text: "Adherence needs attention this week." }
      : { tone: "good", text: "Everything on track — nothing needs your attention." };

  const toneStyle = {
    good: "text-emerald-500 border-emerald-500/30 bg-emerald-500/5",
    warning: "text-amber-500 border-amber-500/30 bg-amber-500/5",
    critical: "text-red-500 border-red-500/30 bg-red-500/5",
    neutral: "text-muted-foreground border-border bg-muted/30",
  }[attention.tone];
  const toneDot = {
    good: "bg-emerald-500",
    warning: "bg-amber-500",
    critical: "bg-red-500",
    neutral: "bg-muted-foreground",
  }[attention.tone];

  // Drives the tailored microlearning card: surface (and escalate) a 30-second
  // guide when the telemetry suggests a flare is more likely.
  const concern: Concern =
    overdueCount > 0
      ? "missed"
      : patient && !deviceOnline
        ? "offline"
        : status === "critical" || status === "warning"
          ? "low_adherence"
          : null;

  return (
    <>
      <div className="space-y-6 animate-fade-up">
        <LiveRefresh intervalMs={15_000} />

        {/* ── Orientation bar — read this first: who, when, and what (if
            anything) needs attention. Calm by design so the colored verdict
            chip is the single thing that pulls the eye. ── */}
        <div className="surface flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-4 sm:px-6">
          <div>
            <p className="terminal text-[10px] uppercase tracking-[0.28em] text-muted-foreground">
              {greeting} · {todayStr}
            </p>
            <p className="mt-1 font-display text-lg font-semibold">
              Monitoring{" "}
              <span className="text-primary">{patientName}</span>
            </p>
          </div>
          <div
            className={`inline-flex items-center gap-2.5 rounded-full border px-4 py-2 ${toneStyle}`}
          >
            <span className="relative flex h-2 w-2">
              {attention.tone !== "good" && attention.tone !== "neutral" && (
                <span
                  className={`absolute inline-flex h-full w-full animate-ping rounded-full ${toneDot} opacity-60`}
                />
              )}
              <span
                className={`relative inline-flex h-2 w-2 rounded-full ${toneDot}`}
              />
            </span>
            <span className="text-xs font-semibold">{attention.text}</span>
          </div>
        </div>

        {/* 01 — Patient status (the focal point) */}
        <section className="space-y-3">
          <SectionHeading index="01" title="Patient Status" hint="live" />
          <PatientStatusHero
            patientName={patientName}
            status={status}
            nextDoseAt={nextDoseAt}
            nextDoseMed={nextDoseMed}
          />
        </section>

        {/* 02 — Quick KPIs */}
        <section className="space-y-3">
          <SectionHeading index="02" title="Today at a Glance" />
          <StatStrip
            dosesToday={dosesToday}
            adherenceWeek={adherenceWeek}
            daysToRefill={daysToRefill}
            deviceOnline={deviceOnline}
          />
        </section>

        {/* Asymmetric 2:1 — numbered left column is the actionable scan path
            (schedule, then adherence history); the un-numbered right rail is
            supporting context, signalling lower priority by design. */}
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <section className="space-y-3">
              <SectionHeading index="03" title="Today's Schedule" hint="doses" />
              <UpcomingDosesList doses={doses.length > 0 ? doses : []} />
            </section>
            <section className="space-y-3">
              <SectionHeading index="04" title="Adherence" hint="last 30 days" />
              <AdherenceCalendar patientId={patient?.id} />
            </section>
          </div>
          <div className="space-y-6">
            <section className="space-y-3">
              <SectionHeading title="Appointments" />
              <UpcomingAppointments patientId={patient?.id} />
            </section>
            {patient && (
              <section className="space-y-3">
                <SectionHeading title="Predictive Risk" hint="ML · next dose" />
                <RiskGauge patientId={patient.id} />
              </section>
            )}
            <section className="space-y-3">
              <SectionHeading title="Care Guide" hint="tailored" />
              <MicroLearning condition={patientCondition} concern={concern} />
            </section>
            <section className="space-y-3">
              <SectionHeading title="Care Note" />
              <CareTip />
            </section>
          </div>
        </div>
      </div>

      {/* First-time guided welcome tour */}
      <WelcomeTour />
    </>
  );
}

function parseTime(raw: string): { hours: number; minutes: number } | null {
  const m = raw.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!m) return null;
  let hours = parseInt(m[1], 10);
  const minutes = parseInt(m[2], 10);
  const meridiem = m[3]?.toUpperCase();
  if (meridiem === "PM" && hours < 12) hours += 12;
  if (meridiem === "AM" && hours === 12) hours = 0;
  return { hours, minutes };
}