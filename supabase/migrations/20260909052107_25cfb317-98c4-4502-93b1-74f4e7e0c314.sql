CREATE OR REPLACE FUNCTION public.get_institution_stats()
RETURNS TABLE (id uuid, name text, contact_email text, student_count bigint, total_hours numeric)
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT i.id, i.name, i.contact_email,
    COUNT(DISTINCT p.id) AS student_count,
    COALESCE(SUM(e.hours), 0) AS total_hours
  FROM public.institutions i
  LEFT JOIN public.profiles p ON p.institution_id = i.id AND p.institution_verified = true
  LEFT JOIN public.entries e ON e.student_id = p.id
  WHERE i.status = 'approved'
  GROUP BY i.id, i.name, i.contact_email
  ORDER BY i.name ASC;
$$;
GRANT EXECUTE ON FUNCTION public.get_institution_stats() TO authenticated;
REVOKE EXECUTE ON FUNCTION public.get_institution_stats() FROM anon;

CREATE OR REPLACE FUNCTION public.approve_institution_request(req_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_req public.institution_requests%ROWTYPE;
  v_inst_id uuid;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Only admins can approve institution requests';
  END IF;
  SELECT * INTO v_req FROM public.institution_requests WHERE id = req_id;
  IF NOT FOUND OR v_req.status <> 'pending' THEN RAISE EXCEPTION 'Request is not pending'; END IF;
  UPDATE public.institution_requests SET status = 'approved' WHERE id = req_id;
  INSERT INTO public.institutions (name, contact_email, status)
    VALUES (v_req.institution_name, v_req.email, 'approved') RETURNING id INTO v_inst_id;
  UPDATE public.profiles SET institution_id = v_inst_id WHERE id = v_req.user_id;
  DELETE FROM public.user_roles WHERE user_id = v_req.user_id AND role = 'pending';
  INSERT INTO public.user_roles (user_id, role) VALUES (v_req.user_id, 'institution') ON CONFLICT (user_id, role) DO NOTHING;
END;
$$;
GRANT EXECUTE ON FUNCTION public.approve_institution_request(uuid) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.approve_institution_request(uuid) FROM anon;

REVOKE EXECUTE ON FUNCTION public.complete_onboarding(public.app_role, uuid, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_institution_admin_id(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_message_contacts() FROM anon;
REVOKE EXECUTE ON FUNCTION public.leave_team(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.unverify_institution_member(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.verify_institution_member(uuid) FROM anon;
