-- =============================================================================
-- DOCKO Phase 2 Polish Migration
-- =============================================================================
-- All changes ADDITIVE. Existing data fully preserved.

-- Soft category warning trigger on entries
CREATE OR REPLACE FUNCTION public.warn_missing_entry_category()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.category_id IS NULL THEN
    RAISE WARNING 'Entry inserted without category_id: entry_id=%, title=%', NEW.id, NEW.title;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS entries_category_warning ON public.entries;
CREATE TRIGGER entries_category_warning
  BEFORE INSERT ON public.entries
  FOR EACH ROW EXECUTE FUNCTION public.warn_missing_entry_category();

-- User notification preferences table
CREATE TABLE IF NOT EXISTS public.user_notification_preferences (
  user_id        UUID        PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  sound          BOOLEAN     NOT NULL DEFAULT true,
  vibration      BOOLEAN     NOT NULL DEFAULT true,
  dnd            BOOLEAN     NOT NULL DEFAULT false,
  mentor_updates BOOLEAN     NOT NULL DEFAULT true,
  team_updates   BOOLEAN     NOT NULL DEFAULT true,
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.user_notification_preferences ENABLE ROW LEVEL SECURITY;

CREATE POLICY "notif_prefs_own" ON public.user_notification_preferences
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_notification_preferences TO authenticated;
GRANT ALL ON public.user_notification_preferences TO service_role;

CREATE TRIGGER notif_prefs_updated_at BEFORE UPDATE ON public.user_notification_preferences
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Category usage stats view
CREATE OR REPLACE VIEW public.student_category_stats AS
SELECT
  e.student_id,
  c.id          AS category_id,
  c.name        AS category_name,
  c.icon        AS category_icon,
  c.color       AS category_color,
  COUNT(*)      AS log_count,
  SUM(e.hours)  AS total_hours
FROM public.entries e
JOIN public.categories c ON c.id = e.category_id
GROUP BY e.student_id, c.id, c.name, c.icon, c.color;

GRANT SELECT ON public.student_category_stats TO authenticated;
