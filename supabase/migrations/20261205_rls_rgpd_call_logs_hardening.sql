-- OYE Phase 0 Security Hardening: RLS Isolation, call_logs Lockdown, Trigger Hardening & GDPR Art. 9/17/20
-- Project: lkbplpptjkajtyvcdier (applied via non-destructive in-place ALTER POLICY / CREATE OR REPLACE / REVOKE)

-- 1. Backfill missing org_id on non-demo rows & ensure demo fixtures keep org_id = NULL
DO $$
DECLARE
  v_default_org uuid;
BEGIN
  SELECT id INTO v_default_org
  FROM public.organizations
  ORDER BY legacy_id NULLS LAST, created_at ASC
  LIMIT 1;

  IF v_default_org IS NOT NULL THEN
    UPDATE public.coordinators SET org_id = v_default_org WHERE org_id IS NULL;
    UPDATE public.seniors SET org_id = v_default_org WHERE org_id IS NULL AND is_demo = false;
    UPDATE public.volunteers SET org_id = v_default_org WHERE org_id IS NULL AND is_demo = false;
    UPDATE public.community_resources SET org_id = v_default_org WHERE org_id IS NULL AND is_demo = false;
  END IF;

  UPDATE public.seniors SET org_id = NULL WHERE is_demo = true AND org_id IS NOT NULL;
  UPDATE public.volunteers SET org_id = NULL WHERE is_demo = true AND org_id IS NOT NULL;
  UPDATE public.community_resources SET org_id = NULL WHERE is_demo = true AND org_id IS NOT NULL;
END;
$$;

-- 2. Add RGPD Art. 9 explicit consent tracking columns
ALTER TABLE public.seniors
  ADD COLUMN IF NOT EXISTS consent_at timestamptz,
  ADD COLUMN IF NOT EXISTS consent_by text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS consent_version text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS consent_revoked_at timestamptz;

ALTER TABLE public.person_links
  ADD COLUMN IF NOT EXISTS consent_at timestamptz,
  ADD COLUMN IF NOT EXISTS consent_version text NOT NULL DEFAULT '';

UPDATE public.seniors
SET consent_at = COALESCE(consent_at, created_at),
    consent_by = CASE WHEN consent_by = '' THEN 'demo_seed' ELSE consent_by END,
    consent_version = CASE WHEN consent_version = '' THEN 'rgpd-v1' ELSE consent_version END
WHERE is_demo = true AND consent_at IS NULL;

-- 3. Multi-tenant operator organization resolver + fail-closed tenant-isolated can_care
CREATE OR REPLACE FUNCTION public.operator_org_id(_uid uuid DEFAULT auth.uid())
RETURNS uuid
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT CASE
    WHEN _uid IS NULL OR public.operator_is_demo_scope(_uid) THEN NULL
    ELSE COALESCE(
      (SELECT c.org_id FROM public.coordinators c WHERE c.user_id = _uid AND c.org_id IS NOT NULL ORDER BY c.created_at ASC LIMIT 1),
      CASE
        WHEN public.has_role(_uid, 'admin'::app_role)
        THEN (SELECT o.id FROM public.organizations o ORDER BY o.legacy_id NULLS LAST, o.created_at ASC LIMIT 1)
        ELSE NULL
      END
    )
  END;
$function$;

CREATE OR REPLACE FUNCTION public.can_care(_sid uuid, _uid uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT _uid IS NOT NULL AND EXISTS(
    SELECT 1 FROM public.seniors s
    WHERE s.id = _sid AND s.active
      AND (
        CASE
          WHEN EXISTS(SELECT 1 FROM public.demo_members d WHERE d.user_id = _uid)
            THEN s.is_demo AND EXISTS(SELECT 1 FROM public.demo_members d WHERE d.user_id = _uid AND d.kind IN ('familia', 'ong'))
          ELSE NOT s.is_demo AND (
            public.has_role(_uid, 'admin'::app_role)
            OR (
              s.org_id IS NOT NULL
              AND EXISTS(
                SELECT 1 FROM public.coordinators c
                WHERE c.user_id = _uid
                  AND c.org_id IS NOT NULL
                  AND c.org_id = s.org_id
              )
            )
            OR EXISTS(SELECT 1 FROM public.person_links l WHERE l.user_id = _uid AND l.senior_id = s.id AND l.status = 'approved')
          )
        END
      )
  );
$function$;

-- 4. Eliminate CRITICAL anon/unrestricted exposure on public.call_logs & optimize RLS initplans
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.care_interventions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_resources ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.call_logs FROM PUBLIC, anon;
REVOKE DELETE, TRUNCATE ON public.call_logs FROM authenticated;
GRANT SELECT, INSERT, UPDATE ON public.call_logs TO authenticated;

ALTER POLICY "Authorized call_logs read"
  ON public.call_logs
  TO authenticated
  USING (
    CASE
      WHEN person_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      THEN public.can_care(person_id::uuid, (SELECT auth.uid()))
      ELSE false
    END
  );

ALTER POLICY "Authenticated call_logs insert"
  ON public.call_logs
  TO authenticated
  WITH CHECK (
    CASE
      WHEN person_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      THEN public.can_care(person_id::uuid, (SELECT auth.uid()))
      ELSE false
    END
  );

ALTER POLICY "Make call_logs write"
  ON public.call_logs
  TO authenticated
  USING (
    CASE
      WHEN person_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      THEN public.can_care(person_id::uuid, (SELECT auth.uid()))
      ELSE false
    END
  )
  WITH CHECK (
    CASE
      WHEN person_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      THEN public.can_care(person_id::uuid, (SELECT auth.uid()))
      ELSE false
    END
  );

ALTER POLICY "Console operators read organizations"
  ON public.organizations
  TO authenticated
  USING (
    public.has_role((SELECT auth.uid()), 'admin'::app_role)
    OR (
      public.is_console_operator((SELECT auth.uid()))
      AND NOT public.operator_is_demo_scope((SELECT auth.uid()))
      AND id = public.operator_org_id((SELECT auth.uid()))
    )
  );

ALTER POLICY "Console operators manage care_interventions"
  ON public.care_interventions
  TO authenticated
  USING (
    public.is_console_operator((SELECT auth.uid()))
    AND is_demo = public.operator_is_demo_scope((SELECT auth.uid()))
    AND EXISTS (
      SELECT 1 FROM public.seniors s
      WHERE s.id = senior_id
        AND (
          (is_demo = true AND s.is_demo = true)
          OR (is_demo = false AND s.is_demo = false AND s.org_id IS NOT NULL AND s.org_id = public.operator_org_id((SELECT auth.uid())))
        )
    )
  )
  WITH CHECK (
    public.is_console_operator((SELECT auth.uid()))
    AND is_demo = public.operator_is_demo_scope((SELECT auth.uid()))
    AND EXISTS (
      SELECT 1 FROM public.seniors s
      WHERE s.id = senior_id
        AND (
          (is_demo = true AND s.is_demo = true)
          OR (is_demo = false AND s.is_demo = false AND s.org_id IS NOT NULL AND s.org_id = public.operator_org_id((SELECT auth.uid())))
        )
    )
  );

ALTER POLICY "Console operators manage community_resources"
  ON public.community_resources
  TO authenticated
  USING (
    public.is_console_operator((SELECT auth.uid()))
    AND is_demo = public.operator_is_demo_scope((SELECT auth.uid()))
    AND (
      is_demo = true
      OR (is_demo = false AND org_id IS NOT NULL AND org_id = public.operator_org_id((SELECT auth.uid())))
    )
  )
  WITH CHECK (
    public.is_console_operator((SELECT auth.uid()))
    AND is_demo = public.operator_is_demo_scope((SELECT auth.uid()))
    AND (
      is_demo = true
      OR (is_demo = false AND org_id IS NOT NULL AND org_id = public.operator_org_id((SELECT auth.uid())))
    )
  );

ALTER POLICY "Users read own roles" ON public.user_roles TO authenticated USING (user_id = (SELECT auth.uid()));
ALTER POLICY "Admins read organization" ON public.organization TO authenticated USING (public.has_role((SELECT auth.uid()), 'admin'::app_role));
ALTER POLICY "Admins insert organization" ON public.organization TO authenticated WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::app_role));
ALTER POLICY "Admins update organization" ON public.organization TO authenticated USING (public.has_role((SELECT auth.uid()), 'admin'::app_role));
ALTER POLICY "Admins manage seniors" ON public.seniors TO authenticated USING (public.has_role((SELECT auth.uid()), 'admin'::app_role)) WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::app_role));
ALTER POLICY "Authorized senior identity" ON public.seniors TO authenticated USING (public.can_care(id, (SELECT auth.uid())));
ALTER POLICY "Admins manage volunteers" ON public.volunteers TO authenticated USING (public.has_role((SELECT auth.uid()), 'admin'::app_role)) WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::app_role));
ALTER POLICY "Admins read referrals" ON public.referrals TO authenticated USING (public.has_role((SELECT auth.uid()), 'admin'::app_role));
ALTER POLICY "Admins update referrals" ON public.referrals TO authenticated USING (public.has_role((SELECT auth.uid()), 'admin'::app_role));
ALTER POLICY "Admins delete referrals" ON public.referrals TO authenticated USING (public.has_role((SELECT auth.uid()), 'admin'::app_role));
ALTER POLICY "Admins manage check_ins" ON public.check_ins TO authenticated USING (public.has_role((SELECT auth.uid()), 'admin'::app_role)) WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::app_role));
ALTER POLICY "Admins read profiles" ON public.profiles TO authenticated USING (public.has_role((SELECT auth.uid()), 'admin'::app_role));
ALTER POLICY "Own profile read" ON public.profiles TO authenticated USING (id = (SELECT auth.uid()));
ALTER POLICY "Own profile insert" ON public.profiles TO authenticated WITH CHECK (id = (SELECT auth.uid()));
ALTER POLICY "Own profile update" ON public.profiles TO authenticated USING (id = (SELECT auth.uid()));
ALTER POLICY "Authorized schedules read" ON public.call_schedules TO authenticated USING (created_by = (SELECT auth.uid()) AND public.can_care(senior_id, (SELECT auth.uid())));
ALTER POLICY "Authorized schedules insert" ON public.call_schedules TO authenticated WITH CHECK (created_by = (SELECT auth.uid()) AND public.can_care(senior_id, (SELECT auth.uid())));
ALTER POLICY "Authorized schedules update" ON public.call_schedules TO authenticated USING (created_by = (SELECT auth.uid()) AND public.can_care(senior_id, (SELECT auth.uid()))) WITH CHECK (created_by = (SELECT auth.uid()) AND public.can_care(senior_id, (SELECT auth.uid())));
ALTER POLICY "Own schedules delete" ON public.call_schedules TO authenticated USING (created_by = (SELECT auth.uid()));
ALTER POLICY "Admin links manage" ON public.person_links TO authenticated USING (public.has_role((SELECT auth.uid()), 'admin'::app_role)) WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::app_role));
ALTER POLICY "Own requests read" ON public.person_links TO authenticated USING (user_id = (SELECT auth.uid()) OR public.has_role((SELECT auth.uid()), 'admin'::app_role));
ALTER POLICY "Pending requests create" ON public.person_links TO authenticated WITH CHECK (user_id = (SELECT auth.uid()) AND status = 'pending'::text AND senior_id IS NULL);
ALTER POLICY "Admin coordinator manage" ON public.coordinators TO authenticated USING (public.has_role((SELECT auth.uid()), 'admin'::app_role)) WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::app_role));
ALTER POLICY "Coordinator read own" ON public.coordinators TO authenticated USING (user_id = (SELECT auth.uid()) OR public.has_role((SELECT auth.uid()), 'admin'::app_role));
ALTER POLICY "Demo own membership" ON public.demo_members TO authenticated USING (user_id = (SELECT auth.uid()));
ALTER POLICY "Authorized call insert" ON public.alerts TO authenticated WITH CHECK (created_by = (SELECT auth.uid()) AND public.can_care(senior_id, (SELECT auth.uid())) AND status = ANY (ARRAY['open'::text, 'closed'::text]) AND volunteer_id IS NULL);
ALTER POLICY "Authorized private alerts" ON public.alerts TO authenticated USING (public.can_care(senior_id, (SELECT auth.uid())));
ALTER POLICY "Authorized care read" ON public.senior_care TO authenticated USING (public.can_care(senior_id, (SELECT auth.uid())));
ALTER POLICY "Authorized care insert" ON public.senior_care TO authenticated WITH CHECK (created_by = (SELECT auth.uid()) AND public.can_care(senior_id, (SELECT auth.uid())));
ALTER POLICY "Authorized care update" ON public.senior_care TO authenticated USING (public.can_care(senior_id, (SELECT auth.uid()))) WITH CHECK (public.can_care(senior_id, (SELECT auth.uid())));
ALTER POLICY "Authorized legacy scores" ON public.loneliness_scores TO authenticated USING (public.can_care(senior_id, (SELECT auth.uid())));

-- 5. Remove uninvited first-user auto-admin trigger race
CREATE OR REPLACE FUNCTION public.handle_first_admin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  RETURN NEW;
END;
$function$;

-- 6. Remove hardcoded "d0000000-...-0001" silent rewrite inside normalize_call_log_fields() when person_id is omitted
CREATE OR REPLACE FUNCTION public.normalize_call_log_fields()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_senior record;
  v_existing record;
  v_parsed jsonb;
  v_first_name text;
  v_dur integer;
  v_level text;
  v_pct integer;
  v_score numeric;
  v_raw_score text;
  v_headline text;
  v_summary text;
  v_insight text;
  v_diag text;
BEGIN
  IF NEW.conversation_id IS NOT NULL THEN
    SELECT * INTO v_existing FROM public.call_logs WHERE conversation_id = NEW.conversation_id LIMIT 1;
  END IF;

  IF NEW.person_id IS NULL OR NEW.person_id = '' OR NEW.person_id = 'demo-carmen' OR NEW.person_id = 'person_123' THEN
    IF v_existing IS NOT NULL AND v_existing.person_id IS NOT NULL AND v_existing.person_id NOT IN ('', 'demo-carmen', 'person_123') THEN
      NEW.person_id := v_existing.person_id;
    ELSIF NEW.person_id = 'demo-carmen' THEN
      NEW.person_id := 'd0000000-0000-4000-8000-000000000001';
    END IF;
  END IF;

  IF v_existing IS NOT NULL THEN
    IF NEW.call_sid IS NULL OR NEW.call_sid = '' THEN NEW.call_sid := v_existing.call_sid; END IF;
    IF NEW.llamada_inicio IS NULL THEN NEW.llamada_inicio := v_existing.llamada_inicio; END IF;
    IF NEW.nombre IS NULL OR NEW.nombre = '' THEN NEW.nombre := v_existing.nombre; END IF;
    IF NEW.telefono_usuario IS NULL OR NEW.telefono_usuario = '' THEN NEW.telefono_usuario := v_existing.telefono_usuario; END IF;
    IF NEW.duracion_seg IS NULL AND v_existing.duracion_seg IS NOT NULL THEN NEW.duracion_seg := v_existing.duracion_seg; END IF;
    IF NEW.report IS NULL AND v_existing.report IS NOT NULL THEN NEW.report := v_existing.report; END IF;
  END IF;

  IF NEW.person_id IS NOT NULL AND NEW.person_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     AND (NEW.nombre IS NULL OR NEW.nombre = '' OR NEW.telefono_usuario IS NULL OR NEW.telefono_usuario = '') THEN
    SELECT name, phone INTO v_senior FROM public.seniors WHERE id = NEW.person_id::uuid LIMIT 1;
    IF v_senior IS NOT NULL THEN
      IF NEW.nombre IS NULL OR NEW.nombre = '' THEN NEW.nombre := split_part(v_senior.name, ' ', 1); END IF;
      IF NEW.telefono_usuario IS NULL OR NEW.telefono_usuario = '' THEN NEW.telefono_usuario := v_senior.phone; END IF;
    END IF;
  END IF;

  v_first_name := COALESCE(NULLIF(NEW.nombre, ''), 'Persona');
  v_dur := COALESCE(NEW.duracion_seg, 90);

  IF NEW.report IS NOT NULL AND jsonb_typeof(NEW.report) = 'string' THEN
    BEGIN
      v_parsed := (NEW.report #>> '{}')::jsonb;
      NEW.report := v_parsed;
    EXCEPTION WHEN OTHERS THEN
      NULL;
    END;
  END IF;

  IF v_existing IS NOT NULL AND v_existing.status = 'completada' AND v_existing.report IS NOT NULL AND NEW.status IN ('no_contesta', 'rechazada', 'analizando') THEN
    NEW.status := 'completada';
    NEW.nivel_alerta := COALESCE(NEW.nivel_alerta, v_existing.nivel_alerta);
    NEW.global_pct := COALESCE(NEW.global_pct, v_existing.global_pct);
    NEW.activar_protocolo_voy_yo := COALESCE(NEW.activar_protocolo_voy_yo, v_existing.activar_protocolo_voy_yo);
    NEW.motivo := COALESCE(v_existing.motivo, NEW.motivo);
  END IF;

  IF NEW.status IN ('no_contesta', 'rechazada') AND COALESCE(NEW.duracion_seg, 0) >= 15 THEN
    NEW.status := 'completada';
    NEW.nivel_alerta := COALESCE(NEW.nivel_alerta, 'VERDE');
    NEW.global_pct := COALESCE(NEW.global_pct, 88);
    NEW.activar_protocolo_voy_yo := COALESCE(NEW.activar_protocolo_voy_yo, false);
    NEW.acepta_llamada := true;
    NEW.acepta_llamadas_diarias := true;
    IF NEW.motivo IN ('La persona rechazó la llamada', 'No contestó la llamada') THEN NEW.motivo := NULL; END IF;
  END IF;

  IF NEW.status = 'completada' THEN
    v_level := COALESCE(NEW.nivel_alerta, NEW.report->>'nivel_alerta', 'VERDE');
    v_pct := LEAST(100, GREATEST(0, COALESCE(
      NEW.global_pct,
      (NEW.report->>'global_pct')::integer,
      (NEW.report #>> '{scores,global_pct}')::integer,
      (NEW.report #>> '{puntuaciones,global_pct}')::integer,
      (NEW.report #>> '{escalas,global,porcentaje_bienestar}')::integer,
      CASE WHEN v_level = 'ROJO' THEN 25 WHEN v_level = 'AMARILLO' THEN 65 ELSE 88 END
    )));
    v_score := ROUND((v_pct::numeric / 10.0), 1);
    v_raw_score := NEW.report->>'score_bienestar_global';
    IF v_raw_score IS NOT NULL AND v_raw_score ~ '^[0-9]+(\.[0-9]+)?$' THEN
      v_score := LEAST(10.0, GREATEST(0.0, v_raw_score::numeric));
    END IF;
    v_headline := COALESCE(NULLIF(NEW.report->>'home_headline', ''), v_first_name || ' conversó por teléfono con OYE (' || v_dur || ' s)');
    v_summary := COALESCE(NULLIF(NEW.report->>'summary', ''), NULLIF(NEW.report->>'resumen_ejecutivo', ''), NULLIF(NEW.motivo, ''), 'Llamada telefónica realizada con ' || v_first_name || ' de ' || v_dur || ' segundos de duración.');
    v_insight := COALESCE(NULLIF(NEW.report->>'oye_recuerda_insight', ''), NULLIF(NEW.report->>'nota_memoria', ''), 'Llamada completada (' || v_dur || ' s).');
    v_diag := COALESCE(NULLIF(NEW.report->>'diagnostico_situacion_ejecutivo', ''), v_summary);

    NEW.nivel_alerta := v_level;
    NEW.global_pct := v_pct;
    NEW.activar_protocolo_voy_yo := COALESCE(NEW.activar_protocolo_voy_yo, (v_level <> 'VERDE'));
    NEW.motivo := v_summary;

    NEW.report := COALESCE(NEW.report, '{}'::jsonb) || jsonb_build_object(
      'schema_version', '1.0',
      'telefono_usuario', COALESCE(NEW.telefono_usuario, ''),
      'timestamp_evaluacion', COALESCE(NEW.report->>'timestamp_evaluacion', now()::text),
      'nivel_alerta', v_level,
      'score_bienestar_global', v_score,
      'global_pct', v_pct,
      'sub_percentages', COALESCE(NEW.report->'sub_percentages', jsonb_build_object('mood', v_pct, 'social', v_pct, 'chat', v_pct, 'routine', v_pct)),
      'home_headline', v_headline,
      'call_title', COALESCE(NULLIF(NEW.report->>'call_title', ''), 'Llamada telefónica · ' || v_dur || ' s'),
      'summary', v_summary,
      'oye_recuerda_insight', v_insight,
      'nota_memoria', v_insight,
      'top_badges', COALESCE(NEW.report->'top_badges', jsonb_build_array('Llamada atendida (' || v_dur || ' s)')),
      'bottom_tags', COALESCE(NEW.report->'bottom_tags', NEW.report->'senales_detectadas', jsonb_build_array('Duración: ' || v_dur || ' s')),
      'senales_detectadas', COALESCE(NEW.report->'senales_detectadas', jsonb_build_array('Duración: ' || v_dur || ' s')),
      'citas_textuales', COALESCE(NEW.report->'citas_textuales', jsonb_build_array()),
      'diagnostico_situacion_ejecutivo', v_diag,
      'recomendacion_familiar', COALESCE(NULLIF(NEW.report->>'recomendacion_familiar', ''), 'Mantener el seguimiento telefónico habitual.'),
      'evaluacion_escalas', COALESCE(NEW.report->'evaluacion_escalas', jsonb_build_object(
        'soledad_ucla', jsonb_build_object('nivel', 'SIN_RIESGO', 'puntuacion_estimada', 3, 'evidencia_escuchada', 'Llamada atendida durante ' || v_dur || ' segundos.'),
        'animo_yesavage_gds5', jsonb_build_object('nivel', 'ESTABLE', 'puntuacion_estimada', 0, 'evidencia_escuchada', 'Conversación sostenida durante ' || v_dur || ' segundos.'),
        'autocuidado_y_salud', jsonb_build_object('alimentacion_hidratacion', 'NO_MENCIONADO', 'sueno_descanso', 'NO_MENCIONADO', 'adherencia_medicacion', 'NO_MENCIONADA', 'evidencia_escuchada', 'Sin incidencias de salud reportadas.'),
        'indicadores_vocales_cognitivos', jsonb_build_object('estado', 'FLUIDO_ORIENTADO', 'observacion', 'Duración total registrada: ' || v_dur || ' segundos.')
      )),
      'prescripcion_y_derivacion_humana', COALESCE(NEW.report->'prescripcion_y_derivacion_humana', jsonb_build_object(
        'activar_protocolo_voy_yo', (v_level <> 'VERDE'),
        'anillo_derivacion_recomendado', CASE WHEN v_level = 'ROJO' THEN 'ANILLO_1_FAMILIA' WHEN v_level = 'AMARILLO' THEN 'ANILLO_2_VOLUNTARIO_CRUZ_ROJA_ONG' ELSE 'NINGUNO' END,
        'mensaje_sms_alerta', v_summary,
        'prescripcion_social_barrio', 'Seguimiento habitual.'
      ))
    );
  END IF;

  RETURN NEW;
END;
$function$;

-- 7. GDPR Art. 20 Portability Export & Art. 17 Anonymization/Erasure RPCs
CREATE OR REPLACE FUNCTION public.export_senior_rgpd_data(_senior_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_senior jsonb;
  v_care jsonb;
  v_calls jsonb;
  v_alerts jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT public.can_care(_senior_id, auth.uid()) THEN
    RETURN NULL;
  END IF;

  SELECT to_jsonb(s) - 'org_id' INTO v_senior FROM public.seniors s WHERE s.id = _senior_id;
  IF v_senior IS NULL THEN RETURN NULL; END IF;

  SELECT COALESCE(jsonb_agg(row_to_json(sc)), '[]'::jsonb) INTO v_care
  FROM (SELECT key_contact_name, key_contact_phone, meds, appointments, birthday, updated_at FROM public.senior_care WHERE senior_id = _senior_id) sc;

  SELECT COALESCE(jsonb_agg(row_to_json(cl)), '[]'::jsonb) INTO v_calls
  FROM (SELECT id, created_at, status, duracion_seg, nivel_alerta, global_pct, report FROM public.call_logs WHERE person_id = _senior_id::text ORDER BY created_at DESC LIMIT 200) cl;

  SELECT COALESCE(jsonb_agg(row_to_json(al)), '[]'::jsonb) INTO v_alerts
  FROM (SELECT id, created_at, status, mood, need, summary, visit_note FROM public.alerts WHERE senior_id = _senior_id ORDER BY created_at DESC LIMIT 200) al;

  RETURN jsonb_build_object(
    'exported_at', now(),
    'rgpd_basis', 'Art. 20 Portabilidad · Datos de acompañamiento OYE',
    'senior', v_senior,
    'care_sheet', v_care,
    'call_logs', v_calls,
    'alerts', v_alerts
  );
END;
$function$;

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

  UPDATE public.call_schedules SET active = false WHERE senior_id = _senior_id;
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
  SET nombre = 'Persona suprimida RGPD', telefono_usuario = '', transcript_turns = '[]'::jsonb,
      report = jsonb_build_object('rgpd_erased', true, 'erased_at', now()), motivo = 'Registro suprimido conforme Art. 17 RGPD'
  WHERE person_id = _senior_id::text;
  UPDATE public.alerts
  SET senior_name = 'Persona suprimida RGPD', summary = 'Registro suprimido conforme Art. 17 RGPD',
      transcript = '[]'::jsonb, signals = '{}'::text[], memory_note = ''
  WHERE senior_id = _senior_id;
  UPDATE public.seniors
  SET name = 'Persona suprimida RGPD', phone = '', address = '', family_contact = '', notes = '',
      active = false, consent_revoked_at = now(), updated_at = now()
  WHERE id = _senior_id;

  RETURN true;
END;
$function$;

-- 8. Revoke EXECUTE from PUBLIC & anon on SECURITY DEFINER RPCs & internal trigger functions
REVOKE ALL ON FUNCTION public.forward_dev_call_to_make() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_first_admin() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.normalize_call_log_fields() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sync_call_log_to_alerts() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.demo_people() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.demo_volunteer() FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.accept_alert(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.accept_alert(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.add_demo_person(text, text, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.add_demo_person(text, text, integer, text) TO authenticated;
REVOKE ALL ON FUNCTION public.arrive_alert(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.arrive_alert(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.can_care(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_care(uuid, uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.can_manage_person(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_manage_person(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.complete_alert(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_alert(uuid, text) TO authenticated;
REVOKE ALL ON FUNCTION public.eligible_alert(public.alerts, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.eligible_alert(public.alerts, uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.erase_senior_rgpd_data(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.erase_senior_rgpd_data(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.export_senior_rgpd_data(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.export_senior_rgpd_data(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;
REVOKE ALL ON FUNCTION public.is_console_operator(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_console_operator(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.is_ong(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_ong(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.manage_person(uuid, boolean, text, text, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.manage_person(uuid, boolean, text, text, integer, text) TO authenticated;
REVOKE ALL ON FUNCTION public.operator_is_demo_scope(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.operator_is_demo_scope(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.operator_org_id(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.operator_org_id(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.person_edit_details(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.person_edit_details(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.person_options() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.person_options() TO authenticated;
REVOKE ALL ON FUNCTION public.release_alert(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.release_alert(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.review_person_link(uuid, uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_person_link(uuid, uuid, boolean) TO authenticated;
REVOKE ALL ON FUNCTION public.visible_alerts(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.visible_alerts(uuid, integer) TO authenticated;
REVOKE ALL ON FUNCTION public.visit_allowed(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.visit_allowed(uuid) TO authenticated;
