-- ============================================================
-- AAYAAM HOSPITAL TRIAGE AI — COMPLETE SCHEMA (All Phases)
-- Run this in Supabase SQL Editor. Safe to re-run (idempotent).
-- ============================================================

-- ── Core tables ──────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS patients (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name         text NOT NULL,
  age          int  NOT NULL,
  language     text NOT NULL DEFAULT 'English',
  created_at   timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS visits (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id           uuid REFERENCES patients(id),
  elevenlabs_conv_id   text,
  status               text DEFAULT 'in_progress',
  -- Phase 2: scoring
  score                int,
  queue                text,
  queue_slot           int,
  estimated_wait_mins  int,
  score_breakdown      jsonb,
  red_flags            jsonb,
  started_at           timestamptz DEFAULT now(),
  triaged_at           timestamptz,
  -- Phase 3: doctor brief
  pre_visit_brief      jsonb,
  brief_generated_at   timestamptz,
  -- Phase 5: lifecycle
  escalated            boolean DEFAULT false,
  escalated_from       text,
  escalated_at         timestamptz,
  called_at            timestamptz,
  completed_at         timestamptz
);

CREATE TABLE IF NOT EXISTS conversation_messages (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id          uuid REFERENCES visits(id),
  role              text NOT NULL,
  message           text NOT NULL,
  source            text,
  turn_number       int,
  symptoms_snapshot jsonb,
  created_at        timestamptz DEFAULT now()
);

-- Phase 4: emergency alerts
CREATE TABLE IF NOT EXISTS alerts (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id        uuid REFERENCES visits(id),
  patient_name    text NOT NULL,
  score           int  DEFAULT 0,
  queue           text DEFAULT 'EMERGENCY',
  chief_complaint text,
  alert_type      text DEFAULT 'EMERGENCY',
  acknowledged    boolean DEFAULT false,
  created_at      timestamptz DEFAULT now()
);

-- ── Add any missing columns to existing tables ───────────────
-- (safe if table already exists from a previous run)

ALTER TABLE visits
  ADD COLUMN IF NOT EXISTS pre_visit_brief     jsonb,
  ADD COLUMN IF NOT EXISTS brief_generated_at  timestamptz,
  ADD COLUMN IF NOT EXISTS escalated           boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS escalated_from      text,
  ADD COLUMN IF NOT EXISTS escalated_at        timestamptz,
  ADD COLUMN IF NOT EXISTS called_at           timestamptz,
  ADD COLUMN IF NOT EXISTS completed_at        timestamptz,
  -- Phase 6: effective_priority formula tracking
  ADD COLUMN IF NOT EXISTS times_pushed_back   int     DEFAULT 0,
  ADD COLUMN IF NOT EXISTS protected           boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS ever_escalated      boolean DEFAULT false;

-- ── Realtime subscriptions ────────────────────────────────────
ALTER TABLE visits  REPLICA IDENTITY FULL;
ALTER TABLE alerts  REPLICA IDENTITY FULL;

-- ── Enable Realtime on both tables ───────────────────────────
-- Run these in Supabase dashboard → Database → Replication
-- if not already enabled:
--   supabase_realtime publication → visits ✓
--   supabase_realtime publication → alerts ✓
