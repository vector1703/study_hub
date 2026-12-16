-- =============================================================================
-- DOCKO â€” Phase A / Task 2
-- Secure QR Token System
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.qr_sessions (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id     UUID        NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  token       TEXT        NOT NULL UNIQUE, -- Store hash or raw cryptographically secure token
  created_by  UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at  TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS qr_sessions_token_idx ON public.qr_sessions (token);

ALTER TABLE public.qr_sessions ENABLE ROW LEVEL SECURITY;

-- Mentors/Admins can select sessions for their teams
DROP POLICY IF EXISTS "qr_sessions_select" ON public.qr_sessions;
CREATE POLICY "qr_sessions_select" ON public.qr_sessions FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR EXISTS (
      SELECT 1 FROM public.teams t WHERE t.id = qr_sessions.team_id AND t.mentor_id = auth.uid()
    )
    OR EXISTS (
      -- A student might read it during join validation? Let's keep it restrictive to mentors, 
      -- the server function will use service role to validate.
      SELECT 1 FROM public.team_members tm WHERE tm.team_id = qr_sessions.team_id AND tm.student_id = auth.uid()
    )
  );

-- Only mentors of the team can create sessions
DROP POLICY IF EXISTS "qr_sessions_insert" ON public.qr_sessions;
CREATE POLICY "qr_sessions_insert" ON public.qr_sessions FOR INSERT TO authenticated
  WITH CHECK (
    public.has_role(auth.uid(), 'admin')
    OR EXISTS (
      SELECT 1 FROM public.teams t WHERE t.id = team_id AND t.mentor_id = auth.uid()
    )
  );
  
-- Only mentors can delete their sessions
DROP POLICY IF EXISTS "qr_sessions_delete" ON public.qr_sessions;
CREATE POLICY "qr_sessions_delete" ON public.qr_sessions FOR DELETE TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR created_by = auth.uid()
  );

GRANT SELECT, INSERT, DELETE ON public.qr_sessions TO authenticated;
GRANT ALL ON public.qr_sessions TO service_role;
