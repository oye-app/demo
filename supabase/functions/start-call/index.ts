// Supabase Edge Function: start-call (v3)
// Mirrors outbound-call.server.ts RGPD, active, demo_sandbox, org_id, E.164, sanitization, and ElevenLabs direct launcher

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const E164_RE = /^\+[1-9]\d{6,14}$/;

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

function normalizeE164(raw: string): string | null {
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
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("authorization") || "";
    if (!authHeader.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Autenticación Bearer requerida" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const token = authHeader.slice(7).trim();

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const rawMakeUrl = Deno.env.get("MAKE_START_CALL_URL")?.trim() || "";
    const makeUrl = rawMakeUrl.startsWith("https://") ? rawMakeUrl : "";
    const preferElevenLabsDirect = Deno.env.get("ELEVENLABS_DIRECT_CALL") === "true";
    const elApiKey = (Deno.env.get("ELEVENLABS_API_KEY") || Deno.env.get("XI_API_KEY") || "").trim();
    const elAgentId = (Deno.env.get("ELEVENLABS_AGENT_ID") || "agent_4201m54gasp6fq2sh0ar3endww5m").trim();
    const elPhoneId = (Deno.env.get("ELEVENLABS_PHONE_NUMBER_ID") || "phnum_8601m5513kqqe0a94d58jtyn2bzd").trim();

    if (!supabaseUrl || !supabaseServiceKey || !supabaseAnonKey) {
      return new Response(JSON.stringify({ error: "Error de configuración en servidor" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (token.split(".").length !== 3 || token === supabaseAnonKey) {
      return new Response(JSON.stringify({ error: "Token inválido" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const userSb = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { apikey: supabaseAnonKey, Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userData, error: userErr } = await userSb.auth.getUser(token);
    if (userErr || !userData?.user) {
      return new Response(JSON.stringify({ error: "Sesión no válida" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = (await req.json().catch(() => ({}))) as { person_id?: unknown };
    const person_id = typeof body.person_id === "string" ? body.person_id.trim() : "";
    if (!person_id || !UUID_RE.test(person_id)) {
      return new Response(JSON.stringify({ error: "person_id UUID es requerido" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: canCare, error: careErr } = await userSb.rpc("can_care", {
      _sid: person_id,
      _uid: userData.user.id,
    });
    if (careErr || !canCare) {
      return new Response(JSON.stringify({ error: "Sin autorización para esta persona" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const [{ data: senior, error: seniorError }, { data: demoMember }] = await Promise.all([
      supabase
        .from("seniors")
        .select("id, name, phone, age, neighborhood, is_demo, org_id, active, consent_at, consent_revoked_at")
        .eq("id", person_id)
        .maybeSingle(),
      supabase.from("demo_members").select("user_id").eq("user_id", userData.user.id).maybeSingle(),
    ]);

    if (seniorError || !senior) {
      return new Response(JSON.stringify({ error: "Persona no encontrada" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (senior.active === false) {
      return new Response(JSON.stringify({ error: "Persona desactivada o en pausa operativa" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (senior.consent_revoked_at) {
      return new Response(JSON.stringify({ error: "Consentimiento de llamadas revocado para esta persona" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (senior.is_demo || demoMember) {
      return new Response(
        JSON.stringify({
          ok: true,
          simulated: true,
          provider: "demo_sandbox",
          conversation_id: null,
          call_sid: null,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!senior.consent_at) {
      return new Response(
        JSON.stringify({ error: "Pendiente de consentimiento explícito RGPD Art. 9.2(a) antes de llamadas" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const rawPhone = normalizeE164(senior.phone || "");
    if (!rawPhone) {
      return new Response(JSON.stringify({ error: "Teléfono no registrado o formato E.164 inválido" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const communityQuery = senior.org_id
      ? supabase
          .from("community_resources")
          .select("name, category, neighborhood, schedule")
          .eq("active", true)
          .eq("is_demo", false)
          .eq("org_id", senior.org_id)
          .limit(10)
      : null;

    const [{ data: link }, { data: recentCompleted }, { data: seniorCare }, communityRes] = await Promise.all([
      supabase
        .from("person_links")
        .select("relation")
        .eq("senior_id", person_id)
        .eq("user_id", userData.user.id)
        .eq("status", "approved")
        .maybeSingle(),
      supabase
        .from("call_logs")
        .select("nivel_alerta, global_pct, motivo, created_at, report")
        .eq("person_id", person_id)
        .eq("status", "completada")
        .order("created_at", { ascending: false })
        .limit(5),
      supabase
        .from("senior_care")
        .select("key_contact_name, key_contact_phone, meds, appointments, birthday")
        .eq("senior_id", person_id)
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      communityQuery ?? Promise.resolve({ data: [] }),
    ]);

    const relationship = sanitizeVar(link?.relation || "Familiar", 60) || "Familiar";
    const latest = recentCompleted?.[0] ?? null;
    const latestRep = latest?.report && typeof latest.report === "object" ? (latest.report as Record<string, unknown>) : null;
    const last_call_memory = sanitizeVar(
      latestRep?.oye_recuerda_insight || latestRep?.nota_memoria || latestRep?.summary || latest?.motivo || "Primera llamada registrada sin incidencias previas.",
      420
    );
    const last_alert_level = sanitizeVar(latest?.nivel_alerta || latestRep?.nivel_alerta || "VERDE", 20) || "VERDE";
    const green_streak = (recentCompleted ?? []).findIndex((r) => (r.nivel_alerta || "VERDE") !== "VERDE");
    const resolvedStreak = green_streak === -1 ? (recentCompleted ?? []).length : green_streak;
    const firstPlan = (communityRes.data ?? [])[0];
    const neighborhood_plan = firstPlan ? sanitizeVar(`${firstPlan.name} (${firstPlan.schedule})`, 240) : "";

    const safeName = sanitizeVar(senior.name, 100) || "usted";
    const payload = {
      person_id: sanitizeVar(senior.id, 64),
      name: safeName,
      full_name: safeName,
      phone: rawPhone,
      age: senior.age !== null && Number.isFinite(senior.age) ? String(senior.age) : "",
      relationship,
      last_call_memory,
      last_alert_level,
      life_memories: "",
      pending_followups: "",
      neighborhood_plan,
      clinical_focus_mode: last_alert_level === "VERDE" ? "celebrar_vinculo" : "seguimiento_sintoma",
      medications: sanitizeVar(seniorCare?.meds || "Ninguna especificada", 200),
      appointments: sanitizeVar(seniorCare?.appointments || "Sin citas próximas registradas", 200),
      birthday: sanitizeVar(seniorCare?.birthday || "", 60),
      key_contact: sanitizeVar([seniorCare?.key_contact_name, seniorCare?.key_contact_phone].filter(Boolean).join(" · "), 160),
      green_streak: resolvedStreak,
      call_mode_hint: resolvedStreak >= 3 && last_alert_level === "VERDE" ? "charla_breve_90s" : "seguimiento_cercano_3min",
    };

    if (!makeUrl && !elApiKey) {
      return new Response(JSON.stringify({ error: "Servicio de telefonía no configurado" }), {
        status: 503,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const recordLog = async (conversationId: string | undefined, callSid: string | undefined) => {
      if (!conversationId) return;
      const { data: existingConv } = await supabase
        .from("call_logs")
        .select("person_id")
        .eq("conversation_id", conversationId)
        .maybeSingle();
      if (existingConv?.person_id && existingConv.person_id !== senior.id) {
        console.warn("[start-call] Rejected conversation_id ownership mismatch:", conversationId);
        return;
      }
      await supabase.from("call_logs").upsert(
        {
          conversation_id: conversationId,
          call_sid: callSid ?? null,
          person_id: senior.id,
          nombre: safeName.split(/\s+/)[0] || "Persona",
          telefono_usuario: rawPhone,
          status: "llamando",
          llamada_inicio: new Date().toISOString(),
          is_simulated: false,
        },
        { onConflict: "conversation_id" }
      );
    };

    const tryDirectElevenLabs = async (): Promise<Response | null> => {
      if (!elApiKey) return null;
      const elRes = await fetch("https://api.elevenlabs.io/v1/convai/twilio/outbound-call", {
        method: "POST",
        signal: AbortSignal.timeout(10000),
        headers: { "Content-Type": "application/json", "xi-api-key": elApiKey },
        body: JSON.stringify({
          agent_id: elAgentId,
          agent_phone_number_id: elPhoneId,
          to_number: rawPhone,
          call_recording_enabled: false,
          conversation_initiation_client_data: {
            dynamic_variables: payload,
          },
        }),
      }).catch(() => null);
      if (!elRes?.ok) return null;
      const elJson = (await elRes.json().catch(() => ({}))) as {
        success?: boolean;
        conversation_id?: string;
        callSid?: string;
      };
      if (elJson.success === false) return null;
      await recordLog(elJson.conversation_id, elJson.callSid);
      return new Response(
        JSON.stringify({
          ok: true,
          provider: "elevenlabs_direct",
          conversation_id: elJson.conversation_id ?? null,
          call_sid: elJson.callSid ?? null,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    };

    const tryMake = async (): Promise<Response | null> => {
      if (!makeUrl) return null;
      const makeRes = await fetch(makeUrl, {
        method: "POST",
        signal: AbortSignal.timeout(10000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }).catch(() => null);
      if (!makeRes?.ok) return null;
      const makeData = (await makeRes.json().catch(() => ({}))) as {
        conversation_id?: string;
        call_sid?: string;
      };
      await recordLog(makeData.conversation_id, makeData.call_sid);
      return new Response(JSON.stringify({ ok: true, provider: "make", ...makeData }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    };

    const result = preferElevenLabsDirect
      ? (await tryDirectElevenLabs()) ?? (await tryMake())
      : (await tryMake()) ?? (await tryDirectElevenLabs());

    if (result) return result;

    return new Response(JSON.stringify({ error: "Error al iniciar la llamada telefónica" }), {
      status: 502,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("[start-call] Error:", error);
    return new Response(JSON.stringify({ error: "Error interno al iniciar llamada" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
