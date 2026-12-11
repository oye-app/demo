import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { isPublicDemoEnabled } from "@/lib/demo-mode";
import { getMadridClock } from "@/lib/outbound-call.server";
import { isValidE164Phone } from "@/lib/phone";
import type { Database } from "@/integrations/supabase/types";

export async function handlePilotReadinessGet(request: Request): Promise<Response> {
  const authHeader = request.headers.get("authorization") || "";
  if (!authHeader.startsWith("Bearer ")) {
    return Response.json({ error: "Autenticación Bearer requerida" }, { status: 401 });
  }
  const token = authHeader.slice(7).trim();
  if (token.split(".").length !== 3) {
    return Response.json({ error: "Token inválido" }, { status: 401 });
  }

  const supabaseUrl =
    process.env["SUPABASE_URL"] ||
    process.env["VITE_SUPABASE_URL"] ||
    "https://lkbplpptjkajtyvcdier.supabase.co";
  const publishableKey =
    process.env["SUPABASE_PUBLISHABLE_KEY"] ||
    process.env["VITE_SUPABASE_PUBLISHABLE_KEY"] ||
    "sb_publishable_EOAC2YZxklma9wEymgtgog_1s4PGOGv";

  const sb = createClient<Database>(supabaseUrl, publishableKey, {
    global: {
      headers: {
        apikey: publishableKey,
        Authorization: `Bearer ${token}`,
      },
    },
    auth: {
      storage: undefined,
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  const { data: userData, error: userErr } = await sb.auth.getUser(token);
  if (userErr || !userData?.user) {
    return Response.json({ error: "Sesión no válida" }, { status: 401 });
  }

  const uid = userData.user.id;
  const [adminRes, operatorRes, demoScopeRes, orgIdRes] = await Promise.all([
    sb.rpc("has_role", { _user_id: uid, _role: "admin" }),
    sb.rpc("is_console_operator", { _uid: uid }),
    sb.rpc("operator_is_demo_scope", { _uid: uid }),
    sb.rpc("operator_org_id", { _uid: uid }),
  ]);

  if (adminRes.error || operatorRes.error || demoScopeRes.error || orgIdRes.error) {
    return Response.json(
      { error: "No se pudieron verificar los permisos de acceso" },
      { status: 500 },
    );
  }

  const isAdmin = Boolean(adminRes.data);
  const isOperator = Boolean(operatorRes.data);
  const isDemoOperator = Boolean(demoScopeRes.data);
  const operatorOrgId = typeof orgIdRes.data === "string" && orgIdRes.data ? orgIdRes.data : null;

  // Fail closed: reject public demo operators and any non-admin coordinator without an assigned org
  if (!isAdmin && (!isOperator || isDemoOperator || !operatorOrgId)) {
    return Response.json(
      { error: "Requiere rol de administración o coordinación de organización real" },
      { status: 403 },
    );
  }

  const { isElevenLabsConfigured, DEFAULT_OYE_AGENT_ID, DEFAULT_OYE_PHONE_NUMBER_ID } =
    await import("@/lib/elevenlabs.server");

  const elConfigured = isElevenLabsConfigured();
  const makeConfigured = (process.env["MAKE_START_CALL_URL"]?.trim() || "").startsWith("https://");
  const directPreferred = process.env["ELEVENLABS_DIRECT_CALL"] === "true";
  const phoneId = process.env["ELEVENLABS_PHONE_NUMBER_ID"]?.trim() || DEFAULT_OYE_PHONE_NUMBER_ID;
  const agentId = process.env["ELEVENLABS_AGENT_ID"]?.trim() || DEFAULT_OYE_AGENT_ID;

  let callerIdPrefix: string | null = null;
  if (isAdmin && elConfigured) {
    try {
      const { getElevenLabsClient } = await import("@/lib/elevenlabs.server");
      const el = getElevenLabsClient();
      const phones = await el.conversationalAi.phoneNumbers.list(undefined, {
        timeoutInSeconds: 5,
      });
      const matched = phones.find((p) => p.phoneNumberId === phoneId) ?? phones[0];
      if (matched?.phoneNumber) {
        callerIdPrefix = matched.phoneNumber.slice(0, 3);
      }
    } catch {
      callerIdPrefix = null;
    }
  }

  const hasServiceRole = Boolean(process.env["SUPABASE_SERVICE_ROLE_KEY"]?.trim());
  const queryClient = hasServiceRole
    ? (await import("@/integrations/supabase/client.server")).supabaseAdmin
    : sb;

  let seniorsQuery = queryClient
    .from("seniors")
    .select("id, phone, consent_at, consent_revoked_at, org_id")
    .eq("is_demo", false)
    .eq("active", true);
  if (!isAdmin) {
    seniorsQuery = seniorsQuery.eq("org_id", operatorOrgId!);
  }

  let orgsQuery = queryClient.from("organizations").select("id", { count: "exact", head: true });
  if (!isAdmin) {
    orgsQuery = orgsQuery.eq("id", operatorOrgId!);
  }

  let coordsQuery = queryClient
    .from("coordinators")
    .select("user_id", { count: "exact", head: true });
  if (!isAdmin) {
    coordsQuery = coordsQuery.eq("org_id", operatorOrgId!);
  }

  const [orgsRes, coordsRes, seniorsRes] = await Promise.all([
    orgsQuery,
    coordsQuery,
    seniorsQuery.limit(5000),
  ]);

  if (orgsRes.error || coordsRes.error || seniorsRes.error) {
    return Response.json(
      { error: "No se pudieron consultar los indicadores de cohorte" },
      { status: 500 },
    );
  }

  const realSeniors = seniorsRes.data ?? [];
  const realIds = realSeniors.map((s) => s.id);
  let activeRealSchedules = 0;
  if (realIds.length > 0) {
    for (let i = 0; i < realIds.length; i += 200) {
      const chunk = realIds.slice(i, i + 200);
      const { count, error: schedErr } = await queryClient
        .from("call_schedules")
        .select("id", { count: "exact", head: true })
        .eq("active", true)
        .in("senior_id", chunk);
      if (schedErr) {
        return Response.json(
          { error: "No se pudieron consultar las programaciones activas" },
          { status: 500 },
        );
      }
      activeRealSchedules += count ?? 0;
    }
  }

  const e164Ready = realSeniors.filter((s) => isValidE164Phone(s.phone)).length;
  const rgpdConsented = realSeniors.filter(
    (s) => Boolean(s.consent_at) && !s.consent_revoked_at,
  ).length;
  const madrid = getMadridClock();

  return Response.json(
    {
      ok: true,
      timestamp: new Date().toISOString(),
      telephony: {
        elevenlabs_configured: elConfigured,
        make_configured: makeConfigured,
        direct_preferred: directPreferred,
        agent_id: isAdmin ? agentId : null,
        phone_number_id: isAdmin ? phoneId : null,
        caller_id_prefix: callerIdPrefix,
        non_spanish_caller_warning: callerIdPrefix ? !callerIdPrefix.startsWith("+34") : false,
      },
      runtime: {
        service_role_configured: isAdmin ? hasServiceRole : null,
        cron_secret_configured: isAdmin
          ? Boolean(process.env["LOVABLE_CRON_SECRET"]?.trim())
          : null,
        public_demo_enabled: isAdmin ? isPublicDemoEnabled() : null,
        madrid_hour: madrid.hour,
        quiet_hours_active: madrid.isQuietHours,
      },
      cohort: {
        organizations_count: orgsRes.count ?? 0,
        coordinators_count: coordsRes.count ?? 0,
        real_active_seniors: realSeniors.length,
        e164_ready_seniors: e164Ready,
        rgpd_consented_seniors: rgpdConsented,
        active_real_schedules: activeRealSchedules,
      },
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}

export const Route = createFileRoute("/api/pilot-readiness")({
  server: {
    handlers: {
      GET: ({ request }) => handlePilotReadinessGet(request),
    },
  },
});
