CREATE TABLE IF NOT EXISTS public.journey_milestones (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  journey_id  UUID        NOT NULL REFERENCES public.journeys(id) ON DELETE CASCADE,
  title       TEXT        NOT NULL,
  is_completed BOOLEAN    NOT NULL DEFAULT false,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.journey_milestones 
  ADD COLUMN IF NOT EXISTS is_completed BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

ALTER TABLE public.journey_milestones ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view milestones of their journeys" ON public.journey_milestones;
CREATE POLICY "Users can view milestones of their journeys"
  ON public.journey_milestones FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.journeys j
      WHERE j.id = journey_milestones.journey_id
      AND j.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can insert milestones to their journeys" ON public.journey_milestones;
CREATE POLICY "Users can insert milestones to their journeys"
  ON public.journey_milestones FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.journeys j
      WHERE j.id = journey_milestones.journey_id
      AND j.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can update their journey milestones" ON public.journey_milestones;
CREATE POLICY "Users can update their journey milestones"
  ON public.journey_milestones FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.journeys j
      WHERE j.id = journey_milestones.journey_id
      AND j.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can delete their journey milestones" ON public.journey_milestones;
CREATE POLICY "Users can delete their journey milestones"
  ON public.journey_milestones FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.journeys j
      WHERE j.id = journey_milestones.journey_id
      AND j.owner_id = auth.uid()
    )
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON public.journey_milestones TO authenticated;
GRANT ALL ON public.journey_milestones TO service_role;

DROP TRIGGER IF EXISTS journey_milestones_updated_at ON public.journey_milestones;
CREATE TRIGGER journey_milestones_updated_at BEFORE UPDATE ON public.journey_milestones
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
