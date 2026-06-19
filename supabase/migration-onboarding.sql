-- =====================================================================
-- MIGRATION: Add onboarding fields to profiles & patients
-- Run this in the Supabase SQL editor
-- =====================================================================

-- ── Caregiver profile fields ──
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS gender text CHECK (gender IN ('male','female','other','prefer_not')),
  ADD COLUMN IF NOT EXISTS phone text,
  ADD COLUMN IF NOT EXISTS relationship text,
  ADD COLUMN IF NOT EXISTS occupation text,
  ADD COLUMN IF NOT EXISTS home_address text,
  ADD COLUMN IF NOT EXISTS company_address text,
  ADD COLUMN IF NOT EXISTS onboarding_complete boolean NOT NULL DEFAULT false;

-- ── Patient fields ──
ALTER TABLE public.patients
  ADD COLUMN IF NOT EXISTS state text,
  ADD COLUMN IF NOT EXISTS klinik_kesihatan text;

-- ── Allow caregivers to INSERT into patients (needed for onboarding) ──
-- The existing RLS policy "patients_owner" already covers INSERT via with check,
-- but let's make sure profiles can be updated by the owner
DROP POLICY IF EXISTS profiles_self_update ON public.profiles;
CREATE POLICY profiles_self_update ON public.profiles
  FOR UPDATE USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- ── Allow INSERT on patients by the caregiver ──
-- Existing policy uses FOR ALL which covers INSERT, but verify it exists:
DROP POLICY IF EXISTS patients_owner ON public.patients;
CREATE POLICY patients_owner ON public.patients
  FOR ALL USING (caregiver_id = auth.uid() OR public.is_admin())
  WITH CHECK (caregiver_id = auth.uid() OR public.is_admin());
