import type { SupabaseClient } from "@supabase/supabase-js";
import { buildOutboundCallContext } from "@/lib/call-memory";
import { normalizePhoneToE164 } from "@/lib/phone";
import type { Database } from "@/integrations/supabase/types";

export { normalizePhoneToE164 };

export class OutboundCallError extends Error {
  constructor(
    message: string,
    public readonly status = 500,
  ) {
    super(message);
  }
}

export function getMadridClock(now = new Date()): {
  date: string;
  hour: number;
  dow: number;
  isQuietHours: boolean;
} {
  const f = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Madrid",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
    weekday: "short",
  });
  const p = Object.fromEntries(f.formatToParts(now).map((x) => [x.type, x.value]));
  const dow = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(p["weekday"] ?? "") + 1;
  const hour = Number(p["hour"]);
  return {
    date: `${p["year"]}-${p["month"]}-${p["day"]}`,
    hour,
    dow,
    isQuietHours: hour >= 22 || hour < 8,
  };
}

export type OutboundCallResult = {
  ok: true;
  simulated?: boolean;
  provider: "demo_sandbox" | "elevenlabs_direct" | "make";
  conversation_id: string | null;
  call_sid: string | null;
};

/**
 * Shared server-side outbound telephony launcher used by /api/start-call,
 * startCall server function, and the automated daily scheduler (/api/public/jobs/llamadas).
 */
export async function initiateSeniorOutboundCall(params: {
  dataClient: SupabaseClient<Database>;
  seniorId: string;
  actorUserId?: string | null;
  relationOverride?: string;
  requireConsentTimestamp?: boolean;
  enforceQuietHours?: boolean;
  now?: Date;
}): Promise<OutboundCallResult> {
  const {
    dataClient,
    seniorId,
    actorUserId = null,
    relationOverride,
    requireConsentTimestamp = true,
    enforceQuietHours = false,
    now = new Date(),
  } = params;

  const [seniorRes, demoMemberRes] = await Promise.all([
    dataClient
      .from("seniors")
      .select(
        "id, name, phone, age, neighborhood, is_demo, org_id, active, consent_at, consent_revoked_at",
      )
      .eq("id", seniorId)
      .maybeSingle(),
    actorUserId
      ? dataClient.from("demo_members").select("user_id").eq("user_id", actorUserId).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const senior = seniorRes.data;
  if (seniorRes.error || !senior) {
    throw new OutboundCallError("Persona no encontrada", 404);
  }

  if (senior.active === false) {
    throw new OutboundCallError("Persona desactivada o en pausa operativa", 403);
  }

  if (senior.consent_revoked_at) {
    throw new OutboundCallError("Consentimiento de llamadas revocado para esta persona", 403);
  }

  // Never place real billable PSTN / Make / ElevenLabs calls for public demo accounts or demo seniors
  if (senior.is_demo || demoMemberRes.data) {
    return {
      ok: true,
      simulated: true,
      provider: "demo_sandbox",
      conversation_id: null,
      call_sid: null,
    };
  }

  if (requireConsentTimestamp && !senior.consent_at) {
    throw new OutboundCallError(
      "Pendiente de consentimiento explícito RGPD Art. 9.2(a) antes de llamadas automáticas",
      403,
    );
  }

  if (enforceQuietHours && getMadridClock(now).isQuietHours) {
    throw new OutboundCallError(
      "Bloqueado por horario de silencio nocturno (22:00–07:59 Europe/Madrid)",
      403,
    );
  }

  const rawPhone = normalizePhoneToE164(senior.phone || "");
  if (!rawPhone) {
    throw new OutboundCallError("Teléfono no registrado o formato E.164 inválido", 400);
  }

  const communityQuery = senior.org_id
    ? dataClient
        .from("community_resources")
        .select("name, category, neighborhood, schedule, active")
        .eq("active", true)
        .eq("is_demo", false)
        .eq("org_id", senior.org_id)
        .limit(20)
    : null;

  const linkQuery = actorUserId
    ? dataClient
        .from("person_links")
        .select("relation")
        .eq("senior_id", seniorId)
        .eq("user_id", actorUserId)
        .eq("status", "approved")
        .maybeSingle()
    : dataClient
        .from("person_links")
        .select("relation")
        .eq("senior_id", seniorId)
        .eq("status", "approved")
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();

  const [{ data: link }, { data: recentCompleted }, { data: seniorCare }, communityResult] =
    await Promise.all([
      linkQuery,
      dataClient
        .from("call_logs")
        .select("nivel_alerta, global_pct, motivo, created_at, report")
        .eq("person_id", seniorId)
        .eq("status", "completada")
        .order("created_at", { ascending: false })
        .limit(5),
      dataClient
        .from("senior_care")
        .select("key_contact_name, key_contact_phone, meds, appointments, birthday")
        .eq("senior_id", seniorId)
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      communityQuery ?? Promise.resolve({ data: [] }),
    ]);

  const relationship = relationOverride?.trim() || link?.relation?.trim() || "Familiar";
  const outboundContext = buildOutboundCallContext({
    recentCompleted: recentCompleted ?? [],
    seniorCare: seniorCare ?? null,
    communityResources: communityResult.data ?? [],
    neighborhood: senior.neighborhood,
  });

  const payload = {
    person_id: senior.id,
    name: senior.name,
    phone: rawPhone,
    age: senior.age ?? null,
    relationship,
    ...outboundContext,
  };

  const rawMakeUrl = process.env["MAKE_START_CALL_URL"]?.trim() || "";
  const makeUrl = rawMakeUrl.startsWith("https://") ? rawMakeUrl : "";
  const preferElevenLabsDirect = process.env["ELEVENLABS_DIRECT_CALL"] === "true";

  let elevenLabsModule: typeof import("@/lib/elevenlabs.server") | null = null;
  const getElModule = async () => {
    if (!elevenLabsModule) {
      elevenLabsModule = await import("@/lib/elevenlabs.server");
    }
    return elevenLabsModule;
  };

  const canUseElevenLabs = (await getElModule()).isElevenLabsConfigured();
  if (!makeUrl && !canUseElevenLabs) {
    throw new OutboundCallError("Servicio de telefonía no configurado", 503);
  }

  const recordCallLog = async (conversationId: string | null, callSid: string | null) => {
    if (!conversationId) return;
    const { data: existingConv } = await dataClient
      .from("call_logs")
      .select("person_id")
      .eq("conversation_id", conversationId)
      .maybeSingle();
    if (existingConv?.person_id && existingConv.person_id !== senior.id) {
      console.warn(`[outbound-call] Rejected conversation_id=${conversationId} ownership mismatch`);
      return;
    }
    const firstName = senior.name.trim().split(/\s+/)[0] || "Persona";
    const { error: logErr } = await dataClient.from("call_logs").upsert(
      {
        conversation_id: conversationId,
        call_sid: callSid,
        person_id: senior.id,
        nombre: firstName,
        telefono_usuario: rawPhone,
        status: "llamando",
        llamada_inicio: now.toISOString(),
        is_simulated: false,
      },
      { onConflict: "conversation_id" },
    );
    if (logErr) {
      console.warn("[outbound-call] call_logs upsert warning:", logErr.message);
    }
  };

  const tryDirectElevenLabs = async (): Promise<OutboundCallResult> => {
    const { startElevenLabsOutboundCall } = await getElModule();
    const elRes = await startElevenLabsOutboundCall(payload);
    if (!elRes.ok) {
      throw new Error(elRes.message || "Outbound telephony initiation failed");
    }
    await recordCallLog(elRes.conversation_id, elRes.call_sid);
    return {
      ok: true,
      provider: "elevenlabs_direct",
      conversation_id: elRes.conversation_id,
      call_sid: elRes.call_sid,
    };
  };

  let attemptedElevenLabs = false;
  if (preferElevenLabsDirect && canUseElevenLabs) {
    attemptedElevenLabs = true;
    try {
      return await tryDirectElevenLabs();
    } catch (err) {
      console.error("[outbound-call] Direct telephony upstream error:", err);
      if (!makeUrl) {
        throw new OutboundCallError("No se pudo iniciar la llamada en telefonía", 502);
      }
    }
  }

  if (makeUrl) {
    try {
      const makeRes = await fetch(makeUrl, {
        method: "POST",
        signal: AbortSignal.timeout(10000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (makeRes.ok) {
        const makeData = (await makeRes.json().catch(() => ({}))) as {
          ok?: boolean;
          conversation_id?: string;
          call_sid?: string;
        };
        await recordCallLog(makeData.conversation_id ?? null, makeData.call_sid ?? null);
        return {
          ok: true,
          provider: "make",
          conversation_id: makeData.conversation_id ?? null,
          call_sid: makeData.call_sid ?? null,
        };
      }

      const err = await makeRes.text().catch(() => "");
      console.error("[outbound-call] Make S1 upstream error:", makeRes.status, err);
    } catch (err) {
      console.error("[outbound-call] Make S1 connection error:", err);
    }
  }

  if (canUseElevenLabs && !attemptedElevenLabs) {
    try {
      return await tryDirectElevenLabs();
    } catch (err) {
      console.error("[outbound-call] Fallback telephony error:", err);
      throw new OutboundCallError("No se pudo iniciar la llamada en telefonía", 502);
    }
  }

  throw new OutboundCallError("No se pudo conectar con el servicio de telefonía", 502);
}
