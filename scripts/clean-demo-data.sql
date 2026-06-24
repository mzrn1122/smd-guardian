-- ─────────────────────────────────────────────────────────────────────────
--  Guardian — demo data cleanup
--  Run in the Supabase Dashboard → SQL Editor.
--  Removes the junk "test" telemetry so the dashboard / report present cleanly.
--
--  ⚠️  This DELETES rows. Run the SELECT previews FIRST and read the counts
--      before running any DELETE. Do it on a quiet moment, not mid-demo.
-- ─────────────────────────────────────────────────────────────────────────

-- STEP 0 — find your patient(s) so you know what you're keeping/clearing.
select id, full_name, caregiver_id, created_at
from patients
order by created_at desc;

-- ── PREVIEW: how much test data is there? ──
select 'dose_events'    as table, count(*) from dose_events
union all
select 'hardware_errors', count(*) from hardware_errors;


-- ═══════════════════════════════════════════════════════════════════════════
--  OPTION A — full reset (clears ALL telemetry for a clean slate before reseed)
--  Uncomment the block to run it.
-- ═══════════════════════════════════════════════════════════════════════════
-- begin;
--   delete from dose_events;
--   delete from hardware_errors;
--   -- optional: reset virtual stock so the refill figure looks sensible
--   -- update inventory set virtual_stock = 60;
-- commit;


-- ═══════════════════════════════════════════════════════════════════════════
--  OPTION B — scoped to ONE patient (keeps everyone else's data intact)
--  Replace the UUID below with the patient id from STEP 0.
-- ═══════════════════════════════════════════════════════════════════════════
-- begin;
--   delete from dose_events
--   where patient_id = '00000000-0000-0000-0000-000000000000';
--
--   delete from hardware_errors
--   where device_id in (
--     select device_id from devices
--     where patient_id = '00000000-0000-0000-0000-000000000000'
--   );
-- commit;


-- ═══════════════════════════════════════════════════════════════════════════
--  OPTION C — delete only OLD junk (keep recent realistic data)
--  Clears everything older than a cutoff date you pick.
-- ═══════════════════════════════════════════════════════════════════════════
-- begin;
--   delete from dose_events    where occurred_at < '2026-06-01';
--   delete from hardware_errors where occurred_at < '2026-06-01';
-- commit;
