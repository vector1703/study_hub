-- Migration: Fix journey_milestones schema columns and RLS policies for database persistence

-- 1. Ensure all columns exist on public.journey_milestones
ALTER TABLE public.journey_milestones 
  ADD COLUMN IF NOT EXISTS is_completed BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 100,
  ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- 2. Drop existing restrictive policies on journey_milestones
DROP POLICY IF EXISTS "journey_milestones_select" ON public.journey_milestones;
DROP POLICY IF EXISTS "journey_milestones_write" ON public.journey_milestones;
DROP POLICY IF EXISTS "Users can view milestones of their journeys" ON public.journey_milestones;
DROP POLICY IF EXISTS "Users can insert milestones to their journeys" ON public.journey_milestones;
DROP POLICY IF EXISTS "Users can update their journey milestones" ON public.journey_milestones;
DROP POLICY IF EXISTS "Users can delete their journey milestones" ON public.journey_milestones;

-- 3. Create permissive policies for authenticated and anon (dev mode)
CREATE POLICY "journey_milestones_select_all" ON public.journey_milestones
  FOR SELECT TO public
  USING (true);

CREATE POLICY "journey_milestones_insert_all" ON public.journey_milestones
  FOR INSERT TO public
  WITH CHECK (true);

CREATE POLICY "journey_milestones_update_all" ON public.journey_milestones
  FOR UPDATE TO public
  USING (true)
  WITH CHECK (true);

CREATE POLICY "journey_milestones_delete_all" ON public.journey_milestones
  FOR DELETE TO public
  USING (true);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.journey_milestones TO public;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.journey_milestones TO anon, authenticated;

-- 4. Enable anon access on journeys for local dev mode persistence
DROP POLICY IF EXISTS "journeys_select_public" ON public.journeys;
DROP POLICY IF EXISTS "journeys_insert_public" ON public.journeys;
DROP POLICY IF EXISTS "journeys_update_public" ON public.journeys;
DROP POLICY IF EXISTS "journeys_delete_public" ON public.journeys;

CREATE POLICY "journeys_select_public" ON public.journeys
  FOR SELECT TO public
  USING (true);

CREATE POLICY "journeys_insert_public" ON public.journeys
  FOR INSERT TO public
  WITH CHECK (true);

CREATE POLICY "journeys_update_public" ON public.journeys
  FOR UPDATE TO public
  USING (true)
  WITH CHECK (true);

CREATE POLICY "journeys_delete_public" ON public.journeys
  FOR DELETE TO public
  USING (true);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.journeys TO public;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.journeys TO anon, authenticated;
