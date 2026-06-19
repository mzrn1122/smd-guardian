-- =====================================================================
-- Guardian SDM — Admin RBAC + Data-Minimisation Migration
-- ---------------------------------------------------------------------
-- Enforces a STRICT division of duties (PDPA 2010 — Security & Access
-- principles, data minimisation):
--
--   • Caregiver  → medical management for THEIR OWN patients only.
--   • Admin      → hardware / fleet maintenance only. NO access to any
--                  patient medical data, and NO device→patient linkage.
--
-- The boundary is enforced in the database (RLS), not just the UI, so a
-- compromised or curious admin session cannot read sensitive personal
-- data even by calling the API directly.
--
-- Run this AFTER schema.sql in the Supabase SQL editor.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Remove the admin override from every patient-scoped (medical) table.
--    Caregivers keep ownership access; admins lose it entirely.
-- ---------------------------------------------------------------------

drop policy if exists patients_owner on public.patients;
create policy patients_owner on public.patients
  for all using (caregiver_id = auth.uid())
  with check (caregiver_id = auth.uid());

drop policy if exists medications_via_patient on public.medications;
create policy medications_via_patient on public.medications
  for all using (
    patient_id in (select id from public.patients where caregiver_id = auth.uid())
  )
  with check (
    patient_id in (select id from public.patients where caregiver_id = auth.uid())
  );

drop policy if exists dose_events_via_patient on public.dose_events;
create policy dose_events_via_patient on public.dose_events
  for select using (
    patient_id in (select id from public.patients where caregiver_id = auth.uid())
  );

drop policy if exists inventory_via_patient on public.inventory;
create policy inventory_via_patient on public.inventory
  for all using (
    patient_id in (select id from public.patients where caregiver_id = auth.uid())
  )
  with check (
    patient_id in (select id from public.patients where caregiver_id = auth.uid())
  );

drop policy if exists appointments_via_patient on public.appointments;
create policy appointments_via_patient on public.appointments
  for all using (
    patient_id in (select id from public.patients where caregiver_id = auth.uid())
  )
  with check (
    patient_id in (select id from public.patients where caregiver_id = auth.uid())
  );

-- DEVICES base table: caregiver sees only their own patient's device.
-- Admins do NOT get direct table access (that would expose patient_id);
-- they read the sanitised fleet view via the function in section 3.
drop policy if exists devices_via_patient on public.devices;
create policy devices_via_patient on public.devices
  for select using (
    patient_id in (select id from public.patients where caregiver_id = auth.uid())
  );

-- ---------------------------------------------------------------------
-- 2. Hardware errors: admins may read AND resolve (no PII here).
-- ---------------------------------------------------------------------
drop policy if exists hardware_errors_admin on public.hardware_errors;
create policy hardware_errors_admin on public.hardware_errors
  for select using (public.is_admin());

drop policy if exists hardware_errors_admin_update on public.hardware_errors;
create policy hardware_errors_admin_update on public.hardware_errors
  for update using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- 3. Sanitised fleet view — operational telemetry ONLY, no patient_id.
--    SECURITY DEFINER so it can read the devices table, but it is gated
--    on is_admin() and projects away every column that could link a
--    device back to a person.
-- ---------------------------------------------------------------------
create or replace function public.admin_device_fleet()
returns table (
  device_id        text,
  status           text,
  rssi             int,
  battery          int,
  firmware_version text,
  uptime_seconds   int,
  last_heartbeat   timestamptz,
  created_at       timestamptz,
  open_errors      bigint
)
language sql
stable
security definer
set search_path = public
as $$
  select
    d.device_id,
    d.status,
    d.rssi,
    d.battery,
    d.firmware_version,
    d.uptime_seconds,
    d.last_heartbeat,
    d.created_at,
    (select count(*) from public.hardware_errors e
       where e.device_id = d.device_id and not e.resolved) as open_errors
  from public.devices d
  where public.is_admin()                 -- non-admins get zero rows
  order by d.last_heartbeat desc nulls last;
$$;

revoke all on function public.admin_device_fleet() from public, anon;
grant execute on function public.admin_device_fleet() to authenticated;

-- ---------------------------------------------------------------------
-- 4. Aggregate fleet KPIs — COUNTS ONLY (de-identified, so not personal
--    data under PDPA). active_patients is a headcount, never a list.
-- ---------------------------------------------------------------------
create or replace function public.admin_fleet_stats()
returns json
language sql
stable
security definer
set search_path = public
as $$
  select case when public.is_admin() then json_build_object(
    'total_devices',   (select count(*) from public.devices),
    'online',          (select count(*) from public.devices
                          where last_heartbeat > now() - interval '120 seconds'),
    'offline',         (select count(*) from public.devices
                          where last_heartbeat is null
                             or last_heartbeat <= now() - interval '120 seconds'),
    'open_errors',     (select count(*) from public.hardware_errors where not resolved),
    'low_battery',     (select count(*) from public.devices
                          where battery is not null and battery < 20),
    'active_patients', (select count(*) from public.patients)
  ) else null end;
$$;

revoke all on function public.admin_fleet_stats() from public, anon;
grant execute on function public.admin_fleet_stats() to authenticated;

-- ---------------------------------------------------------------------
-- 5. Audit log — accountability trail for admin actions (PDPA Security
--    Principle; supports the 2024 breach-notification duty).
-- ---------------------------------------------------------------------
create table if not exists public.audit_log (
  id          uuid primary key default uuid_generate_v4(),
  actor_id    uuid references public.profiles(id) on delete set null,
  actor_email text,
  action      text not null,
  target      text,
  detail      jsonb,
  created_at  timestamptz not null default now()
);
create index if not exists idx_audit_created on public.audit_log(created_at desc);

alter table public.audit_log enable row level security;
drop policy if exists audit_log_admin_select on public.audit_log;
create policy audit_log_admin_select on public.audit_log
  for select using (public.is_admin());
-- Rows are written only by SECURITY DEFINER functions / service role.

-- ---------------------------------------------------------------------
-- 6. Resolve-error action: updates the error AND records who did it.
-- ---------------------------------------------------------------------
create or replace function public.admin_resolve_error(p_error_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text;
begin
  if not public.is_admin() then
    raise exception 'not authorized';
  end if;

  update public.hardware_errors set resolved = true where id = p_error_id;

  select email into v_email from public.profiles where id = auth.uid();
  insert into public.audit_log (actor_id, actor_email, action, target)
  values (auth.uid(), v_email, 'resolve_error', p_error_id::text);
end;
$$;

revoke all on function public.admin_resolve_error(uuid) from public, anon;
grant execute on function public.admin_resolve_error(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 7. Promote a user to admin (run manually after they have signed up):
--
--   update public.profiles set role = 'admin' where email = 'you@admin.com';
--
-- Admins do not need caregiver onboarding — the /admin area skips it.
-- =====================================================================
