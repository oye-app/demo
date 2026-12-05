import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-webhook-secret, elevenlabs-signature, x-elevenlabs-signature",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ALLOWED_CATEGORIES = new Set([
  "emergencia_voz",
  "caida",
  "dolor_pecho",
  "ahogo",
  "hemorragia",
  "desorientacion",
  "crisis_emocional",
  "urgencia_medica",
]);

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

async function verifyElevenLabsSignature(req: Request, rawBody: string, secret: string): Promise<boolean> {
  const sigHeader = req.headers.get("elevenlabs-signature") || req.headers.get("x-elevenlabs-signature") || "";
  if (!sigHeader || !secret) return false;
  const parts = Object.fromEntries(
    sigHeader.split(",").map((kv) => {
      const idx = kv.indexOf("=");
      return idx > 0 ? [kv.slice(0, idx).trim(), kv.slice(idx + 1).trim()] : [kv.trim(), ""];
    })
  );
  const ts = Number(parts.t);
  const v0 = parts.v0 || "";
  if (!Number.isFinite(ts) || !v0) return false;
  const ageSec = Math.abs(Math.floor(Date.now() / 1000) - ts);
  if (ageSec > 600) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sigBuf = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${ts}.${rawBody}`));
  const expected = Array.from(new Uint8Array(sigBuf), (b) => b.toString(16).padStart(2, "0")).join("");
  return sha256Equal(v0.toLowerCase(), expected.toLowerCase());
}

async function signWebhookPayload(payload: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return "sha256=" + Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

function redactPlatformEmergencyUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    return `${parsed.origin}/[platform-emergency-hook]`.slice(0, 400);
  } catch {
    return "[platform-emergency-hook]";
  }
}

async function deliverAndAuditEmergencyWebhook(params: {
  sb: ReturnType<typeof createClient>;
  emergencyHook: string;
  hookBody: string;
  hookHeaders: Record<string, string>;
  orgId: string | null;
  signaturePrefix: string;
}): Promise<void> {
  const hookStart = Date.now();
  const targetUrl = redactPlatformEmergencyUrl(params.emergencyHook);
  let ok = false;
  let statusCode: number | null = null;
  let errorMessage = "";

  try {
    const res = await fetch(params.emergencyHook, {
      method: "POST",
      signal: AbortSignal.timeout(5000),
      headers: params.hookHeaders,
      body: params.hookBody,
    });
    statusCode = res.status;
    ok = res.ok;
    if (!res.ok) {
      errorMessage = `HTTP ${res.status} ${res.statusText || ""}`.trim().slice(0, 300);
    }
  } catch (hookErr) {
    console.error("[mid-call-alert] Emergency webhook delivery failed:", hookErr);
    errorMessage = (hookErr instanceof Error ? hookErr.message : "Emergency webhook delivery failed").slice(0, 300);
  }

  const latencyMs = Math.max(0, Date.now() - hookStart);
  try {
    const { error: auditErr } = await params.sb.from("webhook_deliveries").insert({
      org_id: params.orgId,
      is_demo: false,
      event_type: "oye.mid_call_emergency",
      target_url: targetUrl,
      status_code: statusCode,
      latency_ms: latencyMs,
      ok,
      error_message: errorMessage,
      signature_prefix: params.signaturePrefix.slice(0, 18),
    });
    if (auditErr) {
      console.error("[mid-call-alert] webhook_deliveries insert failed:", auditErr);
    }
  } catch (auditEx) {
    console.error("[mid-call-alert] webhook_deliveries insert exception:", auditEx);
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const t0 = Date.now();
  try {
    const rawText = await req.text().catch(() => "");
    let body: Record<string, unknown> = {};
    if (rawText) {
      try {
        body = JSON.parse(rawText) as Record<string, unknown>;
      } catch {
        return new Response(JSON.stringify({ error: "Invalid JSON body" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    if (!supabaseUrl || !serviceKey || !anonKey) {
      return new Response(JSON.stringify({ error: "Runtime configuration error" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const sb = createClient(supabaseUrl, serviceKey);

    const webhookSecrets = [
      Deno.env.get("ELEVENLABS_WEBHOOK_SECRET") || "",
      Deno.env.get("CALL_LOGS_WEBHOOK_SECRET") || "",
    ].filter(Boolean);
    const givenSecret = req.headers.get("x-webhook-secret") || "";
    let isTrustedWebhook = false;
    for (const s of webhookSecrets) {
      if (givenSecret && (await sha256Equal(givenSecret, s))) isTrustedWebhook = true;
      if (!isTrustedWebhook && (await verifyElevenLabsSignature(req, rawText, s))) isTrustedWebhook = true;
    }

    const authHeader = req.headers.get("authorization") || "";
    const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (!isTrustedWebhook && bearer && (await sha256Equal(bearer, serviceKey))) {
      isTrustedWebhook = true;
    }

    let userOperatorId: string | null = null;
    let demoOnly = false;
    let operatorOrgId: string | null = null;

    if (!isTrustedWebhook) {
      if (!bearer || bearer.split(".").length !== 3 || (await sha256Equal(bearer, anonKey))) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const userSb = createClient(supabaseUrl, anonKey, {
        global: { headers: { apikey: anonKey, Authorization: `Bearer ${bearer}` } },
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data: userData, error: userErr } = await userSb.auth.getUser(bearer);
      if (userErr || !userData?.user) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const { data: isOp } = await userSb.rpc("is_console_operator");
      if (!isOp) {
        return new Response(JSON.stringify({ error: "Forbidden" }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      userOperatorId = userData.user.id;
      const [{ data: demoScope }, { data: orgId }] = await Promise.all([
        userSb.rpc("operator_is_demo_scope"),
        userSb.rpc("operator_org_id"),
      ]);
      demoOnly = Boolean(demoScope);
      operatorOrgId = typeof orgId === "string" ? orgId : null;
    }

    const rawPersonId = typeof body.person_id === "string" ? body.person_id.trim() : "";
    const rawPhone = typeof body.phone === "string" ? body.phone.trim() : "";
    const conversationId = typeof body.conversation_id === "string" ? body.conversation_id.trim().slice(0, 120) : "";
    const rawCat = typeof body.category === "string" ? body.category.trim().toLowerCase() : "emergencia_voz";
    const category = ALLOWED_CATEGORIES.has(rawCat) ? rawCat : "emergencia_voz";
    const quoteVerbatim = typeof body.quote_verbatim === "string" ? body.quote_verbatim.trim().slice(0, 280) : "";
    const summary =
      typeof body.summary === "string" && body.summary.trim()
        ? body.summary.trim().slice(0, 420)
        : `Alerta crítica activada en vivo durante la llamada (${category}).`;

    // Authenticated demo operators are forced into safe dry_run mode and cannot mutate production or fire external SMS webhooks
    const dryRun = Boolean(body.dry_run) || rawPersonId.startsWith("test-only") || demoOnly;

    let senior: {
      id: string;
      name: string;
      neighborhood: string;
      is_demo: boolean;
      org_id: string | null;
    } | null = null;

    let keyContactName = "";
    let keyContactPhone = "";

    if (!rawPersonId.startsWith("test-only")) {
      if (rawPersonId) {
        if (!UUID_RE.test(rawPersonId)) {
          return new Response(JSON.stringify({ error: "person_id UUID inválido" }), {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        const { data } = await sb
          .from("seniors")
          .select("id, name, neighborhood, is_demo, org_id")
          .eq("id", rawPersonId)
          .eq("active", true)
          .is("consent_revoked_at", null)
          .maybeSingle();
        if (data) senior = data;
      } else if (rawPhone) {
        const suffix9 = rawPhone.replace(/\D/g, "").slice(-9);
        if (suffix9.length >= 7) {
          let q = sb
            .from("seniors")
            .select("id, name, neighborhood, is_demo, org_id")
            .eq("active", true)
            .is("consent_revoked_at", null)
            .ilike("phone", `%${suffix9}%`);
          if (userOperatorId) {
            q = q.eq("is_demo", demoOnly);
          } else {
            q = q.order("is_demo", { ascending: true });
          }
          const { data } = await q.limit(1);
          if (data?.[0]) senior = data[0];
        }
      }

      if (senior && userOperatorId) {
        if (senior.is_demo !== demoOnly) senior = null;
        else if (!demoOnly && (!operatorOrgId || !senior.org_id || senior.org_id !== operatorOrgId)) senior = null;
      }

      if (senior) {
        const { data: careRow } = await sb
          .from("senior_care")
          .select("key_contact_name, key_contact_phone")
          .eq("senior_id", senior.id)
          .order("updated_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        keyContactName = careRow?.key_contact_name?.trim() || "";
        keyContactPhone = careRow?.key_contact_phone?.trim() || "";
      }
    }

    const firstName = (senior?.name || "la persona").split(/\s+/)[0] || "la persona";
    let alertId: string | null = null;
    let interventionId: string | null = null;

    if (senior && !dryRun) {
      // public.alerts enforces CHECK (mood IN ('bien','bajo','no_contesta')) AND CHECK (need IN ('ninguna','compania','llamada','visita'))
      const { data: alertRow, error: alertErr } = await sb
        .from("alerts")
        .insert({
          senior_id: senior.id,
          senior_name: senior.name,
          mood: "bajo",
          need: "visita",
          summary,
          signals: [`Urgencia intra-llamada: ${category}`, ...(quoteVerbatim ? [quoteVerbatim] : [])],
          transcript: quoteVerbatim ? [{ who: "persona", text: quoteVerbatim }] : [],
          status: "open",
          family_notified: false,
          neighborhood: senior.neighborhood || "Chamberí",
          trend: "descenso",
          memory_note: `Alerta activada en vivo por agente durante llamada (${category}).`,
          is_simulated: false,
        })
        .select("id")
        .maybeSingle();

      if (alertErr) {
        console.error("[mid-call-alert] alerts insert failed:", alertErr);
      }
      alertId = alertRow?.id ?? null;

      const { data: intRow, error: intErr } = await sb
        .from("care_interventions")
        .insert({
          senior_id: senior.id,
          alert_id: alertId,
          author_name: "OYE IA Tiempo Real",
          category: "emergencia_intra_llamada",
          ring: 1,
          title: `Urgencia en llamada (${category})`,
          details: quoteVerbatim ? `${summary} · Cita: «${quoteVerbatim}»` : summary,
          outcome: "activada_en_llamada",
          is_demo: Boolean(senior.is_demo),
        })
        .select("id")
        .maybeSingle();

      if (intErr) {
        console.error("[mid-call-alert] care_interventions insert failed:", intErr);
      }
      interventionId = intRow?.id ?? null;

      if (conversationId) {
        const { data: existingConv } = await sb
          .from("call_logs")
          .select("person_id")
          .eq("conversation_id", conversationId)
          .maybeSingle();
        if (existingConv?.person_id && existingConv.person_id !== senior.id) {
          console.error("[mid-call-alert] Conversation ownership mismatch rejected:", conversationId);
        } else {
          const { error: logErr } = await sb.from("call_logs").upsert(
            {
              conversation_id: conversationId,
              person_id: senior.id,
              nombre: firstName,
              status: "urgencia_en_curso",
              nivel_alerta: "ROJO",
              activar_protocolo_voy_yo: true,
              motivo: summary,
            },
            { onConflict: "conversation_id" }
          );
          if (logErr) {
            console.error("[mid-call-alert] call_logs upsert failed:", logErr);
          }
        }
      }

      const emergencyHook = Deno.env.get("MAKE_EMERGENCY_WEBHOOK_URL")?.trim();
      if (emergencyHook && !senior.is_demo) {
        const hookBody = JSON.stringify({
          event: "oye.mid_call_emergency",
          alert_id: alertId,
          senior_id: senior.id,
          senior_name: senior.name,
          category,
          summary,
          quote_verbatim: quoteVerbatim,
          key_contact_name: keyContactName,
          key_contact_phone: keyContactPhone,
        });
        const hookHeaders: Record<string, string> = { "Content-Type": "application/json" };
        const signingSecret = Deno.env.get("ELEVENLABS_WEBHOOK_SECRET") || Deno.env.get("CALL_LOGS_WEBHOOK_SECRET");
        if (signingSecret) {
          hookHeaders["X-OYE-Signature"] = await signWebhookPayload(hookBody, signingSecret);
        }
        const deliveryTask = deliverAndAuditEmergencyWebhook({
          sb,
          emergencyHook,
          hookBody,
          hookHeaders,
          orgId: senior.org_id,
          signaturePrefix: (hookHeaders["X-OYE-Signature"] || "").slice(0, 18),
        });
        const edgeRuntime = (
          globalThis as { EdgeRuntime?: { waitUntil?: (promise: Promise<unknown>) => void } }
        ).EdgeRuntime;
        if (typeof edgeRuntime?.waitUntil === "function") {
          edgeRuntime.waitUntil(deliveryTask);
        } else {
          void deliveryTask;
        }
      }
    }

    const contactInstruction = keyContactName
      ? `Ya hemos activado el aviso urgente para ${keyContactName}${keyContactPhone ? ` (${keyContactPhone})` : ""} y nuestro equipo.`
      : "Ya hemos activado el aviso urgente con tu red de apoyo y coordinación.";

    return new Response(
      JSON.stringify({
        ok: true,
        mode: dryRun ? "dry_run" : "dispatched_live",
        latency_ms: Date.now() - t0,
        alert_id: alertId,
        intervention_id: interventionId,
        category,
        key_contact_name: keyContactName || null,
        key_contact_phone: keyContactPhone || null,
        agent_containment_script: `Mantén la calma, ${firstName}, estoy aquí contigo en la línea. ${contactInstruction} Si notas dolor fuerte en el pecho, falta de aire o no puedes levantarte tras una caída, dime si necesitas que llamemos ahora al 112.`,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("[mid-call-alert] Error:", err);
    return new Response(
      JSON.stringify({ error: "Error in mid-call-alert" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
