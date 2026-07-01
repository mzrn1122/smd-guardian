-- =====================================================================
-- Guardian SDM — Admin Device-Lifecycle + Provisioning Migration
-- ---------------------------------------------------------------------
-- Adds the ACTIONS an admin is allowed to take, all of which stay inside
-- the PDPA boundary established by migration-admin-rbac.sql:
--
--   • Register a new dispenser            (device_id only — no patient)
--   • Flag / unflag a unit for maintenance
--   • Decommission a retired unit
--
-- Every function:
--   1. re-checks is_admin() server-side (UI cannot be trusted), and
--   2. records the action in audit_log (PDPA Security & Accountability).
--
-- None of these can read or write patient medical data — they operate on
-- the device fleet only.
--
-- Run this AFTER migration-admin-rbac.sql in the Supabase SQL editor.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0. Maintenance flag on devices (independent of the online/offline
--    heartbeat status — a unit can be "up" yet pulled for servicing).
-- ---------------------------------------------------------------------
alter table public.devices
  add column if not exists maintenance boolean not null default false;

-- ---------------------------------------------------------------------
-- 1. Shared audit helper — keeps every admin action's trail consistent.
-- ---------------------------------------------------------------------
create or replace function public._admin_audit(
  p_action text,
  p_target text,
  p_detail jsonb default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text;
begin
  select email into v_email from public.profiles where id = auth.uid();
  insert into public.audit_log (actor_id, actor_email, action, target, detail)
  values (auth.uid(), v_email, p_action, p_target, p_detail);
end;
$$;

revoke all on function public._admin_audit(text, text, jsonb) from public, anon;

-- ---------------------------------------------------------------------
-- 2. Re-create the sanitised fleet view to surface the maintenance flag.
--    Still NO patient_id — the privacy projection is unchanged.
--    NOTE: adding a column to RETURNS TABLE changes the function's return
--    type, which CREATE OR REPLACE cannot do — must DROP first.
-- ---------------------------------------------------------------------
drop function if exists public.admin_device_fleet();
create or replace function public.admin_device_fleet()
returns table (
  device_id        text,
  status           text,
  maintenance      boolean,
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
    d.maintenance,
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
-- 3. Register a new dispenser. device_id only; never linked to a patient
--    here (the caregiver claims/binds it on their side).
-- ---------------------------------------------------------------------
create or replace function public.admin_register_device(
  p_device_id text,
  p_firmware  text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id text := trim(p_device_id);
  v_fw text := nullif(trim(coalesce(p_firmware, '')), '');
begin
  if not public.is_admin() then
    raise exception 'not authorized';
  end if;
  if v_id is null or length(v_id) = 0 then
    raise exception 'device_id is required';
  end if;

  insert into public.devices (device_id, status, firmware_version, maintenance)
  values (v_id, 'offline', v_fw, false)
  on conflict (device_id) do nothing;

  if not found then
    raise exception 'device % already exists', v_id;
  end if;

  perform public._admin_audit(
    'register_device', v_id, jsonb_build_object('firmware', v_fw)
  );
end;
$$;

revoke all on function public.admin_register_device(text, text) from public, anon;
grant execute on function public.admin_register_device(text, text) to authenticated;

-- ---------------------------------------------------------------------
-- 4. Flag / unflag a unit for maintenance.
-- ---------------------------------------------------------------------
create or replace function public.admin_set_maintenance(
  p_device_id text,
  p_on        boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'not authorized';
  end if;

  update public.devices set maintenance = p_on where device_id = p_device_id;
  if not found then
    raise exception 'device % not found', p_device_id;
  end if;

  perform public._admin_audit(
    case when p_on then 'maintenance_on' else 'maintenance_off' end,
    p_device_id, null
  );
end;
$$;

revoke all on function public.admin_set_maintenance(text, boolean) from public, anon;
grant execute on function public.admin_set_maintenance(text, boolean) to authenticated;

-- ---------------------------------------------------------------------
-- 5. Decommission a retired unit. Removes the device row; dose history is
--    retained (dose_events.device_id is a free text column, not an FK).
-- ---------------------------------------------------------------------
create or replace function public.admin_decommission_device(
  p_device_id text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'not authorized';
  end if;

  delete from public.devices where device_id = p_device_id;
  if not found then
    raise exception 'device % not found', p_device_id;
  end if;

  perform public._admin_audit('decommission_device', p_device_id, null);
end;
$$;

revoke all on function public.admin_decommission_device(text) from public, anon;
grant execute on function public.admin_decommission_device(text) to authenticated;

-- ---------------------------------------------------------------------
-- 6. Self-heal: (re)create admin_fleet_stats. The Fleet Overview page
--    depends on it; if a prior migration left it absent the overview
--    crashes. Definition is identical to migration-admin-rbac.sql §4
--    (counts only — de-identified, not personal data under PDPA).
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
-- 7. Force PostgREST to refresh its schema cache so the API sees every
--    function above immediately (avoids transient PGRST202 errors).
-- ---------------------------------------------------------------------
notify pgrst, 'reload schema';
-- =====================================================================
