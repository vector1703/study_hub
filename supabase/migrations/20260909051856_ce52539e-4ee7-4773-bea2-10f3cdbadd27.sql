CREATE TABLE IF NOT EXISTS public.institutions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL, domain text, contact_email text, status text NOT NULL DEFAULT 'approved', created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.institutions TO authenticated, anon;
GRANT ALL ON public.institutions TO service_role;
ALTER TABLE public.institutions ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='institutions' AND policyname='institutions_select_all') THEN CREATE POLICY institutions_select_all ON public.institutions FOR SELECT USING (true); END IF; END $$;

ALTER TABLE public.entries ADD COLUMN IF NOT EXISTS category text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS username text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS phone text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS position text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS has_changed_name boolean NOT NULL DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS institution_id uuid;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS institution_verified boolean NOT NULL DEFAULT false;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='profiles_institution_id_fkey') THEN ALTER TABLE public.profiles ADD CONSTRAINT profiles_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES public.institutions(id) ON DELETE SET NULL; END IF; END $$;

CREATE TABLE IF NOT EXISTS public.institution_requests (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, institution_name text NOT NULL, email text NOT NULL, phone_number text, proof_details text, status text NOT NULL DEFAULT 'pending', created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT, UPDATE ON public.institution_requests TO authenticated;
GRANT ALL ON public.institution_requests TO service_role;
ALTER TABLE public.institution_requests ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='institution_requests' AND policyname='institution_requests_access') THEN CREATE POLICY institution_requests_access ON public.institution_requests FOR ALL TO authenticated USING (user_id=auth.uid() OR public.has_role(auth.uid(),'admin')) WITH CHECK (user_id=auth.uid() OR public.has_role(auth.uid(),'admin')); END IF; END $$;

CREATE TABLE IF NOT EXISTS public.direct_messages (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE, receiver_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE, content text NOT NULL, read_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.direct_messages TO authenticated;
GRANT ALL ON public.direct_messages TO service_role;
ALTER TABLE public.direct_messages ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='direct_messages' AND policyname='direct_messages_access') THEN CREATE POLICY direct_messages_access ON public.direct_messages FOR ALL TO authenticated USING (sender_id=auth.uid() OR receiver_id=auth.uid()) WITH CHECK (sender_id=auth.uid() OR receiver_id=auth.uid()); END IF; END $$;

CREATE TABLE IF NOT EXISTS public.support_tickets (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, type public.ticket_type NOT NULL DEFAULT 'other', subject text NOT NULL, description text NOT NULL, status public.ticket_status NOT NULL DEFAULT 'open', admin_notes text, resolved_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT, UPDATE ON public.support_tickets TO authenticated;
GRANT ALL ON public.support_tickets TO service_role;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='support_tickets' AND policyname='support_tickets_access') THEN CREATE POLICY support_tickets_access ON public.support_tickets FOR ALL TO authenticated USING (user_id=auth.uid() OR public.has_role(auth.uid(),'admin')) WITH CHECK (user_id=auth.uid() OR public.has_role(auth.uid(),'admin')); END IF; END $$;

CREATE TABLE IF NOT EXISTS public.ticket_messages (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), ticket_id uuid NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE, user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, message text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT ON public.ticket_messages TO authenticated;
GRANT ALL ON public.ticket_messages TO service_role;
ALTER TABLE public.ticket_messages ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='ticket_messages' AND policyname='ticket_messages_access') THEN CREATE POLICY ticket_messages_access ON public.ticket_messages FOR ALL TO authenticated USING (user_id=auth.uid() OR public.has_role(auth.uid(),'admin')) WITH CHECK (user_id=auth.uid() OR public.has_role(auth.uid(),'admin')); END IF; END $$;

CREATE TABLE IF NOT EXISTS public.system_settings (id integer PRIMARY KEY, show_admin_email_on_waiting boolean NOT NULL DEFAULT true, admin_contact_email text);
GRANT SELECT ON public.system_settings TO authenticated, anon;
GRANT ALL ON public.system_settings TO service_role;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='system_settings' AND policyname='system_settings_select_all') THEN CREATE POLICY system_settings_select_all ON public.system_settings FOR SELECT USING (true); END IF; END $$;
INSERT INTO public.system_settings (id, show_admin_email_on_waiting, admin_contact_email) VALUES (1,true,'support@docko.edu') ON CONFLICT (id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.get_message_contacts() RETURNS TABLE (id uuid, full_name text, avatar_url text, role text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT p.id,p.full_name,p.avatar_url,'student'::text FROM public.profiles p JOIN public.team_members tm ON p.id=tm.student_id JOIN public.teams t ON tm.team_id=t.id WHERE t.mentor_id=auth.uid() UNION SELECT p.id,p.full_name,p.avatar_url,'mentor'::text FROM public.profiles p JOIN public.teams t ON p.id=t.mentor_id JOIN public.team_members tm ON t.id=tm.team_id WHERE tm.student_id=auth.uid() UNION SELECT p.id,p.full_name,p.avatar_url,'contact'::text FROM public.profiles p JOIN public.direct_messages dm ON (p.id=dm.sender_id OR p.id=dm.receiver_id) WHERE (dm.sender_id=auth.uid() OR dm.receiver_id=auth.uid()) AND p.id<>auth.uid(); $$;
GRANT EXECUTE ON FUNCTION public.get_message_contacts() TO authenticated;

CREATE OR REPLACE FUNCTION public.complete_onboarding(_role public.app_role, _institution_id uuid, _full_name text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN IF auth.uid() IS NULL OR _role NOT IN ('student','mentor') THEN RAISE EXCEPTION 'Invalid onboarding request'; END IF; DELETE FROM public.user_roles WHERE user_id=auth.uid() AND role='pending'; INSERT INTO public.user_roles(user_id,role) VALUES(auth.uid(),_role) ON CONFLICT(user_id,role) DO NOTHING; UPDATE public.profiles SET full_name=_full_name,institution_id=_institution_id WHERE id=auth.uid(); END; $$;
GRANT EXECUTE ON FUNCTION public.complete_onboarding(public.app_role,uuid,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_institution_admin_id(_institution_id uuid) RETURNS uuid LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$ SELECT p.id FROM public.profiles p JOIN public.user_roles ur ON ur.user_id=p.id WHERE p.institution_id=_institution_id AND ur.role='institution'::public.app_role LIMIT 1; $$;
GRANT EXECUTE ON FUNCTION public.get_institution_admin_id(uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.leave_team(_team_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN DELETE FROM public.team_members WHERE team_id=_team_id AND student_id=auth.uid(); END; $$;
GRANT EXECUTE ON FUNCTION public.leave_team(uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.verify_institution_member(_target_user_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN UPDATE public.profiles target SET institution_verified=true WHERE target.id=_target_user_id AND target.institution_id=(SELECT institution_id FROM public.profiles WHERE id=auth.uid()) AND public.has_role(auth.uid(),'institution'::public.app_role); END; $$;
GRANT EXECUTE ON FUNCTION public.verify_institution_member(uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.unverify_institution_member(_target_user_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN UPDATE public.profiles target SET institution_verified=false WHERE target.id=_target_user_id AND target.institution_id=(SELECT institution_id FROM public.profiles WHERE id=auth.uid()) AND public.has_role(auth.uid(),'institution'::public.app_role); END; $$;
GRANT EXECUTE ON FUNCTION public.unverify_institution_member(uuid) TO authenticated;
