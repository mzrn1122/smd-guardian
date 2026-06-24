-- ─────────────────────────────────────────────────────────────────────────
--  Guardian — realistic demo seed
--  Run in Supabase Dashboard → SQL Editor (after clean-demo-data.sql if needed).
--
--  Generates ~30 days of believable dose history for your most-recent patient,
--  built from their ACTUAL medication schedules:
--    • ~93% adherence normally (a polished, credible story)
--    • one rougher week (9–13 days ago) so the calendar + risk model have a
--      real pattern to show — not a boringly perfect wall of green
--    • evenings slightly weaker than mornings (realistic behaviour)
--    • taken doses get sensor-verification flags + a confidence score
--  Only seeds PAST slots, so "today/future" on the calendar stays correct.
-- ─────────────────────────────────────────────────────────────────────────
do $$
declare
  p_id uuid;
  dev  text;
begin
  -- Target the real demo patient by name (not "most recent"), so test patients
  -- created later don't get seeded by mistake.
  select id into p_id
  from patients
  where full_name ilike '%mazrini%'
  order by created_at desc
  limit 1;
  if p_id is null then
    raise notice 'Patient "Mazrini" not found — check the name in the patients table.';
    return;
  end if;

  select device_id into dev from devices where patient_id = p_id order by created_at desc limit 1;
  if dev is null then dev := 'GRD-DEMO-01'; end if;

  -- Clean slate for this patient so the seed isn't mixed with old junk.
  delete from dose_events where patient_id = p_id;

  insert into dose_events
    (patient_id, medication_id, device_id, event, scheduled_for, occurred_at,
     verified_face, verified_ir, verified_load, confidence, remaining_stock)
  select
    p_id,
    g.med_id,
    dev,
    case
      when g.r < g.take_prob then 'taken'
      when g.r < g.take_prob + 0.6 * (1 - g.take_prob) then 'missed'
      else 'skipped'
    end,
    g.sched,
    case
      when g.r < g.take_prob then g.sched + make_interval(mins => floor(random() * 18)::int)
      else g.sched + interval '30 minutes'
    end,
    (g.r < g.take_prob),
    (g.r < g.take_prob),
    (g.r < g.take_prob),
    case when g.r < g.take_prob then round((0.88 + random() * 0.11)::numeric, 2) else null end,
    greatest(3, 60 - (29 - g.d))::int
  from (
    select
      m.id as med_id,
      d as d,
      (((current_date - d) + t.slot::time)) at time zone 'Asia/Kuala_Lumpur' as sched,
      random() as r,
      (case when d between 9 and 13 then 0.55 else 0.93 end)
        - (case when extract(hour from t.slot::time) >= 17 then 0.07 else 0 end) as take_prob
    from medications m
      cross join lateral unnest(m.times) as t(slot)
      cross join generate_series(0, 29) as d
    where m.patient_id = p_id and m.active
  ) g
  where g.sched <= now();

  -- A healthy-but-not-infinite stock so "Refill In" shows a sensible figure.
  update inventory set virtual_stock = 42 where patient_id = p_id;

  raise notice 'Seeded dose history for patient %', p_id;
end $$;
