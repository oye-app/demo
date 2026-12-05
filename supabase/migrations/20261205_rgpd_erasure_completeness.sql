-- OYE RGPD Art. 17 Trigger & Linked Table Completeness Hardening
-- Project: lkbplpptjkajtyvcdier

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
  IF NEW.report IS NOT NULL AND jsonb_typeof(NEW.report) = 'object' AND COALESCE((NEW.report->>'rgpd_erased')::boolean, false) THEN
    RETURN NEW;
  END IF;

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
      requested_phone = '',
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
      qa_reviewed_by = NULL,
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
