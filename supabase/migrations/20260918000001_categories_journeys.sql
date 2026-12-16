-- =============================================================================
-- DOCKO â€” Categories & Journeys Migration
-- =============================================================================
-- Adds:
--   â€¢ log_categories   â€” first-class category system (replaces free-text category)
--   â€¢ journeys         â€” learning track / project grouping for entries
--   â€¢ entries columns  â€” category_id, journey_id, what_next, contextual_fields
--
-- All changes are ADDITIVE. Existing data is fully preserved.
-- The entries.category TEXT column is kept for backward-compat display.
-- =============================================================================


-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
-- LOG CATEGORIES
-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
CREATE TABLE public.log_categories (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  name            TEXT        NOT NULL,
  slug            TEXT        NOT NULL UNIQUE,      -- machine-readable key
  icon            TEXT        NOT NULL DEFAULT 'ðŸ“‹', -- emoji or lucide icon name
  description     TEXT        NOT NULL DEFAULT '',
  color           TEXT        NOT NULL DEFAULT 'blue', -- theme accent color name
  requires_photos BOOLEAN     NOT NULL DEFAULT false,  -- mandates start+end photos
  is_active       BOOLEAN     NOT NULL DEFAULT true,
  display_order   INT         NOT NULL DEFAULT 100,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.log_categories ENABLE ROW LEVEL SECURITY;

-- Anyone authenticated can read categories (for dropdowns)
CREATE POLICY "log_categories_select_authenticated" ON public.log_categories
  FOR SELECT TO authenticated USING (true);

-- Only admins can manage categories
CREATE POLICY "log_categories_write_admin" ON public.log_categories
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

GRANT SELECT ON public.log_categories TO authenticated;
GRANT ALL ON public.log_categories TO service_role;

-- Seed initial categories
INSERT INTO public.log_categories (name, slug, icon, description, color, requires_photos, display_order) VALUES
  ('Technical',      'technical',      'ðŸ› ï¸',  'For coding, electronics, CAD, robotics and engineering work.',              'blue',    false, 10),
  ('Learning',       'learning',       'ðŸ“š',  'For studying concepts, tutorials, research, courses and skill development.', 'purple',  false, 20),
  ('Experiment',     'experiment',     'ðŸ”¬',  'For lab work, tests, prototyping and scientific experiments.',               'green',   true,  30),
  ('Achievement',    'achievement',    'ðŸ†',  'For milestones, completions, certifications and noteworthy outcomes.',       'yellow',  false, 40),
  ('Team Activity',  'team-activity',  'ðŸ‘¥',  'For group work, collaboration sessions and team contributions.',             'cyan',    false, 50),
  ('Meeting',        'meeting',        'ðŸ—£ï¸',  'For discussions, standups, planning sessions and reviews.',                 'slate',   false, 60),
  ('Documentation',  'documentation',  'ðŸ“„',  'For writing reports, wikis, READMEs and technical documentation.',          'orange',  false, 70),
  ('Other',          'other',          'ðŸ“Œ',  'For any activity that does not fit the other categories.',                  'gray',    false, 80)
ON CONFLICT (slug) DO NOTHING;


-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
-- JOURNEYS (Learning Tracks / Project Groups)
-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
CREATE TABLE public.journeys (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  name         TEXT        NOT NULL,
  description  TEXT,
  type         TEXT        NOT NULL DEFAULT 'learning',
    -- 'learning' | 'skill' | 'project' | 'research' | 'competition' | 'experiment' | 'personal' | 'other'
  owner_id     UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  team_id      UUID        REFERENCES public.teams(id) ON DELETE SET NULL,
  category_id  UUID        REFERENCES public.log_categories(id) ON DELETE SET NULL,
  status       TEXT        NOT NULL DEFAULT 'active',
    -- 'active' | 'completed' | 'paused' | 'archived'
  what_next    TEXT,                        -- what the student plans to do next
  started_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX journeys_owner_idx     ON public.journeys (owner_id);
CREATE INDEX journeys_team_idx      ON public.journeys (team_id);
CREATE INDEX journeys_category_idx  ON public.journeys (category_id);
CREATE INDEX journeys_status_idx    ON public.journeys (status);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.journeys TO authenticated;
GRANT ALL ON public.journeys TO service_role;

ALTER TABLE public.journeys ENABLE ROW LEVEL SECURITY;

-- Students can read their own journeys; mentors can read journeys of their students
CREATE POLICY "journeys_select" ON public.journeys FOR SELECT TO authenticated
  USING (
    owner_id = auth.uid()
    OR public.is_mentor_of(auth.uid(), owner_id)
    OR public.has_role(auth.uid(), 'admin')
    OR (
      team_id IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.teams t WHERE t.id = journeys.team_id AND t.mentor_id = auth.uid()
      )
    )
  );

-- Only the owner can insert their own journeys
CREATE POLICY "journeys_insert_own" ON public.journeys FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid());

-- Owner or mentor can update
CREATE POLICY "journeys_update_own_or_mentor" ON public.journeys FOR UPDATE TO authenticated
  USING (
    owner_id = auth.uid()
    OR public.is_mentor_of(auth.uid(), owner_id)
    OR public.has_role(auth.uid(), 'admin')
  );

-- Only owner or admin can delete
CREATE POLICY "journeys_delete_own" ON public.journeys FOR DELETE TO authenticated
  USING (owner_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER journeys_updated_at BEFORE UPDATE ON public.journeys
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
-- EXTEND ENTRIES â€” ADDITIVE COLUMNS ONLY
-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
-- These columns are nullable so all existing rows are unaffected.

-- Link to the structured category system (nullable â€” existing rows keep text category)
ALTER TABLE public.entries
  ADD COLUMN IF NOT EXISTS category_id UUID REFERENCES public.log_categories(id) ON DELETE SET NULL;

-- Link to a journey/track (nullable â€” standalone logs remain supported)
ALTER TABLE public.entries
  ADD COLUMN IF NOT EXISTS journey_id UUID REFERENCES public.journeys(id) ON DELETE SET NULL;

-- What the student plans to do next (for learning continuity)
ALTER TABLE public.entries
  ADD COLUMN IF NOT EXISTS what_next TEXT;

-- Flexible category-specific fields stored as JSONB
-- e.g. { "what_learned": "...", "what_practiced": "...", "what_challenged": "..." }
ALTER TABLE public.entries
  ADD COLUMN IF NOT EXISTS contextual_fields JSONB;

-- Indexes for new columns
CREATE INDEX IF NOT EXISTS entries_category_id_idx ON public.entries (category_id);
CREATE INDEX IF NOT EXISTS entries_journey_id_idx  ON public.entries (journey_id);


-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
-- HELPER: Journey progress stats
-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
CREATE OR REPLACE FUNCTION public.get_journey_stats(_journey_id UUID)
RETURNS TABLE (
  log_count     BIGINT,
  total_hours   NUMERIC,
  active_days   BIGINT,
  latest_log_at TIMESTAMPTZ
) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT
    COUNT(*)                                   AS log_count,
    COALESCE(SUM(e.hours), 0)                  AS total_hours,
    COUNT(DISTINCT DATE(e.captured_at))        AS active_days,
    MAX(e.captured_at)                         AS latest_log_at
  FROM public.entries e
  WHERE e.journey_id = _journey_id;
$$;
GRANT  EXECUTE ON FUNCTION public.get_journey_stats(UUID) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.get_journey_stats(UUID) FROM anon;
