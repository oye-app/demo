-- OYE Multi-Tenant org_id Scoping & Privilege Lockdown for Console Command RPCs
-- Project: lkbplpptjkajtyvcdier (synced with close_null_org_failopen_and_volunteer_isolation + console_strict_multitenant_failclosed)

CREATE OR REPLACE FUNCTION public.console_my_organization()
 RETURNS TABLE(id uuid, name text, neighborhood text, sector text, daily_rate_eur numeric)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_org_id uuid;
BEGIN
  IF NOT public.is_console_operator(auth.uid()) THEN
    RETURN;
  END IF;
  IF public.operator_is_demo_scope(auth.uid()) THEN
    RETURN QUERY
    SELECT '00000000-0000-0000-0000-000000000000'::uuid,
           'OYE Demo ONG · Entidad Muestra'::text,
           'Chamberí'::text,
           'ong'::text,
           0.46::numeric;
    RETURN;
  END IF;
  v_org_id := public.operator_org_id(auth.uid());
  IF v_org_id IS NULL THEN
    RETURN;
  END IF;
  RETURN QUERY
  SELECT o.id, o.name, o.neighborhood, o.sector, o.daily_rate_eur
  FROM public.organizations o
  WHERE o.id = v_org_id
  LIMIT 1;
END;
$function$;

CREATE OR REPLACE FUNCTION public.console_batch_upsert_seniors(_rows jsonb)
 RETURNS TABLE(inserted_count integer, updated_count integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_demo boolean;
  v_org_id uuid;
  v_item jsonb;
  v_name text;
  v_phone text;
  v_age integer;
  v_neighborhood text;
  v_family_contact text;
  v_key_name text;
  v_key_phone text;
  v_meds text;
  v_appointments text;
  v_senior_id uuid;
  v_ins integer := 0;
  v_upd integer := 0;
BEGIN
  IF NOT public.is_console_operator(auth.uid()) THEN RETURN; END IF;
  v_demo := public.operator_is_demo_scope(auth.uid());
  v_org_id := public.operator_org_id(auth.uid());
  IF NOT v_demo AND v_org_id IS NULL THEN RETURN; END IF;
  IF _rows IS NULL OR jsonb_typeof(_rows) <> 'array' THEN
    RETURN QUERY SELECT 0, 0;
    RETURN;
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(_rows) LIMIT 500
  LOOP
    v_name := trim(COALESCE(v_item->>'name', ''));
    IF v_name = '' THEN CONTINUE; END IF;

    v_phone := trim(COALESCE(v_item->>'phone', ''));
    v_age := CASE WHEN (v_item->>'age') ~ '^[0-9]+$' THEN LEAST(120, GREATEST(50, (v_item->>'age')::integer)) ELSE NULL END;
    v_neighborhood := COALESCE(NULLIF(trim(COALESCE(v_item->>'neighborhood', '')), ''), 'Chamberí');
    v_family_contact := trim(COALESCE(v_item->>'family_contact', ''));
    v_key_name := trim(COALESCE(v_item->>'key_contact_name', ''));
    v_key_phone := trim(COALESCE(v_item->>'key_contact_phone', ''));
    v_meds := trim(COALESCE(v_item->>'meds', ''));
    v_appointments := trim(COALESCE(v_item->>'appointments', ''));

    SELECT s.id INTO v_senior_id
    FROM public.seniors s
    WHERE s.active = true
      AND ((v_demo AND s.is_demo = true) OR (NOT v_demo AND s.is_demo = false AND s.org_id = v_org_id))
      AND ((v_phone <> '' AND regexp_replace(s.phone, '[^0-9+]', '', 'g') = regexp_replace(v_phone, '[^0-9+]', '', 'g')) OR lower(trim(s.name)) = lower(v_name))
    LIMIT 1;

    IF v_senior_id IS NOT NULL THEN
      UPDATE public.seniors
      SET age = COALESCE(v_age, age),
          phone = CASE WHEN v_phone <> '' THEN v_phone ELSE phone END,
          neighborhood = CASE WHEN v_neighborhood <> '' THEN v_neighborhood ELSE neighborhood END,
          family_contact = CASE WHEN v_family_contact <> '' THEN v_family_contact ELSE family_contact END,
          consent_at = COALESCE(consent_at, now()),
          consent_by = CASE WHEN consent_by = '' THEN 'org_batch_import' ELSE consent_by END,
          consent_version = CASE WHEN consent_version = '' THEN 'rgpd-v1' ELSE consent_version END,
          updated_at = now()
      WHERE id = v_senior_id;
      v_upd := v_upd + 1;
    ELSE
      INSERT INTO public.seniors (name, age, phone, neighborhood, family_contact, active, is_demo, org_id, consent_at, consent_by, consent_version)
      VALUES (v_name, v_age, v_phone, v_neighborhood, v_family_contact, true, v_demo, CASE WHEN v_demo THEN NULL ELSE v_org_id END, now(), 'org_batch_import', 'rgpd-v1')
      RETURNING id INTO v_senior_id;
      v_ins := v_ins + 1;
    END IF;

    IF v_key_name <> '' OR v_key_phone <> '' OR v_meds <> '' OR v_appointments <> '' THEN
      IF EXISTS (SELECT 1 FROM public.senior_care sc WHERE sc.senior_id = v_senior_id) THEN
        UPDATE public.senior_care
        SET key_contact_name = CASE WHEN v_key_name <> '' THEN v_key_name ELSE key_contact_name END,
            key_contact_phone = CASE WHEN v_key_phone <> '' THEN v_key_phone ELSE key_contact_phone END,
            meds = CASE WHEN v_meds <> '' THEN v_meds ELSE meds END,
            appointments = CASE WHEN v_appointments <> '' THEN v_appointments ELSE appointments END,
            updated_at = now()
        WHERE senior_id = v_senior_id;
      ELSE
        INSERT INTO public.senior_care (senior_id, senior_name, created_by, key_contact_name, key_contact_phone, meds, appointments)
        VALUES (v_senior_id, v_name, auth.uid(), v_key_name, v_key_phone, v_meds, v_appointments);
      END IF;
    END IF;
  END LOOP;

  RETURN QUERY SELECT v_ins, v_upd;
END;
$function$;

CREATE OR REPLACE FUNCTION public.console_census_snapshot()
 RETURNS TABLE(senior_id uuid, name text, age integer, phone text, neighborhood text, family_contact text, active boolean, notes text, is_demo boolean, key_contact_name text, key_contact_phone text, meds text, appointments text, birthday text, schedule_active boolean, schedule_call_hour integer, schedule_days integer[], schedule_last_run_on text, schedule_last_error text, active_alert_id uuid, active_alert_status text, active_alert_mood text, active_alert_need text, active_alert_created_at timestamp with time zone, active_alert_volunteer_id uuid, active_alert_volunteer_name text, active_alert_summary text, active_alert_memory_note text, active_alert_signals text[], latest_call_id uuid, latest_call_status text, latest_call_at timestamp with time zone, latest_nivel_alerta text, latest_global_pct integer, latest_duracion_seg integer, latest_headline text, latest_summary text, latest_ucla_score numeric, latest_yesavage_score numeric, latest_adherencia text, latest_vocal_estado text, latest_riqueza_lexica numeric, latest_palabras_resp numeric, latest_latencia_seg numeric, latest_tendencia text, latest_anillo text, latest_cita text, calls_7d integer, green_7d integer, amber_red_7d integer, avg_global_pct_7d numeric, prev_global_pct integer, visits_30d integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_demo boolean;
  v_org_id uuid;
BEGIN
  IF NOT public.is_console_operator(auth.uid()) THEN RETURN; END IF;
  v_demo := public.operator_is_demo_scope(auth.uid());
  v_org_id := public.operator_org_id(auth.uid());
  IF NOT v_demo AND v_org_id IS NULL THEN RETURN; END IF;

  RETURN QUERY
  SELECT
    s.id, s.name, s.age, s.phone, s.neighborhood, s.family_contact, s.active, s.notes, s.is_demo,
    COALESCE(sc.key_contact_name, '')::text, COALESCE(sc.key_contact_phone, '')::text, COALESCE(sc.meds, '')::text, COALESCE(sc.appointments, '')::text, COALESCE(sc.birthday, '')::text,
    COALESCE(cs.active, false), cs.call_hour, cs.days, cs.last_run_on::text, COALESCE(cs.last_error, '')::text,
    aa.id, aa.status, aa.mood, aa.need, aa.created_at, aa.volunteer_id, aa.volunteer_name, aa.summary, aa.memory_note, aa.signals,
    lc.id, lc.status, lc.created_at, lc.nivel_alerta, lc.global_pct, lc.duracion_seg,
    COALESCE(lc.report->>'home_headline', '')::text, COALESCE(lc.report->>'summary', lc.motivo, '')::text,
    CASE WHEN (lc.report #>> '{evaluacion_escalas,soledad_ucla,puntuacion_estimada}') ~ '^-?[0-9]+(\.[0-9]+)?$' THEN (lc.report #>> '{evaluacion_escalas,soledad_ucla,puntuacion_estimada}')::numeric
         WHEN (lc.report #>> '{scores,ucla3,score}') ~ '^-?[0-9]+(\.[0-9]+)?$' THEN
           CASE WHEN (lc.report #>> '{scores,ucla3,max}') = '6' THEN LEAST(9, GREATEST(3, (lc.report #>> '{scores,ucla3,score}')::numeric + 3))
                ELSE (lc.report #>> '{scores,ucla3,score}')::numeric END
         ELSE NULL END,
    CASE WHEN (lc.report #>> '{scores,yesavage_gds5,score}') ~ '^-?[0-9]+(\.[0-9]+)?$' THEN (lc.report #>> '{scores,yesavage_gds5,score}')::numeric
         WHEN (lc.report #>> '{evaluacion_escalas,animo_yesavage_gds5,puntuacion_estimada}') ~ '^-?[0-9]+(\.[0-9]+)?$' THEN (lc.report #>> '{evaluacion_escalas,animo_yesavage_gds5,puntuacion_estimada}')::numeric ELSE NULL END,
    COALESCE(lc.report #>> '{evaluacion_escalas,autocuidado_y_salud,adherencia_medicacion}', '')::text,
    COALESCE(lc.report #>> '{evaluacion_escalas,indicadores_vocales_cognitivos,estado}', '')::text,
    CASE WHEN (lc.report #>> '{evaluacion_escalas,indicadores_vocales_cognitivos,biomarcadores,riqueza_lexica_pct}') ~ '^-?[0-9]+(\.[0-9]+)?$' THEN (lc.report #>> '{evaluacion_escalas,indicadores_vocales_cognitivos,biomarcadores,riqueza_lexica_pct}')::numeric ELSE NULL END,
    CASE WHEN (lc.report #>> '{evaluacion_escalas,indicadores_vocales_cognitivos,biomarcadores,palabras_por_respuesta}') ~ '^-?[0-9]+(\.[0-9]+)?$' THEN (lc.report #>> '{evaluacion_escalas,indicadores_vocales_cognitivos,biomarcadores,palabras_por_respuesta}')::numeric ELSE NULL END,
    CASE WHEN (lc.report #>> '{evaluacion_escalas,indicadores_vocales_cognitivos,biomarcadores,latencia_respuesta_seg}') ~ '^-?[0-9]+(\.[0-9]+)?$' THEN (lc.report #>> '{evaluacion_escalas,indicadores_vocales_cognitivos,biomarcadores,latencia_respuesta_seg}')::numeric ELSE NULL END,
    COALESCE(lc.report #>> '{tendencia_longitudinal,tendencia}', '')::text,
    COALESCE(lc.report #>> '{prescripcion_y_derivacion_humana,anillo_derivacion_recomendado}', '')::text,
    COALESCE(lc.report #>> '{citas_textuales,0}', '')::text,
    COALESCE(st.calls_7d, 0)::integer, COALESCE(st.green_7d, 0)::integer, COALESCE(st.amber_red_7d, 0)::integer, st.avg_global_pct_7d, st.prev_global_pct, COALESCE(vst.visits_30d, 0)::integer
  FROM public.seniors s
  LEFT JOIN LATERAL (SELECT sc1.* FROM public.senior_care sc1 WHERE sc1.senior_id = s.id ORDER BY sc1.updated_at DESC LIMIT 1) sc ON true
  LEFT JOIN LATERAL (SELECT cs1.* FROM public.call_schedules cs1 WHERE cs1.senior_id = s.id ORDER BY cs1.created_at DESC LIMIT 1) cs ON true
  LEFT JOIN LATERAL (SELECT a1.* FROM public.alerts a1 WHERE a1.senior_id = s.id AND a1.status IN ('open', 'accepted', 'arrived') ORDER BY CASE WHEN a1.status = 'open' THEN 0 ELSE 1 END, a1.created_at DESC LIMIT 1) aa ON true
  LEFT JOIN LATERAL (SELECT cl1.* FROM public.call_logs cl1 WHERE cl1.person_id = s.id::text ORDER BY cl1.created_at DESC LIMIT 1) lc ON true
  LEFT JOIN LATERAL (
    SELECT
      count(*) FILTER (WHERE cl2.created_at >= now() - interval '7 days')::integer AS calls_7d,
      count(*) FILTER (WHERE cl2.created_at >= now() - interval '7 days' AND cl2.status = 'completada' AND COALESCE(cl2.nivel_alerta, cl2.report->>'nivel_alerta', 'VERDE') = 'VERDE')::integer AS green_7d,
      count(*) FILTER (WHERE cl2.created_at >= now() - interval '7 days' AND (cl2.status IN ('urgencia_en_curso', 'no_contesta') OR COALESCE(cl2.nivel_alerta, cl2.report->>'nivel_alerta', '') IN ('AMARILLO', 'ROJO')))::integer AS amber_red_7d,
      round(avg(cl2.global_pct) FILTER (WHERE cl2.created_at >= now() - interval '7 days' AND cl2.status = 'completada' AND cl2.global_pct IS NOT NULL), 1) AS avg_global_pct_7d,
      (SELECT cl3.global_pct FROM public.call_logs cl3 WHERE cl3.person_id = s.id::text AND cl3.status = 'completada' AND cl3.global_pct IS NOT NULL ORDER BY cl3.created_at DESC OFFSET 1 LIMIT 1) AS prev_global_pct
    FROM public.call_logs cl2 WHERE cl2.person_id = s.id::text
  ) st ON true
  LEFT JOIN LATERAL (SELECT count(*)::integer AS visits_30d FROM public.alerts av WHERE av.senior_id = s.id AND av.status = 'visited' AND COALESCE(av.visited_at, av.updated_at, av.created_at) >= now() - interval '30 days') vst ON true
  WHERE s.active = true
    AND ((v_demo AND s.is_demo = true) OR (NOT v_demo AND s.is_demo = false AND s.org_id = v_org_id))
  ORDER BY
    CASE WHEN lc.status = 'urgencia_en_curso' THEN 0 WHEN aa.status = 'open' AND aa.mood = 'no_contesta' THEN 1 WHEN COALESCE(lc.nivel_alerta, '') = 'ROJO' THEN 2 WHEN aa.status = 'open' THEN 3 WHEN COALESCE(lc.nivel_alerta, '') = 'AMARILLO' THEN 4 ELSE 5 END,
    aa.created_at ASC NULLS LAST, s.name ASC;
END;
$function$;

CREATE OR REPLACE FUNCTION public.console_cohort_summary()
 RETURNS TABLE(total_seniors integer, active_schedules integer, paused_schedules integer, open_alerts integer, no_answer_open integer, dispatched_active integer, calls_30d integer, green_calls_30d integer, filter_green_pct numeric, visits_30d integer, avg_dispatch_min numeric, avg_global_pct_30d numeric, avg_ucla_30d numeric, avg_yesavage_30d numeric, med_confirmed_30d integer, med_evaluated_30d integer, avg_riqueza_lexica_30d numeric, silent_deterioration_count integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_demo boolean;
  v_org_id uuid;
BEGIN
  IF NOT public.is_console_operator(auth.uid()) THEN RETURN; END IF;
  v_demo := public.operator_is_demo_scope(auth.uid());
  v_org_id := public.operator_org_id(auth.uid());
  IF NOT v_demo AND v_org_id IS NULL THEN RETURN; END IF;

  RETURN QUERY
  WITH visible_seniors AS (
    SELECT s.id FROM public.seniors s
    WHERE s.active = true
      AND ((v_demo AND s.is_demo = true) OR (NOT v_demo AND s.is_demo = false AND s.org_id = v_org_id))
  ),
  sched_stats AS (
    SELECT count(*) FILTER (WHERE cs.active = true)::integer AS active_cnt, count(*) FILTER (WHERE cs.active = false)::integer AS paused_cnt
    FROM visible_seniors vs LEFT JOIN LATERAL (SELECT cs1.active FROM public.call_schedules cs1 WHERE cs1.senior_id = vs.id ORDER BY cs1.created_at DESC LIMIT 1) cs ON true
  ),
  alert_stats AS (
    SELECT count(*) FILTER (WHERE a.status = 'open')::integer AS open_cnt,
      count(*) FILTER (WHERE a.status = 'open' AND a.mood = 'no_contesta')::integer AS no_ans_cnt,
      count(*) FILTER (WHERE a.status IN ('accepted', 'arrived'))::integer AS disp_cnt,
      count(*) FILTER (WHERE a.status = 'visited' AND COALESCE(a.visited_at, a.updated_at, a.created_at) >= now() - interval '30 days')::integer AS visits_cnt,
      round(avg(CASE WHEN a.accepted_at IS NOT NULL AND a.created_at >= now() - interval '30 days' THEN GREATEST(0, EXTRACT(EPOCH FROM (a.accepted_at - a.created_at)) / 60.0) ELSE NULL END)::numeric, 1) AS avg_disp_min
    FROM public.alerts a JOIN visible_seniors vs ON vs.id = a.senior_id
  ),
  calls_30 AS (
    SELECT cl.person_id, cl.status, cl.nivel_alerta, cl.global_pct, cl.report, cl.created_at
    FROM public.call_logs cl JOIN visible_seniors vs ON vs.id::text = cl.person_id WHERE cl.created_at >= now() - interval '30 days'
  ),
  call_agg AS (
    SELECT count(*)::integer AS total_c,
      count(*) FILTER (WHERE c.status = 'completada' AND COALESCE(c.nivel_alerta, c.report->>'nivel_alerta', 'VERDE') = 'VERDE')::integer AS green_c,
      round(avg(c.global_pct) FILTER (WHERE c.status = 'completada' AND c.global_pct IS NOT NULL), 1) AS avg_pct,
      round(avg(CASE WHEN (c.report #>> '{evaluacion_escalas,soledad_ucla,puntuacion_estimada}') ~ '^-?[0-9]+(\.[0-9]+)?$' THEN (c.report #>> '{evaluacion_escalas,soledad_ucla,puntuacion_estimada}')::numeric
                     WHEN (c.report #>> '{scores,ucla3,score}') ~ '^-?[0-9]+(\.[0-9]+)?$' THEN
                       CASE WHEN (c.report #>> '{scores,ucla3,max}') = '6' THEN LEAST(9, GREATEST(3, (c.report #>> '{scores,ucla3,score}')::numeric + 3))
                            ELSE (c.report #>> '{scores,ucla3,score}')::numeric END
                     ELSE NULL END), 1) AS avg_ucla,
      round(avg(CASE WHEN (c.report #>> '{scores,yesavage_gds5,score}') ~ '^-?[0-9]+(\.[0-9]+)?$' THEN (c.report #>> '{scores,yesavage_gds5,score}')::numeric WHEN (c.report #>> '{evaluacion_escalas,animo_yesavage_gds5,puntuacion_estimada}') ~ '^-?[0-9]+(\.[0-9]+)?$' THEN (c.report #>> '{evaluacion_escalas,animo_yesavage_gds5,puntuacion_estimada}')::numeric ELSE NULL END), 1) AS avg_yesavage,
      count(*) FILTER (WHERE c.status = 'completada' AND (c.report #>> '{evaluacion_escalas,autocuidado_y_salud,adherencia_medicacion}') = 'CONFIRMADA')::integer AS med_conf,
      count(*) FILTER (WHERE c.status = 'completada' AND (c.report #>> '{evaluacion_escalas,autocuidado_y_salud,adherencia_medicacion}') IN ('CONFIRMADA', 'DUDOSA', 'NO_TOMADA'))::integer AS med_eval,
      round(avg(CASE WHEN (c.report #>> '{evaluacion_escalas,indicadores_vocales_cognitivos,biomarcadores,riqueza_lexica_pct}') ~ '^-?[0-9]+(\.[0-9]+)?$' THEN (c.report #>> '{evaluacion_escalas,indicadores_vocales_cognitivos,biomarcadores,riqueza_lexica_pct}')::numeric ELSE NULL END), 1) AS avg_lex
    FROM calls_30 c
  ),
  det_cnt AS (
    SELECT count(*)::integer AS cnt FROM visible_seniors vs
    WHERE EXISTS (
      SELECT 1 FROM (SELECT cl.global_pct, COALESCE(cl.nivel_alerta, cl.report->>'nivel_alerta', 'VERDE') AS lvl, row_number() OVER (ORDER BY cl.created_at DESC) AS rn FROM public.call_logs cl WHERE cl.person_id = vs.id::text AND cl.status = 'completada') r
      HAVING count(*) FILTER (WHERE r.rn <= 3 AND r.lvl IN ('AMARILLO', 'ROJO')) >= 2
         OR (max(CASE WHEN r.rn = 1 THEN r.global_pct END) IS NOT NULL AND max(CASE WHEN r.rn = 2 THEN r.global_pct END) IS NOT NULL AND (max(CASE WHEN r.rn = 2 THEN r.global_pct END) - max(CASE WHEN r.rn = 1 THEN r.global_pct END)) >= 15)
    )
  )
  SELECT (SELECT count(*)::integer FROM visible_seniors), COALESCE(ss.active_cnt, 0), COALESCE(ss.paused_cnt, 0), COALESCE(als.open_cnt, 0), COALESCE(als.no_ans_cnt, 0), COALESCE(als.disp_cnt, 0), COALESCE(ca.total_c, 0), COALESCE(ca.green_c, 0),
    CASE WHEN COALESCE(ca.total_c, 0) > 0 THEN round((ca.green_c::numeric / ca.total_c::numeric) * 100.0, 1) ELSE NULL END,
    COALESCE(als.visits_cnt, 0), als.avg_disp_min, ca.avg_pct, ca.avg_ucla, ca.avg_yesavage, COALESCE(ca.med_conf, 0), COALESCE(ca.med_eval, 0), ca.avg_lex, COALESCE(dc.cnt, 0)
  FROM sched_stats ss CROSS JOIN alert_stats als CROSS JOIN call_agg ca CROSS JOIN det_cnt dc;
END;
$function$;

CREATE OR REPLACE FUNCTION public.console_dispatch_volunteer(_alert_id uuid, _volunteer_id uuid DEFAULT NULL::uuid, _volunteer_name text DEFAULT ''::text, _dispatch_note text DEFAULT ''::text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_demo boolean;
  v_org_id uuid;
  v_alert public.alerts;
  v_senior record;
  v_name text;
  v_short_name text;
  v_profile_id uuid;
BEGIN
  IF NOT public.is_console_operator(auth.uid()) THEN RETURN false; END IF;
  v_demo := public.operator_is_demo_scope(auth.uid());
  v_org_id := public.operator_org_id(auth.uid());
  IF NOT v_demo AND v_org_id IS NULL THEN RETURN false; END IF;

  SELECT * INTO v_alert FROM public.alerts WHERE id = _alert_id FOR UPDATE;
  IF NOT FOUND OR v_alert.status NOT IN ('open', 'accepted') THEN RETURN false; END IF;

  SELECT s.is_demo, s.org_id INTO v_senior FROM public.seniors s WHERE s.id = v_alert.senior_id;
  IF NOT FOUND OR NOT ((v_demo AND v_senior.is_demo = true) OR (NOT v_demo AND v_senior.is_demo = false AND v_senior.org_id = v_org_id)) THEN RETURN false; END IF;

  v_name := trim(COALESCE(_volunteer_name, ''));
  v_profile_id := NULL;
  IF _volunteer_id IS NOT NULL THEN
    SELECT p.id, COALESCE(NULLIF(v_name, ''), p.full_name)
    INTO v_profile_id, v_name
    FROM public.profiles p
    WHERE p.id = _volunteer_id
      AND p.persona = 'voluntario'
      AND (
        (v_demo AND EXISTS (SELECT 1 FROM public.demo_members dm WHERE dm.user_id = p.id AND dm.kind = 'voluntario'))
        OR (NOT v_demo AND NOT EXISTS (SELECT 1 FROM public.demo_members dm WHERE dm.user_id = p.id) AND (
          EXISTS (SELECT 1 FROM public.volunteers v WHERE v.is_demo = false AND v.org_id = v_org_id AND lower(trim(v.name)) = lower(trim(p.full_name)))
          OR EXISTS (SELECT 1 FROM public.alerts a2 JOIN public.seniors s2 ON s2.id = a2.senior_id WHERE a2.volunteer_id = p.id AND s2.is_demo = false AND s2.org_id = v_org_id)
        ))
      );
    IF v_profile_id IS NULL THEN
      SELECT v.name INTO v_name
      FROM public.volunteers v
      WHERE v.id = _volunteer_id
        AND ((v_demo AND v.is_demo = true) OR (NOT v_demo AND v.is_demo = false AND v.org_id = v_org_id));
    END IF;
  END IF;
  IF trim(COALESCE(v_name, '')) = '' THEN RETURN false; END IF;
  v_short_name := split_part(trim(v_name), ' ', 1);

  UPDATE public.alerts
  SET status = 'accepted', volunteer_id = v_profile_id, volunteer_name = v_short_name, accepted_at = COALESCE(accepted_at, now()),
      visit_note = CASE WHEN trim(COALESCE(_dispatch_note, '')) <> '' THEN trim(_dispatch_note) ELSE visit_note END, updated_at = now()
  WHERE id = _alert_id;
  RETURN FOUND;
END;
$function$;

CREATE OR REPLACE FUNCTION public.console_get_senior_dossier(_senior_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_demo boolean;
  v_org_id uuid;
  v_senior record;
  v_interventions jsonb;
  v_alerts jsonb;
BEGIN
  IF NOT public.is_console_operator(auth.uid()) THEN RETURN jsonb_build_object('interventions', '[]'::jsonb, 'alerts', '[]'::jsonb); END IF;
  v_demo := public.operator_is_demo_scope(auth.uid());
  v_org_id := public.operator_org_id(auth.uid());
  IF NOT v_demo AND v_org_id IS NULL THEN RETURN jsonb_build_object('interventions', '[]'::jsonb, 'alerts', '[]'::jsonb); END IF;
  SELECT s.is_demo, s.org_id INTO v_senior FROM public.seniors s WHERE s.id = _senior_id;
  IF NOT FOUND OR NOT ((v_demo AND v_senior.is_demo = true) OR (NOT v_demo AND v_senior.is_demo = false AND v_senior.org_id = v_org_id)) THEN
    RETURN jsonb_build_object('interventions', '[]'::jsonb, 'alerts', '[]'::jsonb);
  END IF;

  SELECT COALESCE(jsonb_agg(row_to_json(t)), '[]'::jsonb) INTO v_interventions
  FROM (SELECT id, senior_id, alert_id, author_name, category, ring, title, details, outcome, created_at FROM public.care_interventions WHERE senior_id = _senior_id AND is_demo = v_demo ORDER BY created_at DESC LIMIT 30) t;
  SELECT COALESCE(jsonb_agg(row_to_json(a)), '[]'::jsonb) INTO v_alerts
  FROM (SELECT id, status, mood, need, volunteer_name, summary, memory_note, visit_note, created_at, accepted_at, arrived_at, visited_at FROM public.alerts WHERE senior_id = _senior_id ORDER BY created_at DESC LIMIT 20) a;
  RETURN jsonb_build_object('interventions', v_interventions, 'alerts', v_alerts);
END;
$function$;

CREATE OR REPLACE FUNCTION public.console_list_community_resources()
 RETURNS SETOF community_resources
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_demo boolean;
  v_org_id uuid;
BEGIN
  IF NOT public.is_console_operator(auth.uid()) THEN RETURN; END IF;
  v_demo := public.operator_is_demo_scope(auth.uid());
  v_org_id := public.operator_org_id(auth.uid());
  IF NOT v_demo AND v_org_id IS NULL THEN RETURN; END IF;
  RETURN QUERY SELECT * FROM public.community_resources
  WHERE active = true
    AND ((v_demo AND is_demo = true) OR (NOT v_demo AND is_demo = false AND org_id = v_org_id))
  ORDER BY neighborhood ASC, category ASC, name ASC;
END;
$function$;

CREATE OR REPLACE FUNCTION public.console_log_intervention(_senior_id uuid, _category text DEFAULT 'nota_coordinacion'::text, _ring integer DEFAULT 2, _title text DEFAULT ''::text, _details text DEFAULT ''::text, _outcome text DEFAULT 'completada'::text, _alert_id uuid DEFAULT NULL::uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_demo boolean;
  v_org_id uuid;
  v_senior record;
  v_author_name text;
  v_id uuid;
BEGIN
  IF NOT public.is_console_operator(auth.uid()) OR trim(COALESCE(_title, '')) = '' THEN RETURN NULL; END IF;
  v_demo := public.operator_is_demo_scope(auth.uid());
  v_org_id := public.operator_org_id(auth.uid());
  IF NOT v_demo AND v_org_id IS NULL THEN RETURN NULL; END IF;
  SELECT s.is_demo, s.org_id INTO v_senior FROM public.seniors s WHERE s.id = _senior_id AND s.active = true;
  IF NOT FOUND OR NOT ((v_demo AND v_senior.is_demo = true) OR (NOT v_demo AND v_senior.is_demo = false AND v_senior.org_id = v_org_id)) THEN RETURN NULL; END IF;
  SELECT COALESCE(NULLIF(trim(p.full_name), ''), 'Coordinación ONG') INTO v_author_name FROM public.profiles p WHERE p.id = auth.uid();
  INSERT INTO public.care_interventions (senior_id, alert_id, author_id, author_name, category, ring, title, details, outcome, is_demo)
  VALUES (_senior_id, _alert_id, auth.uid(), COALESCE(v_author_name, 'Coordinación ONG'), COALESCE(NULLIF(trim(_category), ''), 'nota_coordinacion'), GREATEST(1, LEAST(3, COALESCE(_ring, 2))), trim(_title), trim(COALESCE(_details, '')), COALESCE(NULLIF(trim(_outcome), ''), 'completada'), v_demo)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.console_qa_metrics()
 RETURNS TABLE(total_live_calls integer, simulated_count integer, llm_calls_count integer, deterministic_count integer, verified_count integer, false_positive_count integer, false_negative_count integer, pending_qa_count integer, precision_pct numeric)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_demo boolean;
  v_org_id uuid;
BEGIN
  IF NOT public.is_console_operator(auth.uid()) THEN RETURN; END IF;
  v_demo := public.operator_is_demo_scope(auth.uid());
  v_org_id := public.operator_org_id(auth.uid());
  IF NOT v_demo AND v_org_id IS NULL THEN RETURN; END IF;
  RETURN QUERY
  WITH scoped AS (
    SELECT cl.id, cl.analyzer_model, cl.qa_status, (cl.is_simulated OR COALESCE(cl.conversation_id, '') LIKE 'sim-%') AS is_sim
    FROM public.call_logs cl JOIN public.seniors s ON s.id::text = cl.person_id
    WHERE s.active = true AND ((v_demo AND s.is_demo = true) OR (NOT v_demo AND s.is_demo = false AND s.org_id = v_org_id))
  ),
  agg AS (
    SELECT count(*) FILTER (WHERE NOT is_sim)::integer AS live_cnt, count(*) FILTER (WHERE is_sim)::integer AS sim_cnt,
      count(*) FILTER (WHERE NOT is_sim AND analyzer_model ILIKE '%gpt-4o%')::integer AS llm_cnt,
      count(*) FILTER (WHERE NOT is_sim AND analyzer_model NOT ILIKE '%gpt-4o%')::integer AS det_cnt,
      count(*) FILTER (WHERE NOT is_sim AND qa_status = 'verified_accurate')::integer AS ver_cnt,
      count(*) FILTER (WHERE NOT is_sim AND qa_status = 'false_positive')::integer AS fp_cnt,
      count(*) FILTER (WHERE NOT is_sim AND qa_status = 'false_negative')::integer AS fn_cnt,
      count(*) FILTER (WHERE NOT is_sim AND qa_status = 'pending')::integer AS pend_cnt
    FROM scoped
  )
  SELECT agg.live_cnt, agg.sim_cnt, agg.llm_cnt, agg.det_cnt, agg.ver_cnt, agg.fp_cnt, agg.fn_cnt, agg.pend_cnt,
    CASE WHEN (agg.ver_cnt + agg.fp_cnt + agg.fn_cnt) > 0 THEN round((agg.ver_cnt::numeric / (agg.ver_cnt + agg.fp_cnt + agg.fn_cnt)::numeric) * 100.0, 1) ELSE NULL END
  FROM agg;
END;
$function$;

CREATE OR REPLACE FUNCTION public.console_reopen_alert(_alert_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_demo boolean;
  v_org_id uuid;
  v_alert public.alerts;
  v_senior record;
BEGIN
  IF NOT public.is_console_operator(auth.uid()) THEN RETURN false; END IF;
  v_demo := public.operator_is_demo_scope(auth.uid());
  v_org_id := public.operator_org_id(auth.uid());
  IF NOT v_demo AND v_org_id IS NULL THEN RETURN false; END IF;
  SELECT * INTO v_alert FROM public.alerts WHERE id = _alert_id FOR UPDATE;
  IF NOT FOUND OR v_alert.status NOT IN ('accepted', 'arrived') THEN RETURN false; END IF;
  SELECT s.is_demo, s.org_id INTO v_senior FROM public.seniors s WHERE s.id = v_alert.senior_id;
  IF NOT FOUND OR NOT ((v_demo AND v_senior.is_demo = true) OR (NOT v_demo AND v_senior.is_demo = false AND v_senior.org_id = v_org_id)) THEN RETURN false; END IF;
  UPDATE public.alerts SET status = 'open', volunteer_id = NULL, volunteer_name = '', accepted_at = NULL, arrived_at = NULL, updated_at = now() WHERE id = _alert_id;
  RETURN FOUND;
END;
$function$;

CREATE OR REPLACE FUNCTION public.console_submit_call_qa(_call_id uuid, _qa_status text, _qa_note text DEFAULT ''::text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_demo boolean;
  v_org_id uuid;
  v_person_id text;
  v_senior record;
  v_reviewer text;
BEGIN
  IF NOT public.is_console_operator(auth.uid()) OR _qa_status NOT IN ('pending', 'verified_accurate', 'false_positive', 'false_negative') THEN RETURN false; END IF;
  v_demo := public.operator_is_demo_scope(auth.uid());
  v_org_id := public.operator_org_id(auth.uid());
  IF NOT v_demo AND v_org_id IS NULL THEN RETURN false; END IF;
  SELECT person_id INTO v_person_id FROM public.call_logs WHERE id = _call_id;
  IF NOT FOUND THEN RETURN false; END IF;
  SELECT s.is_demo, s.org_id INTO v_senior FROM public.seniors s WHERE s.id::text = v_person_id;
  IF NOT FOUND OR NOT ((v_demo AND v_senior.is_demo = true) OR (NOT v_demo AND v_senior.is_demo = false AND v_senior.org_id = v_org_id)) THEN RETURN false; END IF;
  SELECT COALESCE(NULLIF(trim(p.full_name), ''), 'Coordinación ONG') INTO v_reviewer FROM public.profiles p WHERE p.id = auth.uid();
  UPDATE public.call_logs SET qa_status = _qa_status, qa_note = trim(COALESCE(_qa_note, '')), qa_reviewed_by = CASE WHEN _qa_status = 'pending' THEN '' ELSE COALESCE(v_reviewer, 'Coordinación ONG') END, qa_reviewed_at = CASE WHEN _qa_status = 'pending' THEN NULL ELSE now() END WHERE id = _call_id;
  RETURN FOUND;
END;
$function$;

CREATE OR REPLACE FUNCTION public.console_toggle_schedule_pause(_senior_id uuid, _paused boolean, _call_hour integer DEFAULT 11)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_demo boolean;
  v_org_id uuid;
  v_senior record;
  v_hour integer;
BEGIN
  IF NOT public.is_console_operator(auth.uid()) THEN RETURN false; END IF;
  v_demo := public.operator_is_demo_scope(auth.uid());
  v_org_id := public.operator_org_id(auth.uid());
  IF NOT v_demo AND v_org_id IS NULL THEN RETURN false; END IF;
  v_hour := GREATEST(8, LEAST(21, COALESCE(_call_hour, 11)));
  SELECT id, name, is_demo, org_id INTO v_senior FROM public.seniors WHERE id = _senior_id AND active = true;
  IF NOT FOUND OR NOT ((v_demo AND v_senior.is_demo = true) OR (NOT v_demo AND v_senior.is_demo = false AND v_senior.org_id = v_org_id)) THEN RETURN false; END IF;
  IF EXISTS (SELECT 1 FROM public.call_schedules WHERE senior_id = _senior_id) THEN
    UPDATE public.call_schedules SET active = NOT _paused, call_hour = CASE WHEN _call_hour IS NOT NULL THEN v_hour ELSE call_hour END WHERE senior_id = _senior_id;
  ELSE
    INSERT INTO public.call_schedules (senior_id, senior_name, created_by, active, call_hour, days) VALUES (_senior_id, v_senior.name, auth.uid(), NOT _paused, v_hour, ARRAY[1,2,3,4,5,6,7]);
  END IF;
  RETURN true;
END;
$function$;

CREATE OR REPLACE FUNCTION public.console_update_senior_profile(_senior_id uuid, _phone text DEFAULT NULL::text, _age integer DEFAULT NULL::integer, _neighborhood text DEFAULT NULL::text, _family_contact text DEFAULT NULL::text, _notes text DEFAULT NULL::text, _key_contact_name text DEFAULT NULL::text, _key_contact_phone text DEFAULT NULL::text, _meds text DEFAULT NULL::text, _appointments text DEFAULT NULL::text, _birthday text DEFAULT NULL::text, _schedule_active boolean DEFAULT NULL::boolean, _schedule_call_hour integer DEFAULT NULL::integer, _schedule_days integer[] DEFAULT NULL::integer[])
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_demo boolean;
  v_org_id uuid;
  v_senior record;
  v_hour integer;
  v_days integer[];
BEGIN
  IF NOT public.is_console_operator(auth.uid()) THEN RETURN false; END IF;
  v_demo := public.operator_is_demo_scope(auth.uid());
  v_org_id := public.operator_org_id(auth.uid());
  IF NOT v_demo AND v_org_id IS NULL THEN RETURN false; END IF;
  SELECT id, name, is_demo, org_id INTO v_senior FROM public.seniors WHERE id = _senior_id AND active = true;
  IF NOT FOUND OR NOT ((v_demo AND v_senior.is_demo = true) OR (NOT v_demo AND v_senior.is_demo = false AND v_senior.org_id = v_org_id)) THEN RETURN false; END IF;

  UPDATE public.seniors
  SET phone = COALESCE(_phone, phone), age = COALESCE(_age, age),
      neighborhood = COALESCE(NULLIF(trim(COALESCE(_neighborhood, '')), ''), neighborhood),
      family_contact = COALESCE(_family_contact, family_contact), notes = COALESCE(_notes, notes), updated_at = now()
  WHERE id = _senior_id;

  IF EXISTS (SELECT 1 FROM public.senior_care sc WHERE sc.senior_id = _senior_id) THEN
    UPDATE public.senior_care SET key_contact_name = COALESCE(_key_contact_name, key_contact_name), key_contact_phone = COALESCE(_key_contact_phone, key_contact_phone), meds = COALESCE(_meds, meds), appointments = COALESCE(_appointments, appointments), birthday = COALESCE(_birthday, birthday), updated_at = now() WHERE senior_id = _senior_id;
  ELSE
    INSERT INTO public.senior_care (senior_id, senior_name, created_by, key_contact_name, key_contact_phone, meds, appointments, birthday)
    VALUES (_senior_id, v_senior.name, auth.uid(), COALESCE(_key_contact_name, ''), COALESCE(_key_contact_phone, ''), COALESCE(_meds, ''), COALESCE(_appointments, ''), COALESCE(_birthday, ''));
  END IF;

  IF _schedule_active IS NOT NULL OR _schedule_call_hour IS NOT NULL OR _schedule_days IS NOT NULL THEN
    v_hour := GREATEST(8, LEAST(21, COALESCE(_schedule_call_hour, 11)));
    v_days := CASE WHEN _schedule_days IS NOT NULL AND array_length(_schedule_days, 1) > 0 THEN _schedule_days ELSE ARRAY[1,2,3,4,5,6,7] END;
    IF EXISTS (SELECT 1 FROM public.call_schedules cs WHERE cs.senior_id = _senior_id) THEN
      UPDATE public.call_schedules SET active = COALESCE(_schedule_active, active), call_hour = CASE WHEN _schedule_call_hour IS NOT NULL THEN v_hour ELSE call_hour END, days = COALESCE(_schedule_days, days) WHERE senior_id = _senior_id;
    ELSE
      INSERT INTO public.call_schedules (senior_id, senior_name, created_by, active, call_hour, days) VALUES (_senior_id, v_senior.name, auth.uid(), COALESCE(_schedule_active, true), v_hour, v_days);
    END IF;
  END IF;
  RETURN true;
END;
$function$;

CREATE OR REPLACE FUNCTION public.console_upsert_community_resource(_name text, _category text DEFAULT 'centro_mayores'::text, _neighborhood text DEFAULT 'Chamberí'::text, _schedule text DEFAULT ''::text, _contact text DEFAULT ''::text, _description text DEFAULT ''::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_demo boolean;
  v_org_id uuid;
  v_id uuid;
BEGIN
  IF NOT public.is_console_operator(auth.uid()) OR trim(COALESCE(_name, '')) = '' THEN RETURN NULL; END IF;
  v_demo := public.operator_is_demo_scope(auth.uid());
  v_org_id := public.operator_org_id(auth.uid());
  IF NOT v_demo AND v_org_id IS NULL THEN RETURN NULL; END IF;
  INSERT INTO public.community_resources (org_id, name, category, neighborhood, schedule, contact, description, is_demo)
  VALUES (CASE WHEN v_demo THEN NULL ELSE v_org_id END, trim(_name), COALESCE(NULLIF(trim(_category), ''), 'centro_mayores'), COALESCE(NULLIF(trim(_neighborhood), ''), 'Chamberí'), trim(COALESCE(_schedule, '')), trim(COALESCE(_contact, '')), trim(COALESCE(_description, '')), v_demo)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.console_upsert_volunteer(_id uuid DEFAULT NULL::uuid, _name text DEFAULT ''::text, _phone text DEFAULT ''::text, _neighborhood text DEFAULT 'Chamberí'::text, _available boolean DEFAULT true)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_demo boolean;
  v_org_id uuid;
  v_res_id uuid;
BEGIN
  IF NOT public.is_console_operator(auth.uid()) THEN RETURN NULL; END IF;
  v_demo := public.operator_is_demo_scope(auth.uid());
  v_org_id := public.operator_org_id(auth.uid());
  IF NOT v_demo AND v_org_id IS NULL THEN RETURN NULL; END IF;
  IF _id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.volunteers v
    WHERE v.id = _id
      AND ((v_demo AND v.is_demo = true) OR (NOT v_demo AND v.is_demo = false AND v.org_id = v_org_id))
  ) THEN
    UPDATE public.volunteers SET name = CASE WHEN trim(COALESCE(_name, '')) <> '' THEN trim(_name) ELSE name END, phone = COALESCE(_phone, phone), neighborhood = CASE WHEN trim(COALESCE(_neighborhood, '')) <> '' THEN trim(_neighborhood) ELSE neighborhood END, available = COALESCE(_available, available), updated_at = now() WHERE id = _id RETURNING id INTO v_res_id;
    RETURN v_res_id;
  END IF;
  IF trim(COALESCE(_name, '')) = '' THEN RETURN NULL; END IF;
  INSERT INTO public.volunteers (name, phone, neighborhood, available, is_demo, org_id) VALUES (trim(_name), COALESCE(_phone, ''), COALESCE(NULLIF(trim(_neighborhood), ''), 'Chamberí'), COALESCE(_available, true), v_demo, CASE WHEN v_demo THEN NULL ELSE v_org_id END) RETURNING id INTO v_res_id;
  RETURN v_res_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.console_volunteers_overview()
 RETURNS TABLE(id uuid, name text, phone text, neighborhood text, available boolean, source text, active_visits integer, completed_30d integer, last_visit_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_demo boolean;
  v_org_id uuid;
BEGIN
  IF NOT public.is_console_operator(auth.uid()) THEN RETURN; END IF;
  v_demo := public.operator_is_demo_scope(auth.uid());
  v_org_id := public.operator_org_id(auth.uid());
  IF NOT v_demo AND v_org_id IS NULL THEN RETURN; END IF;
  RETURN QUERY
  WITH profile_vols AS (
    SELECT p.id, p.full_name AS name, p.phone, p.neighborhood, true AS available, 'profile'::text AS source
    FROM public.profiles p
    WHERE p.persona = 'voluntario'
      AND (
        (v_demo AND EXISTS (SELECT 1 FROM public.demo_members dm WHERE dm.user_id = p.id AND dm.kind = 'voluntario'))
        OR (NOT v_demo AND NOT EXISTS (SELECT 1 FROM public.demo_members dm WHERE dm.user_id = p.id) AND EXISTS (
          SELECT 1 FROM public.alerts a JOIN public.seniors s ON s.id = a.senior_id
          WHERE a.volunteer_id = p.id AND s.is_demo = false AND s.org_id = v_org_id
        ))
      )
  ),
  dir_vols AS (
    SELECT v.id, v.name, v.phone, v.neighborhood, v.available, 'directory'::text AS source
    FROM public.volunteers v
    WHERE ((v_demo AND v.is_demo = true) OR (NOT v_demo AND v.is_demo = false AND v.org_id = v_org_id))
      AND NOT EXISTS (SELECT 1 FROM profile_vols pv WHERE lower(trim(pv.name)) = lower(trim(v.name)))
  ),
  combined AS (SELECT * FROM profile_vols UNION ALL SELECT * FROM dir_vols)
  SELECT c.id, c.name, c.phone, c.neighborhood, c.available, c.source,
    (SELECT count(*)::integer FROM public.alerts a JOIN public.seniors s ON s.id = a.senior_id WHERE ((v_demo AND s.is_demo = true) OR (NOT v_demo AND s.is_demo = false AND s.org_id = v_org_id)) AND a.status IN ('accepted', 'arrived') AND ((c.source = 'profile' AND a.volunteer_id = c.id) OR (a.volunteer_id IS NULL AND lower(trim(a.volunteer_name)) = lower(split_part(trim(c.name), ' ', 1))))) AS active_visits,
    (SELECT count(*)::integer FROM public.alerts a JOIN public.seniors s ON s.id = a.senior_id WHERE ((v_demo AND s.is_demo = true) OR (NOT v_demo AND s.is_demo = false AND s.org_id = v_org_id)) AND a.status = 'visited' AND COALESCE(a.visited_at, a.updated_at, a.created_at) >= now() - interval '30 days' AND ((c.source = 'profile' AND a.volunteer_id = c.id) OR (a.volunteer_id IS NULL AND lower(trim(a.volunteer_name)) = lower(split_part(trim(c.name), ' ', 1))))) AS completed_30d,
    (SELECT max(COALESCE(a.visited_at, a.updated_at)) FROM public.alerts a JOIN public.seniors s ON s.id = a.senior_id WHERE ((v_demo AND s.is_demo = true) OR (NOT v_demo AND s.is_demo = false AND s.org_id = v_org_id)) AND a.status = 'visited' AND ((c.source = 'profile' AND a.volunteer_id = c.id) OR (a.volunteer_id IS NULL AND lower(trim(a.volunteer_name)) = lower(split_part(trim(c.name), ' ', 1))))) AS last_visit_at
  FROM combined c ORDER BY c.available DESC, active_visits ASC, c.name ASC;
END;
$function$;

REVOKE ALL ON FUNCTION public.console_batch_upsert_seniors(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.console_batch_upsert_seniors(jsonb) TO authenticated;
REVOKE ALL ON FUNCTION public.console_census_snapshot() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.console_census_snapshot() TO authenticated;
REVOKE ALL ON FUNCTION public.console_cohort_summary() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.console_cohort_summary() TO authenticated;
REVOKE ALL ON FUNCTION public.console_dispatch_volunteer(uuid, uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.console_dispatch_volunteer(uuid, uuid, text, text) TO authenticated;
REVOKE ALL ON FUNCTION public.console_get_senior_dossier(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.console_get_senior_dossier(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.console_list_community_resources() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.console_list_community_resources() TO authenticated;
REVOKE ALL ON FUNCTION public.console_log_intervention(uuid, text, integer, text, text, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.console_log_intervention(uuid, text, integer, text, text, text, uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.console_my_organization() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.console_my_organization() TO authenticated;
REVOKE ALL ON FUNCTION public.console_qa_metrics() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.console_qa_metrics() TO authenticated;
REVOKE ALL ON FUNCTION public.console_reopen_alert(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.console_reopen_alert(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.console_submit_call_qa(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.console_submit_call_qa(uuid, text, text) TO authenticated;
REVOKE ALL ON FUNCTION public.console_toggle_schedule_pause(uuid, boolean, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.console_toggle_schedule_pause(uuid, boolean, integer) TO authenticated;
REVOKE ALL ON FUNCTION public.console_update_senior_profile(uuid, text, integer, text, text, text, text, text, text, text, text, boolean, integer, integer[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.console_update_senior_profile(uuid, text, integer, text, text, text, text, text, text, text, text, boolean, integer, integer[]) TO authenticated;
REVOKE ALL ON FUNCTION public.console_upsert_community_resource(text, text, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.console_upsert_community_resource(text, text, text, text, text, text) TO authenticated;
REVOKE ALL ON FUNCTION public.console_upsert_volunteer(uuid, text, text, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.console_upsert_volunteer(uuid, text, text, text, boolean) TO authenticated;
REVOKE ALL ON FUNCTION public.console_volunteers_overview() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.console_volunteers_overview() TO authenticated;
