-- =====================================================================
-- MIGRATION: Widen dispenser slots from 7 to 31 compartments
-- Matches CAROUSEL_CAPACITY in the Pico firmware (31-slot carousel).
-- Run this in the Supabase SQL editor.
-- =====================================================================

-- ── medications.slot_number: allow 1..31 ──
ALTER TABLE public.medications
  DROP CONSTRAINT IF EXISTS medications_slot_number_check;

ALTER TABLE public.medications
  ADD CONSTRAINT medications_slot_number_check
  CHECK (slot_number BETWEEN 1 AND 31);

-- ── inventory.physical_slots: bump the default for new rows ──
ALTER TABLE public.inventory
  ALTER COLUMN physical_slots SET DEFAULT 31;

-- Existing dispensers that were provisioned with the old 7-slot default.
UPDATE public.inventory SET physical_slots = 31 WHERE physical_slots = 7;
