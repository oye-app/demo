-- Pilot Onboarding RLS Hardening (Sprint 11)
-- Allows verified admins (user_roles.role = 'admin') to create, update, and remove
-- multi-tenant pilot organizations in public.organizations without touching SELECT policy
-- ("Console operators read organizations") so zero multiple-permissive-policy warnings occur.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'organizations' AND policyname = 'Admins insert organizations') THEN
    CREATE POLICY "Admins insert organizations"
    ON public.organizations
    FOR INSERT
    TO authenticated
    WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'organizations' AND policyname = 'Admins update organizations') THEN
    CREATE POLICY "Admins update organizations"
    ON public.organizations
    FOR UPDATE
    TO authenticated
    USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
    WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'organizations' AND policyname = 'Admins delete organizations') THEN
    CREATE POLICY "Admins delete organizations"
    ON public.organizations
    FOR DELETE
    TO authenticated
    USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
  END IF;
END $$;
