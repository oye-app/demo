// Supabase Edge Function: start-call
// Follows Contract A from OYE TRD
// Secret required: MAKE_START_CALL_URL

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
    const makeUrl = Deno.env.get("MAKE_START_CALL_URL")?.trim();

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

    const { data: senior, error: seniorError } = await supabase
      .from("seniors")
      .select("id, name, phone, age, is_demo")
      .eq("id", person_id)
      .single();

    if (seniorError || !senior) {
      return new Response(JSON.stringify({ error: "Persona no encontrada" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const [{ data: link }, { data: recentCompleted }, { data: seniorCare }] = await Promise.all([
      supabase
        .from("person_links")
        .select("relation")
        .eq("senior_id", person_id)
        .eq("user_id", userData.user.id)
        .maybeSingle(),
      supabase
        .from("call_logs")
        .select("nivel_alerta, global_pct, motivo, created_at, report")
        .eq("person_id", person_id)
        .eq("status", "completada")
        .order("created_at", { ascending: false })
        .limit(3),
      supabase
        .from("senior_care")
        .select("key_contact_name, key_contact_phone, meds, appointments, birthday")
        .eq("senior_id", person_id)
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    const relationship = link?.relation || "Familiar";
    const latest = recentCompleted?.[0] ?? null;
    const latestRep = latest?.report && typeof latest.report === "object" ? (latest.report as Record<string, unknown>) : null;
    const last_call_memory = String(
      latestRep?.oye_recuerda_insight || latestRep?.nota_memoria || latestRep?.summary || latest?.motivo || "Primera llamada registrada sin incidencias previas."
    ).slice(0, 420);
    const last_alert_level = String(latest?.nivel_alerta || latestRep?.nivel_alerta || "VERDE");
    const green_streak = (recentCompleted ?? []).findIndex((r) => (r.nivel_alerta || "VERDE") !== "VERDE");
    const resolvedStreak = green_streak === -1 ? (recentCompleted ?? []).length : green_streak;

    let rawPhone = (senior.phone || "").replace(/[^\d+]/g, "");
    if (!rawPhone) {
      return new Response(JSON.stringify({ error: "Teléfono no registrado" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (rawPhone.startsWith("00")) {
      rawPhone = "+" + rawPhone.slice(2);
    } else if (!rawPhone.startsWith("+")) {
      rawPhone = rawPhone.length === 9 ? "+34" + rawPhone : "+" + rawPhone;
    }

    const payload = {
      person_id: senior.id,
      name: senior.name,
      phone: rawPhone,
      age: senior.age ?? null,
      relationship,
      last_call_memory,
      last_alert_level,
      medications: seniorCare?.meds || "Ninguna especificada",
      appointments: seniorCare?.appointments || "Sin citas próximas registradas",
      birthday: seniorCare?.birthday || "",
      key_contact: [seniorCare?.key_contact_name, seniorCare?.key_contact_phone].filter(Boolean).join(" · "),
      green_streak: resolvedStreak,
      call_mode_hint: resolvedStreak >= 3 && last_alert_level === "VERDE" ? "charla_breve_90s" : "seguimiento_cercano_3min",
    };

    if (!makeUrl) {
      return new Response(
        JSON.stringify({
          error: "Falta configurar MAKE_START_CALL_URL en los secretos del proyecto",
        }),
        { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const makeRes = await fetch(makeUrl, {
      method: "POST",
      signal: AbortSignal.timeout(10000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!makeRes.ok) {
      const err = await makeRes.text().catch(() => "");
      console.error("[start-call] Make S1 error:", makeRes.status, err);
      return new Response(
        JSON.stringify({ error: "Error al iniciar la llamada telefónica" }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const makeData = await makeRes.json().catch(() => ({}));
    return new Response(JSON.stringify({ ok: true, ...makeData }), {
      status: 200,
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
