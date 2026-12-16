-- Migration: Fix journeys status constraint and RLS insert/update/delete policies

-- 1. Allow 'active' as a valid journey status in addition to other statuses
ALTER TABLE public.journeys DROP CONSTRAINT IF EXISTS journeys_status_check;
ALTER TABLE public.journeys ADD CONSTRAINT journeys_status_check
  CHECK (status IN ('planned', 'active', 'in_progress', 'paused', 'completed', 'archived'));

-- 2. Allow mentors and admins to insert journeys for their students as well as own
DROP POLICY IF EXISTS journeys_insert_own ON public.journeys;
DROP POLICY IF EXISTS "journeys_insert_own" ON public.journeys;
CREATE POLICY "journeys_insert_own" ON public.journeys
  FOR INSERT TO authenticated
  WITH CHECK (
    owner_id = auth.uid()
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.is_mentor_of(auth.uid(), owner_id)
  );

-- 3. Allow mentors and admins to update journeys
DROP POLICY IF EXISTS journeys_update_own ON public.journeys;
DROP POLICY IF EXISTS "journeys_update_own" ON public.journeys;
CREATE POLICY "journeys_update_own" ON public.journeys
  FOR UPDATE TO authenticated
  USING (
    owner_id = auth.uid()
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.is_mentor_of(auth.uid(), owner_id)
  )
  WITH CHECK (
    owner_id = auth.uid()
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.is_mentor_of(auth.uid(), owner_id)
  );

-- 4. Allow mentors and admins to delete journeys
DROP POLICY IF EXISTS journeys_delete_own ON public.journeys;
DROP POLICY IF EXISTS "journeys_delete_own" ON public.journeys;
CREATE POLICY "journeys_delete_own" ON public.journeys
  FOR DELETE TO authenticated
  USING (
    (owner_id = auth.uid())
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.is_mentor_of(auth.uid(), owner_id)
  );
