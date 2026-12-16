-- ============ CATEGORIES ============
CREATE TABLE IF NOT EXISTS public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  icon text NOT NULL DEFAULT 'Tag',
  description text NOT NULL DEFAULT '',
  color text NOT NULL DEFAULT 'blue',
  evidence_rule text NOT NULL DEFAULT 'optional'
    CHECK (evidence_rule IN ('optional', 'required', 'start_end')),
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 100,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.categories TO anon;
GRANT SELECT ON public.categories TO authenticated;
GRANT ALL ON public.categories TO service_role;

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

CREATE POLICY categories_select_all ON public.categories FOR SELECT USING (true);
CREATE POLICY categories_admin_write ON public.categories FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE TRIGGER categories_updated_at BEFORE UPDATE ON public.categories
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

INSERT INTO public.categories (slug, name, icon, description, color, evidence_rule, sort_order) VALUES
  ('technical', 'Technical', 'Wrench', 'For coding, electronics, CAD, robotics and engineering work.', 'blue', 'optional', 10),
  ('learning', 'Learning', 'BookOpen', 'For studying concepts, tutorials, research, courses and skill development.', 'violet', 'optional', 20),
  ('experiment', 'Experiment', 'FlaskConical', 'For lab work, tests, measurements and practical trials that need before/after evidence.', 'amber', 'start_end', 30),
  ('achievement', 'Achievement', 'Trophy', 'For competition results, published work, awards and completed milestones.', 'emerald', 'required', 40),
  ('team-activity', 'Team Activity', 'Users', 'For collaborative build sessions, reviews and shared team work.', 'cyan', 'optional', 50),
  ('meeting', 'Meeting', 'MessagesSquare', 'For mentor meetings, standups, planning and discussion sessions.', 'slate', 'optional', 60),
  ('documentation', 'Documentation', 'FileText', 'For reports, notes, diagrams, README and write-up work.', 'rose', 'optional', 70),
  ('other', 'Other', 'Tag', 'For anything that does not fit the categories above.', 'slate', 'optional', 999)
ON CONFLICT (slug) DO NOTHING;

-- ============ JOURNEYS ============
CREATE TABLE IF NOT EXISTS public.journeys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  team_id uuid REFERENCES public.teams(id) ON DELETE SET NULL,
  name text NOT NULL,
  description text,
  type text NOT NULL DEFAULT 'learning'
    CHECK (type IN ('learning','skill','project','research','competition','experiment','personal','other')),
  status text NOT NULL DEFAULT 'in_progress'
    CHECK (status IN ('planned','in_progress','paused','completed','archived')),
  next_step text,
  target_activities integer,
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS journeys_owner_idx ON public.journeys (owner_id, status);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.journeys TO authenticated;
GRANT ALL ON public.journeys TO service_role;

ALTER TABLE public.journeys ENABLE ROW LEVEL SECURITY;

CREATE POLICY journeys_select_visible ON public.journeys FOR SELECT TO authenticated
  USING (
    owner_id = auth.uid()
    OR public.is_mentor_of(auth.uid(), owner_id)
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
  );
CREATE POLICY journeys_insert_own ON public.journeys FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid());
CREATE POLICY journeys_update_own ON public.journeys FOR UPDATE TO authenticated
  USING (owner_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (owner_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::public.app_role));
CREATE POLICY journeys_delete_own ON public.journeys FOR DELETE TO authenticated
  USING (owner_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE TRIGGER journeys_updated_at BEFORE UPDATE ON public.journeys
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============ MILESTONES ============
CREATE TABLE IF NOT EXISTS public.journey_milestones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  journey_id uuid NOT NULL REFERENCES public.journeys(id) ON DELETE CASCADE,
  title text NOT NULL,
  sort_order integer NOT NULL DEFAULT 100,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS journey_milestones_journey_idx ON public.journey_milestones (journey_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.journey_milestones TO authenticated;
GRANT ALL ON public.journey_milestones TO service_role;

ALTER TABLE public.journey_milestones ENABLE ROW LEVEL SECURITY;

CREATE POLICY journey_milestones_select ON public.journey_milestones FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.journeys j WHERE j.id = journey_id));
CREATE POLICY journey_milestones_write ON public.journey_milestones FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.journeys j WHERE j.id = journey_id AND j.owner_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.journeys j WHERE j.id = journey_id AND j.owner_id = auth.uid()));

-- ============ ENTRY COLUMNS ============
ALTER TABLE public.entries
  DROP CONSTRAINT IF EXISTS entries_category_id_fkey;

ALTER TABLE public.entries
  ADD COLUMN IF NOT EXISTS category_id uuid,
  ADD CONSTRAINT entries_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.categories(id) ON DELETE SET NULL;

ALTER TABLE public.entries
  ADD COLUMN IF NOT EXISTS journey_id uuid REFERENCES public.journeys(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS learned text,
  ADD COLUMN IF NOT EXISTS practiced text,
  ADD COLUMN IF NOT EXISTS challenged text,
  ADD COLUMN IF NOT EXISTS next_step text,
  ADD COLUMN IF NOT EXISTS start_photo_path text,
  ADD COLUMN IF NOT EXISTS end_photo_path text,
  ADD COLUMN IF NOT EXISTS start_time timestamptz,
  ADD COLUMN IF NOT EXISTS end_time timestamptz;

CREATE INDEX IF NOT EXISTS entries_category_idx ON public.entries (category_id);
CREATE INDEX IF NOT EXISTS entries_journey_idx ON public.entries (journey_id);

-- Backfill: match legacy free-text category to the new list, rest -> Other
UPDATE public.entries e
SET category_id = c.id
FROM public.categories c
WHERE e.category_id IS NULL
  AND e.category IS NOT NULL
  AND (
    lower(btrim(e.category)) = c.slug
    OR lower(btrim(e.category)) = lower(c.name)
    OR lower(btrim(e.category)) LIKE '%' || lower(c.name) || '%'
  );

UPDATE public.entries e
SET category_id = (SELECT id FROM public.categories WHERE slug = 'other')
WHERE e.category_id IS NULL;

-- Database-level guard: new logs must carry a category (legacy rows untouched)
CREATE OR REPLACE FUNCTION public.enforce_entry_category()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.category_id IS NULL THEN
    RAISE EXCEPTION 'A category is required for every log.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS entries_require_category ON public.entries;
CREATE TRIGGER entries_require_category BEFORE INSERT ON public.entries
  FOR EACH ROW EXECUTE FUNCTION public.enforce_entry_category();

-- ============ FLEXIBLE EVIDENCE ============
CREATE TABLE IF NOT EXISTS public.entry_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_id uuid NOT NULL REFERENCES public.entries(id) ON DELETE CASCADE,
  kind text NOT NULL DEFAULT 'photo' CHECK (kind IN ('photo','screenshot','document','link')),
  storage_path text,
  url text,
  caption text,
  role text NOT NULL DEFAULT 'general' CHECK (role IN ('general','start','end')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS entry_evidence_entry_idx ON public.entry_evidence (entry_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.entry_evidence TO authenticated;
GRANT ALL ON public.entry_evidence TO service_role;

ALTER TABLE public.entry_evidence ENABLE ROW LEVEL SECURITY;

CREATE POLICY entry_evidence_select ON public.entry_evidence FOR SELECT TO authenticated
  USING (public.can_view_entry(entry_id, auth.uid()));
CREATE POLICY entry_evidence_write_owner ON public.entry_evidence FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.entries e WHERE e.id = entry_id AND e.student_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.entries e WHERE e.id = entry_id AND e.student_id = auth.uid()));

ALTER PUBLICATION supabase_realtime ADD TABLE public.journeys;
