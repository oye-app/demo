import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-webhook-secret, elevenlabs-signature, x-elevenlabs-signature",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

function madridWeekdayInfo(now = new Date()): {
  labelEs: string;
  exactDayRegex: RegExp;
  broadRegex: RegExp;
} {
  const wd = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", weekday: "long" }).format(now).toLowerCase();
  if (wd.startsWith("lunes")) return { labelEs: "lunes", exactDayRegex: /\blunes\b/i, broadRegex: /(l-v|l-s|todos los d[ií]as)/i };
  if (wd.startsWith("martes")) return { labelEs: "martes", exactDayRegex: /\bmartes\b/i, broadRegex: /(l-v|l-s|todos los d[ií]as)/i };
  if (wd.startsWith("miércoles") || wd.startsWith("miercoles")) return { labelEs: "miércoles", exactDayRegex: /mi[eé]rcoles/i, broadRegex: /(l-v|l-s|todos los d[ií]as)/i };
  if (wd.startsWith("jueves")) return { labelEs: "jueves", exactDayRegex: /\bjueves\b/i, broadRegex: /(l-v|l-s|todos los d[ií]as)/i };
  if (wd.startsWith("viernes")) return { labelEs: "viernes", exactDayRegex: /\bviernes\b/i, broadRegex: /(l-v|l-s|todos los d[ií]as)/i };
  if (wd.startsWith("sábado") || wd.startsWith("sabado")) return { labelEs: "sábado", exactDayRegex: /s[aá]bado/i, broadRegex: /(l-s|todos los d[ií]as)/i };
  return { labelEs: "domingo", exactDayRegex: /\bdomingo\b/i, broadRegex: /todos los d[ií]as/i };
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

    let userScopedDemoOnly: boolean | null = null;
    let userScopedOrgId: string | null = null;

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
      const [{ data: demoScope }, { data: orgId }] = await Promise.all([
        userSb.rpc("operator_is_demo_scope"),
        userSb.rpc("operator_org_id"),
      ]);
      userScopedDemoOnly = Boolean(demoScope);
      userScopedOrgId = typeof orgId === "string" ? orgId : null;
    }

    const rawCaller = String(
      body.caller_id ?? body.from ?? body.from_number ?? body.phone_number ?? body.phone ?? ""
    ).trim();
    const explicitPersonId = typeof body.person_id === "string" ? body.person_id.trim() : "";

    let senior: {
      id: string;
      name: string;
      age: number | null;
      phone: string;
      neighborhood: string;
      is_demo: boolean;
      org_id: string | null;
    } | null = null;

    if (explicitPersonId) {
      if (!UUID_RE.test(explicitPersonId)) {
        return new Response(JSON.stringify({ error: "Invalid person_id UUID" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const { data } = await sb
        .from("seniors")
        .select("id, name, age, phone, neighborhood, is_demo, org_id, consent_at")
        .eq("id", explicitPersonId)
        .eq("active", true)
        .is("consent_revoked_at", null)
        .maybeSingle();
      if (data && (data.is_demo || data.consent_at)) senior = data;
    } else if (rawCaller) {
      const digits = rawCaller.replace(/\D/g, "");
      const suffix9 = digits.slice(-9);
      if (suffix9.length >= 7) {
        let q = sb
          .from("seniors")
          .select("id, name, age, phone, neighborhood, is_demo, org_id, consent_at, updated_at")
          .eq("active", true)
          .is("consent_revoked_at", null)
          .or("is_demo.eq.true,consent_at.not.is.null")
          .ilike("phone", `%${suffix9}%`);
        if (userScopedDemoOnly !== null) {
          q = q.eq("is_demo", userScopedDemoOnly);
          if (!userScopedDemoOnly && userScopedOrgId) {
            q = q.eq("org_id", userScopedOrgId);
          }
        } else {
          q = q.order("is_demo", { ascending: true });
        }
        const { data: candidates } = await q.order("updated_at", { ascending: false }).limit(1);
        if (candidates && candidates[0]) {
          senior = candidates[0];
        }
      }
    }

    if (senior && userScopedDemoOnly !== null) {
      if (senior.is_demo !== userScopedDemoOnly) senior = null;
      else if (!userScopedDemoOnly && (!userScopedOrgId || !senior.org_id || senior.org_id !== userScopedOrgId)) senior = null;
    }

    if (!senior) {
      return new Response(
        JSON.stringify({
          type: "conversation_initiation_client_data",
          matched_senior: false,
          latency_ms: Date.now() - t0,
          dynamic_variables: {
            person_id: "",
            name: "",
            relationship: "Familiar",
            last_call_memory: "Llamada entrante de número aún no vinculado en ficha. Saluda con calidez y pregunta su nombre.",
            last_alert_level: "VERDE",
            life_memories: "",
            pending_followups: "",
            neighborhood_plan: "",
            clinical_focus_mode: "celebrar_vinculo",
            medications: "No especificadas",
            appointments: "Sin citas registradas",
            key_contact: "",
            call_mode_hint: "seguimiento_cercano_3min",
          },
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const [{ data: careRow }, { data: linkRow }, { data: recentCalls }, { data: resources }] = await Promise.all([
      sb
        .from("senior_care")
        .select("key_contact_name, key_contact_phone, meds, appointments, birthday")
        .eq("senior_id", senior.id)
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      sb
        .from("person_links")
        .select("relation")
        .eq("senior_id", senior.id)
        .eq("status", "approved")
        .maybeSingle(),
      sb
        .from("call_logs")
        .select("nivel_alerta, global_pct, motivo, created_at, report")
        .eq("person_id", senior.id)
        .eq("status", "completada")
        .order("created_at", { ascending: false })
        .limit(5),
      (senior.is_demo
        ? sb
            .from("community_resources")
            .select("name, category, neighborhood, schedule")
            .eq("active", true)
            .eq("is_demo", true)
            .limit(20)
        : senior.org_id
          ? sb
              .from("community_resources")
              .select("name, category, neighborhood, schedule")
              .eq("active", true)
              .eq("is_demo", false)
              .eq("org_id", senior.org_id)
              .limit(20)
          : Promise.resolve({ data: [] })),
    ]);

    const calls = recentCalls ?? [];
    const latest = calls[0] ?? null;
    const latestRep = (latest?.report ?? null) as Record<string, any> | null;

    const lastCallMemory = sanitizeVar(
      latestRep?.oye_recuerda_insight ||
        latestRep?.nota_memoria ||
        latestRep?.summary ||
        latest?.motivo ||
        "Primera conversación registrada.",
      420
    );

    const lastAlertLevel = sanitizeVar(latest?.nivel_alerta || latestRep?.nivel_alerta || "VERDE", 20);

    const seenMem = new Set<string>();
    const lifeMemList: string[] = [];
    for (const c of calls) {
      const rep = (c.report ?? null) as Record<string, any> | null;
      const mem = sanitizeVar(rep?.recuerdo_biografico_nuevo, 200);
      if (mem.length > 5 && !seenMem.has(mem.toLowerCase())) {
        seenMem.add(mem.toLowerCase());
        lifeMemList.push(mem);
      }
      if (lifeMemList.length >= 3) break;
    }

    const followups: string[] = [];
    const auto = latestRep?.evaluacion_escalas?.autocuidado_y_salud;
    if (auto?.adherencia_medicacion === "NO_TOMADA" || auto?.adherencia_medicacion === "DUDOSA") {
      followups.push(`Confirmar hoy toma de medicación (${sanitizeVar(careRow?.meds || "pauta habitual", 120)})`);
    }
    if (auto?.sueno_descanso === "ALERTA" || auto?.sueno_descanso === "INSOMNIO_FATIGA") {
      followups.push("Preguntar si descansó mejor anoche");
    }
    if (auto?.alimentacion_hidratacion === "ALERTA" || auto?.alimentacion_hidratacion === "DESCUIDO") {
      followups.push("Validar si pudo comer e hidratarse bien hoy");
    }

    const { labelEs, exactDayRegex, broadRegex } = madridWeekdayInfo();
    const normHood = (senior.neighborhood || "Chamberí").toLowerCase();
    const hoodResources = (resources ?? []).filter((r) => (r.neighborhood || "").toLowerCase() === normHood);
    const pool = hoodResources.length > 0 ? hoodResources : resources ?? [];
    const todayMatch =
      pool.find((r) => exactDayRegex.test(r.schedule || "") && r.category !== "servicios_sociales") ||
      pool.find((r) => broadRegex.test(r.schedule || "") && r.category !== "servicios_sociales") ||
      pool.find((r) => r.category === "centro_mayores" || r.category === "paseo_salud") ||
      pool[0] ||
      null;

    const neighborhoodPlan = todayMatch
      ? sanitizeVar(`Plan real para hoy ${labelEs} en ${todayMatch.neighborhood}: ${todayMatch.name} (${todayMatch.schedule}).`, 240)
      : "";

    let greenStreak = 0;
    for (const c of calls) {
      const rep = (c.report ?? null) as Record<string, any> | null;
      const lvl = String(c.nivel_alerta || rep?.nivel_alerta || "VERDE");
      if (lvl === "VERDE") greenStreak++;
      else break;
    }

    const ucla = Number(latestRep?.evaluacion_escalas?.soledad_ucla?.puntuacion_estimada ?? 3);
    const clinicalFocusMode =
      followups.some((f) => f.includes("medicación"))
        ? "vigilancia_adherencia"
        : ucla >= 6
        ? "acompanamiento_soledad"
        : followups.length > 0
        ? "seguimiento_sintoma"
        : "celebrar_vinculo";

    const keyContact = sanitizeVar(
      [careRow?.key_contact_name?.trim(), careRow?.key_contact_phone?.trim()].filter(Boolean).join(" · "),
      120
    );

    return new Response(
      JSON.stringify({
        type: "conversation_initiation_client_data",
        matched_senior: true,
        latency_ms: Date.now() - t0,
        dynamic_variables: {
          person_id: senior.id,
          name: sanitizeVar(senior.name, 100),
          age: senior.age ?? "",
          relationship: sanitizeVar(linkRow?.relation || "Familiar", 60),
          last_call_memory: lastCallMemory,
          last_alert_level: lastAlertLevel,
          life_memories: lifeMemList.join(" | "),
          pending_followups: followups.join("; "),
          neighborhood_plan: neighborhoodPlan,
          clinical_focus_mode: clinicalFocusMode,
          medications: sanitizeVar(careRow?.meds || "Ninguna especificada", 200),
          appointments: sanitizeVar(careRow?.appointments || "Sin citas próximas", 200),
          birthday: sanitizeVar(careRow?.birthday || "", 60),
          key_contact: keyContact,
          green_streak: greenStreak,
          call_mode_hint: "seguimiento_cercano_3min",
        },
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("[inbound-call-context] Error:", err);
    return new Response(
      JSON.stringify({ error: "Error resolving inbound senior context" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
