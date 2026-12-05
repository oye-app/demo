-- OYE B2B Outbound Webhook Audit Trail (Multi-Tenant & Demo Isolated)
-- Project: lkbplpptjkajtyvcdier

CREATE TABLE IF NOT EXISTS public.webhook_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  is_demo boolean NOT NULL DEFAULT false,
  event_type text NOT NULL DEFAULT 'oye.test.ping',
  target_url text NOT NULL,
  status_code integer,
  latency_ms integer,
  ok boolean NOT NULL DEFAULT false,
  error_message text NOT NULL DEFAULT '',
  signature_prefix text NOT NULL DEFAULT '',
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_webhook_deliveries_org_created
  ON public.webhook_deliveries (org_id, is_demo, created_at DESC);

ALTER TABLE public.webhook_deliveries ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.webhook_deliveries FROM PUBLIC, anon;
GRANT SELECT ON public.webhook_deliveries TO authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'webhook_deliveries' AND policyname = 'Console operators read webhook deliveries'
  ) THEN
    CREATE POLICY "Console operators read webhook deliveries"
      ON public.webhook_deliveries
      FOR SELECT
      TO authenticated
      USING (
        public.is_console_operator((SELECT auth.uid()))
        AND is_demo = public.operator_is_demo_scope((SELECT auth.uid()))
        AND (
          is_demo = true
          OR (is_demo = false AND org_id IS NOT NULL AND org_id = public.operator_org_id((SELECT auth.uid())))
        )
      );
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.console_record_webhook_delivery(
  _event_type text,
  _target_url text,
  _status_code integer DEFAULT NULL,
  _latency_ms integer DEFAULT NULL,
  _ok boolean DEFAULT false,
  _error_message text DEFAULT '',
  _signature_prefix text DEFAULT ''
)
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
  IF NOT public.is_console_operator(auth.uid()) THEN
    RETURN NULL;
  END IF;
  v_demo := public.operator_is_demo_scope(auth.uid());
  v_org_id := public.operator_org_id(auth.uid());
  IF NOT v_demo AND v_org_id IS NULL THEN
    RETURN NULL;
  END IF;

  INSERT INTO public.webhook_deliveries (
    org_id, is_demo, event_type, target_url, status_code, latency_ms, ok, error_message, signature_prefix, created_by
  ) VALUES (
    CASE WHEN v_demo THEN NULL ELSE v_org_id END,
    v_demo,
    left(COALESCE(NULLIF(trim(_event_type), ''), 'oye.test.ping'), 64),
    left(COALESCE(trim(_target_url), ''), 400),
    _status_code,
    _latency_ms,
    COALESCE(_ok, false),
    left(COALESCE(_error_message, ''), 300),
    left(COALESCE(_signature_prefix, ''), 24),
    auth.uid()
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.console_list_webhook_deliveries(_limit integer DEFAULT 20)
RETURNS TABLE(
  id uuid,
  event_type text,
  target_url text,
  status_code integer,
  latency_ms integer,
  ok boolean,
  error_message text,
  signature_prefix text,
  created_at timestamptz
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_demo boolean;
  v_org_id uuid;
BEGIN
  IF NOT public.is_console_operator(auth.uid()) THEN
    RETURN;
  END IF;
  v_demo := public.operator_is_demo_scope(auth.uid());
  v_org_id := public.operator_org_id(auth.uid());
  IF NOT v_demo AND v_org_id IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT wd.id, wd.event_type, wd.target_url, wd.status_code, wd.latency_ms, wd.ok, wd.error_message, wd.signature_prefix, wd.created_at
  FROM public.webhook_deliveries wd
  WHERE wd.is_demo = v_demo
    AND (v_demo = true OR (wd.org_id IS NOT NULL AND wd.org_id = v_org_id))
  ORDER BY wd.created_at DESC
  LIMIT LEAST(50, GREATEST(1, COALESCE(_limit, 20)));
END;
$function$;

REVOKE ALL ON FUNCTION public.console_record_webhook_delivery(text, text, integer, integer, boolean, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.console_record_webhook_delivery(text, text, integer, integer, boolean, text, text) TO authenticated;
REVOKE ALL ON FUNCTION public.console_list_webhook_deliveries(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.console_list_webhook_deliveries(integer) TO authenticated;
