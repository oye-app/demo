-- OYE · Remediación verificada contra advisors de Supabase (proyecto lkbplpptjkajtyvcdier)
-- Ejecutar en Supabase SQL Editor (https://supabase.com/dashboard/project/lkbplpptjkajtyvcdier/sql/new)
-- 1. Mueve pg_net fuera de public hacia extensions (resuelve 0014_extension_in_public)
-- 2. Consolida 7 políticas RLS permisivas múltiples manteniendo exactamente los mismos permisos (resuelve 0006_multiple_permissive_policies)
-- Nota: public.referral_count(_code text) se conserva ejecutable por anon intencionalmente porque /recomendar la consulta sin sesión y solo devuelve un entero agregado sin PII.

BEGIN;

-- 1. Move pg_net out of public schema into extensions
DROP EXTENSION IF EXISTS pg_net;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

-- 2a. public.call_logs
DROP POLICY IF EXISTS "Make call_logs write" ON public.call_logs;
DROP POLICY IF EXISTS "Authenticated call_logs update" ON public.call_logs;
DROP POLICY IF EXISTS "Authenticated call_logs delete" ON public.call_logs;

CREATE POLICY "Authenticated call_logs update"
ON public.call_logs
FOR UPDATE
TO authenticated
USING (
  CASE
    WHEN (person_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'::text)
      THEN public.can_care((person_id)::uuid, (SELECT auth.uid() AS uid))
    ELSE false
  END
)
WITH CHECK (
  CASE
    WHEN (person_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'::text)
      THEN public.can_care((person_id)::uuid, (SELECT auth.uid() AS uid))
    ELSE false
  END
);

CREATE POLICY "Authenticated call_logs delete"
ON public.call_logs
FOR DELETE
TO authenticated
USING (
  CASE
    WHEN (person_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'::text)
      THEN public.can_care((person_id)::uuid, (SELECT auth.uid() AS uid))
    ELSE false
  END
);

-- 2b. public.coordinators ("Coordinator read own" already covers user + admin SELECT)
DROP POLICY IF EXISTS "Admin coordinator manage" ON public.coordinators;
DROP POLICY IF EXISTS "Admin coordinator insert" ON public.coordinators;
DROP POLICY IF EXISTS "Admin coordinator update" ON public.coordinators;
DROP POLICY IF EXISTS "Admin coordinator delete" ON public.coordinators;

CREATE POLICY "Admin coordinator insert"
ON public.coordinators
FOR INSERT
TO authenticated
WITH CHECK (public.has_role((SELECT auth.uid() AS uid), 'admin'::public.app_role));

CREATE POLICY "Admin coordinator update"
ON public.coordinators
FOR UPDATE
TO authenticated
USING (public.has_role((SELECT auth.uid() AS uid), 'admin'::public.app_role))
WITH CHECK (public.has_role((SELECT auth.uid() AS uid), 'admin'::public.app_role));

CREATE POLICY "Admin coordinator delete"
ON public.coordinators
FOR DELETE
TO authenticated
USING (public.has_role((SELECT auth.uid() AS uid), 'admin'::public.app_role));

-- 2c. public.person_links
DROP POLICY IF EXISTS "Admin links manage" ON public.person_links;
DROP POLICY IF EXISTS "Pending requests create" ON public.person_links;
DROP POLICY IF EXISTS "Authenticated links insert" ON public.person_links;
DROP POLICY IF EXISTS "Admin links update" ON public.person_links;
DROP POLICY IF EXISTS "Admin links delete" ON public.person_links;

CREATE POLICY "Authenticated links insert"
ON public.person_links
FOR INSERT
TO authenticated
WITH CHECK (
  ((user_id = (SELECT auth.uid() AS uid)) AND (status = 'pending'::text) AND (senior_id IS NULL))
  OR public.has_role((SELECT auth.uid() AS uid), 'admin'::public.app_role)
);

CREATE POLICY "Admin links update"
ON public.person_links
FOR UPDATE
TO authenticated
USING (public.has_role((SELECT auth.uid() AS uid), 'admin'::public.app_role))
WITH CHECK (public.has_role((SELECT auth.uid() AS uid), 'admin'::public.app_role));

CREATE POLICY "Admin links delete"
ON public.person_links
FOR DELETE
TO authenticated
USING (public.has_role((SELECT auth.uid() AS uid), 'admin'::public.app_role));

-- 2d. public.profiles
DROP POLICY IF EXISTS "Admins read profiles" ON public.profiles;
DROP POLICY IF EXISTS "Own profile read" ON public.profiles;
DROP POLICY IF EXISTS "Own or admin profile read" ON public.profiles;

CREATE POLICY "Own or admin profile read"
ON public.profiles
FOR SELECT
TO authenticated
USING (
  (id = (SELECT auth.uid() AS uid))
  OR public.has_role((SELECT auth.uid() AS uid), 'admin'::public.app_role)
);

-- 2e. public.seniors
DROP POLICY IF EXISTS "Admins manage seniors" ON public.seniors;
DROP POLICY IF EXISTS "Authorized senior identity" ON public.seniors;
DROP POLICY IF EXISTS "Authorized senior read" ON public.seniors;
DROP POLICY IF EXISTS "Admins insert seniors" ON public.seniors;
DROP POLICY IF EXISTS "Admins update seniors" ON public.seniors;
DROP POLICY IF EXISTS "Admins delete seniors" ON public.seniors;

CREATE POLICY "Authorized senior read"
ON public.seniors
FOR SELECT
TO authenticated
USING (
  public.can_care(id, (SELECT auth.uid() AS uid))
  OR public.has_role((SELECT auth.uid() AS uid), 'admin'::public.app_role)
);

CREATE POLICY "Admins insert seniors"
ON public.seniors
FOR INSERT
TO authenticated
WITH CHECK (public.has_role((SELECT auth.uid() AS uid), 'admin'::public.app_role));

CREATE POLICY "Admins update seniors"
ON public.seniors
FOR UPDATE
TO authenticated
USING (public.has_role((SELECT auth.uid() AS uid), 'admin'::public.app_role))
WITH CHECK (public.has_role((SELECT auth.uid() AS uid), 'admin'::public.app_role));

CREATE POLICY "Admins delete seniors"
ON public.seniors
FOR DELETE
TO authenticated
USING (public.has_role((SELECT auth.uid() AS uid), 'admin'::public.app_role));

COMMIT;
