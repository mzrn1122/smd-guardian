-- =====================================================================
-- MIGRATION: Add raw_metrics jsonb to dose_events
-- Run this in the Supabase SQL editor
--
-- Purpose: dashboard + downloadable reports query the normalized
-- verified_* columns; full per-step device telemetry (5-sensor
-- sequence + alerts, captured on the Pico's SD card with a DS3231
-- timestamp) is preserved verbatim here for future ML training.
-- =====================================================================

ALTER TABLE public.dose_events
  ADD COLUMN IF NOT EXISTS raw_metrics jsonb;

-- GIN index so future ML / forensic queries can filter inside the blob
-- (e.g. raw_metrics -> 'alerts' ->> 'motor_jammed') without a full scan.
CREATE INDEX IF NOT EXISTS idx_dose_raw_metrics
  ON public.dose_events USING gin (raw_metrics);
