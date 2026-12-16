-- Migration: Relax journeys owner_id foreign key constraint to support dev mode and hybrid auth
ALTER TABLE public.journeys DROP CONSTRAINT IF EXISTS journeys_owner_id_fkey;

-- Ensure journey_milestones has is_completed and proper defaults
ALTER TABLE public.journey_milestones
  ADD COLUMN IF NOT EXISTS is_completed BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;
