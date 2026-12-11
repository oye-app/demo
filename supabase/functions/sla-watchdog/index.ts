import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

async function sha256Equal(a: string, b: string): Promise<boolean> {
  if (!a || !b) return false;
  const enc = new TextEncoder();
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(a)),
    crypto.subtle.digest("SHA-256", enc.encode(b)),
  ]);
  const va = new Uint8Array(ha);
  const vb = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < va.length; i++) diff |= va[i] ^ vb[i];
  return diff === 0;
}

function sanitizeVar(val: unknown, maxLen = 400): string {
  return String(val ?? "")
    .replace(/\p{Cc}+/gu, " ")
    .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, "")
    .replace(/[<>]/g, "")
    .replace(/\{\{|\}\}/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

function getMadridHourAndDate(now = new Date()): { hour: number; dateKey: string } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Madrid",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value])
  );
  return {
    hour: Number(parts.hour ?? 12) % 24,
    dateKey: `${parts.year ?? "2026"}-${parts.month ?? "01"}-${parts.day ?? "01"}`,
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const cronSecret = Deno.env.get("CRON_SECRET");
    const givenCronSecret = req.headers.get("x-cron-secret") || "";
    const authHeader = req.headers.get("authorization") || "";
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");

    if (!supabaseUrl || !serviceKey || !anonKey) {
      return Response.json({ error: "Supabase runtime config missing" }, { status: 500, headers: corsHeaders });
    }

    const isCronAuthorized = Boolean(
      cronSecret && givenCronSecret && (await sha256Equal(cronSecret, givenCronSecret))
    );

    let authorized = isCronAuthorized;
    let userDemoScope: boolean | null = null;
    let userOrgId: string | null = null;

    if (!authorized && authHeader.startsWith("Bearer ")) {
      const token = authHeader.slice(7).trim();
      if (token.split(".").length === 3 && !(await sha256Equal(token, anonKey))) {
        const userSb = createClient(supabaseUrl, anonKey, {
          global: { headers: { apikey: anonKey, Authorization: `Bearer ${token}` } },
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const { data: uData } = await userSb.auth.getUser(token);
        if (uData?.user) {
          const { data: isOp } = await userSb.rpc("is_console_operator");
          if (isOp) {
            authorized = true;
            const [{ data: demoScope }, { data: orgId }] = await Promise.all([
              userSb.rpc("operator_is_demo_scope"),
              userSb.rpc("operator_org_id"),
            ]);
            userDemoScope = Boolean(demoScope);
            userOrgId = typeof orgId === "string" ? orgId : null;
          }
        }
      }
    }

    if (!authorized) {
      return Response.json(
        { error: "Requiere sesión de operador o x-cron-secret autorizado" },
        { status: 401, headers: corsHeaders }
      );
    }

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const dryRun = Boolean(body.dry_run);
    const healStuck = body.heal_stuck_calls !== false;
    // Demo operators must never dispatch real automated retries via Make/Twilio
    const dispatchRetries = Boolean(body.dispatch_retries) && userDemoScope !== true;

    const sb = createClient(supabaseUrl, serviceKey);
    const now = new Date();
    const { hour: madridHour, dateKey } = getMadridHourAndDate(now);
    const quietHours = madridHour >= 22 || madridHour < 8;

    if (!isCronAuthorized && userDemoScope === false && !userOrgId) {
      return Response.json(
        { error: "Operador sin organización asignada" },
        { status: 403, headers: corsHeaders }
      );
    }

    // Resolve permitted senior IDs for tenant & demo segregation
    let seniorsQuery = sb.from("seniors").select("id, is_demo, org_id").eq("active", true);
    if (isCronAuthorized) {
      seniorsQuery = seniorsQuery.eq("is_demo", false);
    } else if (userDemoScope === true) {
      seniorsQuery = seniorsQuery.eq("is_demo", true);
    } else {
      seniorsQuery = seniorsQuery.eq("is_demo", false).eq("org_id", userOrgId!);
    }

    const { data: scopedSeniors } = await seniorsQuery.limit(1000);
    const scopedIds = (scopedSeniors ?? []).map((s) => s.id);
    const scopedIdSet = new Set(scopedIds);

    // 1. Detect & recover calls stuck in 'llamando' / 'analizando' for > 15 minutes within scope
    const stuckCutoffIso = new Date(now.getTime() - 15 * 60_000).toISOString();
    const { data: stuckRaw } =
      scopedIds.length > 0
        ? await sb
            .from("call_logs")
            .select("id, conversation_id, person_id, nombre, status, created_at")
            .in("status", ["llamando", "analizando"])
            .lt("created_at", stuckCutoffIso)
            .in("person_id", scopedIds)
            .limit(25)
        : { data: [] };
    const stuckRows = stuckRaw ?? [];

    let healedCount = 0;
    if (!dryRun && healStuck && stuckRows.length > 0) {
      for (const row of stuckRows) {
        const { error: updErr } = await sb
          .from("call_logs")
          .update({
            status: "no_contesta",
            motivo: "Sin respuesta o cierre técnico tras 15 min (recuperación automática Watchdog SLA).",
          })
          .eq("id", row.id)
          .in("status", ["llamando", "analizando"]);
        if (!updErr) healedCount += 1;
      }
    }

    // 2. Inspect open alerts & SLA breaches (> 30 min / > 60 min) within tenant scope
    const { data: openAlertsRaw } =
      scopedIds.length > 0
        ? await sb
            .from("alerts")
            .select("id, senior_id, mood, created_at")
            .in("status", ["open", "accepted"])
            .in("senior_id", scopedIds)
            .limit(200)
        : { data: [] };
    const openAlerts = openAlertsRaw ?? [];

    let slaWarning30 = 0;
    let slaCritical60 = 0;
    for (const a of openAlerts) {
      const ageMin = (now.getTime() - +new Date(a.created_at)) / 60_000;
      if (ageMin >= 60) slaCritical60 += 1;
      else if (ageMin >= 30) slaWarning30 += 1;
    }

    // 3. Evaluate eligible no_contesta calls from 15..90 min ago for Telecross retry (max 2/day, never during quiet hours)
    const retryFromIso = new Date(now.getTime() - 90 * 60_000).toISOString();
    const retryToIso = new Date(now.getTime() - 15 * 60_000).toISOString();
    const { data: noAnswerCandidates } =
      scopedIds.length > 0
        ? await sb
            .from("call_logs")
            .select("id, person_id, nombre, telefono_usuario, created_at")
            .eq("status", "no_contesta")
            .in("person_id", scopedIds)
            .gte("created_at", retryFromIso)
            .lte("created_at", retryToIso)
            .order("created_at", { ascending: false })
            .limit(40)
        : { data: [] };

    const uniqueRetrySeniors = new Map<string, { person_id: string; nombre: string; phone: string; call_at: string }>();
    for (const r of noAnswerCandidates ?? []) {
      if (r.person_id && scopedIdSet.has(r.person_id) && !uniqueRetrySeniors.has(r.person_id)) {
        uniqueRetrySeniors.set(r.person_id, {
          person_id: r.person_id,
          nombre: r.nombre || "Persona",
          phone: r.telefono_usuario || "",
          call_at: r.created_at,
        });
      }
    }

    // Filter out any senior whose LATEST call today is newer or no longer 'no_contesta'
    if (uniqueRetrySeniors.size > 0) {
      const candidateIds = Array.from(uniqueRetrySeniors.keys());
      const since24hIso = new Date(now.getTime() - 24 * 3600_000).toISOString();
      const { data: recentForCandidates } = await sb
        .from("call_logs")
        .select("person_id, status, created_at")
        .in("person_id", candidateIds)
        .gte("created_at", since24hIso)
        .order("created_at", { ascending: false })
        .limit(200);

      const latestByPerson = new Map<string, { status: string; created_at: string }>();
      for (const row of recentForCandidates ?? []) {
        if (row.person_id && !latestByPerson.has(row.person_id)) {
          latestByPerson.set(row.person_id, { status: row.status, created_at: row.created_at });
        }
      }

      for (const [pid, item] of uniqueRetrySeniors.entries()) {
        const latest = latestByPerson.get(pid);
        if (latest && (latest.status !== "no_contesta" || latest.created_at > item.call_at)) {
          uniqueRetrySeniors.delete(pid);
        }
      }
    }

    let retriesDispatched = 0;
    const rawMakeUrl = Deno.env.get("MAKE_START_CALL_URL")?.trim() || "";
    const makeUrl = rawMakeUrl.startsWith("https://") ? rawMakeUrl : "";
    const preferElevenLabsDirect = Deno.env.get("ELEVENLABS_DIRECT_CALL") === "true";
    const elApiKey = (Deno.env.get("ELEVENLABS_API_KEY") || Deno.env.get("XI_API_KEY") || "").trim();
    const elAgentId = (Deno.env.get("ELEVENLABS_AGENT_ID") || "agent_4201m54gasp6fq2sh0ar3endww5m").trim();
    const elPhoneId = (Deno.env.get("ELEVENLABS_PHONE_NUMBER_ID") || "phnum_8601m5513kqqe0a94d58jtyn2bzd").trim();
    const E164_RE = /^\+[1-9]\d{6,14}$/;
    const normalizeE164 = (raw: string): string | null => {
      const cleaned = raw.trim().replace(/[^\d+]/g, "");
      if (!cleaned) return null;
      const norm = cleaned.startsWith("00")
        ? "+" + cleaned.slice(2).replace(/\+/g, "")
        : cleaned.startsWith("+")
          ? "+" + cleaned.slice(1).replace(/\+/g, "")
          : cleaned.length === 9
            ? "+34" + cleaned
            : "+" + cleaned;
      return E164_RE.test(norm) ? norm : null;
    };

    if (!dryRun && dispatchRetries && !quietHours && (makeUrl || elApiKey) && uniqueRetrySeniors.size > 0) {
      const candidateIds = Array.from(uniqueRetrySeniors.keys());
      const { data: eligibleSeniors } = await sb
        .from("seniors")
        .select("id, name, phone, active, is_demo, consent_at, consent_revoked_at")
        .in("id", candidateIds)
        .eq("active", true)
        .eq("is_demo", false)
        .not("consent_at", "is", null)
        .is("consent_revoked_at", null);
      const eligibleMap = new Map((eligibleSeniors ?? []).map((s) => [s.id, s]));

      const recordRetryLog = async (
        conversationId: string | null,
        callSid: string | null,
        personId: string,
        safeName: string,
        targetPhone: string
      ) => {
        const resolvedConvId = conversationId || `retry-${personId}-${Date.now()}`;
        await sb.from("call_logs").upsert(
          {
            conversation_id: resolvedConvId,
            call_sid: callSid,
            person_id: personId,
            nombre: safeName.split(/\s+/)[0] || "Persona",
            telefono_usuario: targetPhone,
            status: "llamando",
            llamada_inicio: new Date().toISOString(),
            is_simulated: false,
          },
          { onConflict: "conversation_id" }
        );
      };

      for (const item of uniqueRetrySeniors.values()) {
        const seniorRow = eligibleMap.get(item.person_id);
        if (!seniorRow || !seniorRow.consent_at) continue;
        const targetPhone = normalizeE164(seniorRow.phone || item.phone || "");
        if (!targetPhone) continue;

        const since26hIso = new Date(now.getTime() - 26 * 3600_000).toISOString();
        const { data: recentCalls } = await sb
          .from("call_logs")
          .select("created_at")
          .eq("person_id", item.person_id)
          .gte("created_at", since26hIso);
        const todayMadridAttempts = (recentCalls ?? []).filter(
          (rc) => getMadridHourAndDate(new Date(rc.created_at)).dateKey === dateKey
        ).length;
        if (todayMadridAttempts >= 3) continue;

        const safeName = sanitizeVar(seniorRow.name || item.nombre || "", 100) || "usted";
        let dispatched = false;

        const tryElevenLabsRetry = async () => {
          if (!elApiKey) return false;
          const elRes = await fetch("https://api.elevenlabs.io/v1/convai/twilio/outbound-call", {
            method: "POST",
            signal: AbortSignal.timeout(10000),
            headers: { "Content-Type": "application/json", "xi-api-key": elApiKey },
            body: JSON.stringify({
              agent_id: elAgentId,
              agent_phone_number_id: elPhoneId,
              to_number: targetPhone,
              call_recording_enabled: false,
              conversation_initiation_client_data: {
                dynamic_variables: {
                  person_id: sanitizeVar(item.person_id, 64),
                  name: safeName,
                  full_name: safeName,
                  last_call_memory: "Segundo intento automático de llamada tras no contestar hace unos minutos.",
                  last_alert_level: "AMARILLO",
                  clinical_focus_mode: "seguimiento_sintoma",
                  call_mode_hint: "seguimiento_cercano_3min",
                },
              },
            }),
          }).catch(() => null);

          if (!elRes?.ok) return false;
          const elJson = (await elRes.json().catch(() => ({}))) as {
            success?: boolean;
            conversation_id?: string;
            callSid?: string;
          };
          if (elJson.success === false) return false;
          await recordRetryLog(elJson.conversation_id ?? null, elJson.callSid ?? null, item.person_id, safeName, targetPhone);
          return true;
        };

        const tryMakeRetry = async () => {
          if (!makeUrl) return false;
          const res = await fetch(makeUrl, {
            method: "POST",
            signal: AbortSignal.timeout(8000),
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              person_id: item.person_id,
              name: safeName,
              phone: targetPhone,
              retry_reason: "telecross_auto_retry_15m",
            }),
          }).catch(() => null);
          if (!res?.ok) return false;
          const makeJson = (await res.json().catch(() => ({}))) as { conversation_id?: string; call_sid?: string };
          await recordRetryLog(makeJson.conversation_id ?? null, makeJson.call_sid ?? null, item.person_id, safeName, targetPhone);
          return true;
        };

        if (preferElevenLabsDirect) {
          dispatched = (await tryElevenLabsRetry()) || (await tryMakeRetry());
        } else {
          dispatched = (await tryMakeRetry()) || (await tryElevenLabsRetry());
        }

        if (dispatched) retriesDispatched += 1;
      }
    }

    return Response.json(
      {
        ok: true,
        mode: dryRun ? "dry_run" : "executed",
        madrid_hour: madridHour,
        quiet_hours_blocked: quietHours,
        stuck_calls_found: stuckRows.length,
        stuck_calls_healed: healedCount,
        open_alerts_total: openAlerts.length,
        sla_warning_30m: slaWarning30,
        sla_critical_60m: slaCritical60,
        no_answer_retry_candidates: uniqueRetrySeniors.size,
        retries_dispatched: retriesDispatched,
      },
      { status: 200, headers: corsHeaders }
    );
  } catch (err) {
    console.error("[sla-watchdog] Execution error:", err);
    return Response.json(
      { error: "Watchdog execution error" },
      { status: 500, headers: corsHeaders }
    );
  }
});
