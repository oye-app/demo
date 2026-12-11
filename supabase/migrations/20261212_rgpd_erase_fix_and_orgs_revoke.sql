-- Fix RGPD Art. 17 erasure constraints & defense-in-depth REVOKE on organizations (Sprint 11)
-- 1) person_links.requested_phone CHECK allows NULL (not '')
-- 2) call_logs.qa_reviewed_by is NOT NULL (use '' instead of NULL)
-- 3) REVOKE ALL ON public.organizations FROM PUBLIC, anon

REVOKE ALL ON public.organizations FROM PUBLIC, anon;

CREATE OR REPLACE FUNCTION public.erase_senior_rgpd_data(_senior_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_is_demo boolean;
BEGIN
  IF NOT public.can_manage_person(_senior_id) THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
  END IF;

  SELECT is_demo INTO v_is_demo FROM public.seniors WHERE id = _senior_id FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;

  IF EXISTS (SELECT 1 FROM public.alerts WHERE senior_id = _senior_id AND status IN ('accepted', 'arrived')) THEN
    RAISE EXCEPTION 'Active visit' USING ERRCODE = '22023';
  END IF;

  IF v_is_demo AND _senior_id IN ('d0000000-0000-4000-8000-000000000001'::uuid, 'd0000000-0000-4000-8000-000000000002'::uuid) THEN
    RAISE EXCEPTION 'Protected demo fixture' USING ERRCODE = '22023';
  END IF;

  UPDATE public.call_schedules
  SET active = false,
      senior_name = 'Persona suprimida RGPD',
      last_error = ''
  WHERE senior_id = _senior_id;

  UPDATE public.care_interventions
  SET author_name = 'Sistema RGPD',
      title = 'Registro suprimido conforme Art. 17 RGPD',
      details = '',
      outcome = 'suprimido_rgpd'
  WHERE senior_id = _senior_id;

  UPDATE public.person_links
  SET requested_name = 'Persona suprimida RGPD',
      requested_phone = NULL,
      requested_age = NULL,
      relation = '',
      status = 'rejected'
  WHERE senior_id = _senior_id;

  UPDATE public.senior_care
  SET senior_name = 'Persona suprimida RGPD',
      key_contact_name = '',
      key_contact_phone = '',
      meds = '',
      appointments = '',
      birthday = '',
      updated_at = now()
  WHERE senior_id = _senior_id;

  UPDATE public.call_logs
  SET nombre = 'Persona suprimida RGPD',
      telefono_usuario = '',
      call_sid = '',
      transcript_turns = '[]'::jsonb,
      qa_note = '',
      qa_reviewed_by = '',
      report = jsonb_build_object('rgpd_erased', true, 'erased_at', now()),
      motivo = 'Registro suprimido conforme Art. 17 RGPD'
  WHERE person_id = _senior_id::text;

  UPDATE public.alerts
  SET senior_name = 'Persona suprimida RGPD',
      summary = 'Registro suprimido conforme Art. 17 RGPD',
      transcript = '[]'::jsonb,
      signals = '{}'::text[],
      memory_note = '',
      visit_note = ''
  WHERE senior_id = _senior_id;

  UPDATE public.seniors
  SET name = 'Persona suprimida RGPD',
      age = NULL,
      phone = '',
      address = '',
      neighborhood = '',
      family_contact = '',
      notes = '',
      consent_by = 'rgpd_art17_erased',
      active = false,
      consent_revoked_at = now(),
      updated_at = now()
  WHERE id = _senior_id;

  RETURN true;
END;
$function$;
