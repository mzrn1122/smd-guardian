-- =====================================================================
-- Guardian SDM — Supabase Schema
-- Run this in the Supabase SQL editor for a fresh project
-- =====================================================================

create extension if not exists "uuid-ossp";
create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- PROFILES — links to auth.users
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  role text not null default 'caregiver' check (role in ('admin', 'caregiver')),
  -- Caregiver-specific fields (filled during onboarding)
  gender text check (gender in ('male','female','other','prefer_not')),
  phone text,
  relationship text,        -- e.g. 'son', 'daughter', 'spouse', 'nurse'
  occupation text,
  home_address text,
  company_address text,
  onboarding_complete boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', new.email));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- PATIENTS — owned by caregiver
-- ---------------------------------------------------------------------
create table if not exists public.patients (
  id uuid primary key default uuid_generate_v4(),
  caregiver_id uuid not null references public.profiles(id) on delete cascade,
  full_name text not null,
  date_of_birth date not null,
  biological_sex text check (biological_sex in ('male','female','other','prefer_not')),
  height_cm numeric,
  weight_kg numeric,
  primary_condition text,
  ethnicity text,
  religion text,
  address text,
  state text,
  klinik_kesihatan text,
  guardian_name text,
  guardian_relationship text,
  guardian_phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_patients_caregiver on public.patients(caregiver_id);

-- ---------------------------------------------------------------------
-- MEDICATIONS
-- ---------------------------------------------------------------------
create table if not exists public.medications (
  id uuid primary key default uuid_generate_v4(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  name text not null,
  dosage text,
  frequency text check (frequency in ('daily','twice_daily','weekly','as_needed')),
  times text[] default '{}',
  slot_number int check (slot_number between 1 and 31),
  instructions text,
  active boolean not null default true,
  start_date date not null default current_date,
  end_date date,
  created_at timestamptz not null default now()
);
create index if not exists idx_medications_patient on public.medications(patient_id);

-- ---------------------------------------------------------------------
-- DEVICES (Raspberry Pi Pico 2 W)
-- ---------------------------------------------------------------------
create table if not exists public.devices (
  id uuid primary key default uuid_generate_v4(),
  device_id text unique not null,
  patient_id uuid references public.patients(id) on delete set null,
  status text not null default 'offline' check (status in ('online','offline','warning','error')),
  rssi int,
  battery int check (battery between 0 and 100),
  firmware_version text,
  uptime_seconds int,
  last_heartbeat timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_devices_patient on public.devices(patient_id);
create index if not exists idx_devices_heartbeat on public.devices(last_heartbeat desc);

-- ---------------------------------------------------------------------
-- DOSE EVENTS — every triple-check dispense
-- ---------------------------------------------------------------------
create table if not exists public.dose_events (
  id uuid primary key default uuid_generate_v4(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  medication_id uuid references public.medications(id) on delete set null,
  device_id text not null,
  event text not null check (event in ('taken','missed','skipped')),
  scheduled_for timestamptz not null,
  occurred_at timestamptz not null default now(),
  verified_face boolean not null default false,
  verified_ir boolean not null default false,
  verified_load boolean not null default false,
  confidence numeric check (confidence between 0 and 1),
  remaining_stock int,
  raw_metrics jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_dose_patient_time on public.dose_events(patient_id, occurred_at desc);
create index if not exists idx_dose_raw_metrics on public.dose_events using gin (raw_metrics);

-- ---------------------------------------------------------------------
-- INVENTORY — virtual + physical stock per patient
-- ---------------------------------------------------------------------
create table if not exists public.inventory (
  id uuid primary key default uuid_generate_v4(),
  patient_id uuid unique not null references public.patients(id) on delete cascade,
  virtual_stock int not null default 60,
  physical_slots int not null default 31,
  refill_threshold int not null default 7,
  last_refilled timestamptz,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- APPOINTMENTS
-- ---------------------------------------------------------------------
create table if not exists public.appointments (
  id uuid primary key default uuid_generate_v4(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  title text not null,
  scheduled_at timestamptz not null,
  duration_minutes int default 30,
  location text,
  notes text,
  status text default 'scheduled' check (status in ('scheduled','completed','cancelled','missed')),
  created_at timestamptz not null default now()
);
create index if not exists idx_appointments_patient on public.appointments(patient_id, scheduled_at);

-- ---------------------------------------------------------------------
-- HARDWARE ERRORS
-- ---------------------------------------------------------------------
create table if not exists public.hardware_errors (
  id uuid primary key default uuid_generate_v4(),
  device_id text not null,
  severity text check (severity in ('info','warning','error','critical')),
  code text,
  message text,
  resolved boolean not null default false,
  occurred_at timestamptz not null default now()
);

-- =====================================================================
-- ROW LEVEL SECURITY
-- =====================================================================

alter table public.profiles enable row level security;
alter table public.patients enable row level security;
alter table public.medications enable row level security;
alter table public.devices enable row level security;
alter table public.dose_events enable row level security;
alter table public.inventory enable row level security;
alter table public.appointments enable row level security;
alter table public.hardware_errors enable row level security;

-- PROFILES: self-access
drop policy if exists profiles_self_select on public.profiles;
create policy profiles_self_select on public.profiles
  for select using (id = auth.uid());
drop policy if exists profiles_self_update on public.profiles;
create policy profiles_self_update on public.profiles
  for update using (id = auth.uid());

-- Helper: is current user admin?
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  );
$$;

-- PATIENTS: caregiver owns, admin sees all
drop policy if exists patients_owner on public.patients;
create policy patients_owner on public.patients
  for all using (caregiver_id = auth.uid() or public.is_admin())
  with check (caregiver_id = auth.uid() or public.is_admin());

-- Patient-scoped tables follow same pattern
drop policy if exists medications_via_patient on public.medications;
create policy medications_via_patient on public.medications
  for all using (
    patient_id in (select id from public.patients where caregiver_id = auth.uid())
    or public.is_admin()
  );

drop policy if exists dose_events_via_patient on public.dose_events;
create policy dose_events_via_patient on public.dose_events
  for select using (
    patient_id in (select id from public.patients where caregiver_id = auth.uid())
    or public.is_admin()
  );
-- Inserts to dose_events come from service-role (device ingestion), not user

drop policy if exists inventory_via_patient on public.inventory;
create policy inventory_via_patient on public.inventory
  for all using (
    patient_id in (select id from public.patients where caregiver_id = auth.uid())
    or public.is_admin()
  );

drop policy if exists appointments_via_patient on public.appointments;
create policy appointments_via_patient on public.appointments
  for all using (
    patient_id in (select id from public.patients where caregiver_id = auth.uid())
    or public.is_admin()
  );

-- DEVICES: caregivers see their patient's device, admin sees all
drop policy if exists devices_via_patient on public.devices;
create policy devices_via_patient on public.devices
  for select using (
    patient_id in (select id from public.patients where caregiver_id = auth.uid())
    or public.is_admin()
  );

-- HARDWARE ERRORS: admin only
drop policy if exists hardware_errors_admin on public.hardware_errors;
create policy hardware_errors_admin on public.hardware_errors
  for select using (public.is_admin());

-- =====================================================================
-- REALTIME
-- =====================================================================
-- In Supabase dashboard, enable realtime for: dose_events, devices, hardware_errors, inventory
alter publication supabase_realtime add table public.dose_events;
alter publication supabase_realtime add table public.devices;
alter publication supabase_realtime add table public.hardware_errors;
alter publication supabase_realtime add table public.inventory;

-- =====================================================================
-- UPDATED_AT TRIGGERS
-- =====================================================================
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;

drop trigger if exists trg_patients_updated on public.patients;
create trigger trg_patients_updated before update on public.patients
  for each row execute function public.set_updated_at();

drop trigger if exists trg_devices_updated on public.devices;
create trigger trg_devices_updated before update on public.devices
  for each row execute function public.set_updated_at();

drop trigger if exists trg_inventory_updated on public.inventory;
create trigger trg_inventory_updated before update on public.inventory
  for each row execute function public.set_updated_at();
