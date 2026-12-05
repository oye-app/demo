import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { buildOutboundCallContext } from "./call-memory";

const inputSchema = z.object({
  seniorId: z.string().uuid(),
  seniorName: z.string().trim().min(1).max(100),
  lines: z.array(z.object({ who: z.enum(["oye", "mayor"]), text: z.string().max(500) })).min(1).max(30),
});

export type CallAnalysis = {
  mood: "bien" | "bajo" | "no_contesta";
  need: "ninguna" | "compania" | "llamada" | "visita";
  summary: string;
  signals: string[];
  memory: string;
  trend: "mejor" | "igual" | "peor" | "nuevo";
  loneliness: number;
  durationMin: number;
  alertId: string | null;
  familyNotified: boolean;
};

export const analyzeCall = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => inputSchema.parse(d))
  .handler(async ({ data, context }): Promise<CallAnalysis> => {
    const { getRequest } = await import("@tanstack/react-start/server");
    const authHeader = getRequest()?.headers.get("authorization") || "";
    const accessToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : undefined;
    const { runCallAnalysis } = await import("./call.server");
    return runCallAnalysis(context.supabase, context.userId, data, accessToken);
  });

/**
 * Backend function to initiate a real outbound call via Make scenario S1 (Contract A).
 * Receives personId, loads person details, formats phone into E.164,
 * and POSTs { person_id, name, phone, age, relationship } to MAKE_START_CALL_URL.
 */
export const startCall = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ personId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { personId } = data;

    // 1. Fetch senior details
    const { data: senior, error: seniorError } = await context.supabase
      .from("seniors")
      .select("id, name, phone, age, neighborhood")
      .eq("id", personId)
      .maybeSingle();

    if (seniorError || !senior) {
      throw new Error("No se encontró la persona seleccionada.");
    }

    // 2. Strictly enforce authorization to care for this senior
    const { data: canCare, error: canCareErr } = await context.supabase.rpc("can_care", {
      _sid: personId,
      _uid: context.userId,
    });

    if (canCareErr || !canCare) {
      throw new Error("Sin autorización para llamar a esta persona.");
    }

    // 3. Load relationship, longitudinal call history, care sheet, and neighborhood resources in parallel
    const [{ data: link }, { data: recentCompleted }, { data: seniorCare }, { data: communityResources }] =
      await Promise.all([
        context.supabase
          .from("person_links")
          .select("relation")
          .eq("user_id", context.userId)
          .eq("senior_id", personId)
          .maybeSingle(),
        context.supabase
          .from("call_logs")
          .select("nivel_alerta, global_pct, motivo, created_at, report")
          .eq("person_id", personId)
          .eq("status", "completada")
          .order("created_at", { ascending: false })
          .limit(5),
        context.supabase
          .from("senior_care")
          .select("key_contact_name, key_contact_phone, meds, appointments, birthday")
          .eq("senior_id", personId)
          .order("updated_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
        context.supabase
          .from("community_resources")
          .select("name, category, neighborhood, schedule, active")
          .eq("active", true)
          .limit(20),
      ]);

    const relationship = link?.relation?.trim() || "Familiar";
    const outboundContext = buildOutboundCallContext({
      recentCompleted: recentCompleted ?? [],
      seniorCare: seniorCare ?? null,
      communityResources: communityResources ?? [],
      neighborhood: senior.neighborhood,
    });

    // 4. Format phone strictly to E.164 without spaces
    let rawPhone = (senior.phone || "").replace(/[^\d+]/g, "");
    if (!rawPhone) {
      throw new Error("Esta persona no tiene un teléfono válido registrado.");
    }
    if (rawPhone.startsWith("00")) {
      rawPhone = "+" + rawPhone.slice(2);
    } else if (!rawPhone.startsWith("+")) {
      if (rawPhone.length === 9) {
        rawPhone = "+34" + rawPhone;
      } else {
        rawPhone = "+" + rawPhone;
      }
    }

    const firstName = senior.name.trim().split(/\s+/)[0] || "Persona";
    const startedAt = new Date().toISOString();

    const makeWebhookUrl = process.env["MAKE_START_CALL_URL"]?.trim();
    if (!makeWebhookUrl) {
      throw new Error("El servicio de telefonía (MAKE_START_CALL_URL) no está configurado.");
    }

    const sendToMake = async (targetPhone: string) => {
      const payload = {
        person_id: senior.id,
        name: senior.name,
        phone: targetPhone,
        age: senior.age ?? 84,
        relationship,
        ...outboundContext,
      };
      return fetch(makeWebhookUrl, {
        method: "POST",
        signal: AbortSignal.timeout(10000),
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });
    };

    const response = await sendToMake(rawPhone);

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      console.error("[startCall] Make S1 webhook returned error:", response.status, errText);
      throw new Error("No se pudo iniciar la llamada con el servicio de telefonía.");
    }

    const textBody = await response.text().catch(() => "");
    let json: {
      ok?: boolean;
      conversation_id?: string;
      call_sid?: string;
    } = {};

    try {
      json = textBody ? JSON.parse(textBody) : {};
    } catch {
      json = {};
    }

    const convId = json.conversation_id || `call-${crypto.randomUUID()}`;
    const callSid = json.call_sid || null;

    // Ensure the 'llamando' row exists immediately in Supabase so the UI transitions with zero lag
    await context.supabase.from("call_logs").upsert(
      {
        conversation_id: convId,
        call_sid: callSid,
        person_id: senior.id,
        nombre: firstName,
        telefono_usuario: rawPhone,
        status: "llamando",
        llamada_inicio: startedAt,
      },
      { onConflict: "conversation_id" }
    );

    return {
      ok: true,
      conversation_id: convId,
      call_sid: callSid,
      started_at: startedAt,
    };
  });
