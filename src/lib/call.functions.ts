import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const inputSchema = z.object({
  seniorId: z.string().uuid(),
  seniorName: z.string().trim().min(1).max(100),
  lines: z
    .array(z.object({ who: z.enum(["oye", "mayor"]), text: z.string().max(500) }))
    .min(1)
    .max(30),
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
 * Initiates a manual outbound check-in call for a verified senior (delegating to the shared
 * RGPD, demo_sandbox, org_id, E.164, and ElevenLabs/Make launcher).
 */
export const startCall = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ personId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { personId } = data;

    const { data: canCare, error: canCareErr } = await context.supabase.rpc("can_care", {
      _sid: personId,
      _uid: context.userId,
    });
    if (canCareErr || !canCare) {
      throw new Error("Sin autorización para llamar a esta persona.");
    }

    const { initiateSeniorOutboundCall, OutboundCallError } =
      await import("@/lib/outbound-call.server");
    const dataClient = process.env["SUPABASE_SERVICE_ROLE_KEY"]?.trim()
      ? (await import("@/integrations/supabase/client.server")).supabaseAdmin
      : context.supabase;

    try {
      const startedAt = new Date().toISOString();
      const result = await initiateSeniorOutboundCall({
        dataClient,
        seniorId: personId,
        actorUserId: context.userId,
      });
      return {
        ...result,
        started_at: startedAt,
      };
    } catch (err) {
      if (err instanceof OutboundCallError) {
        throw new Error(err.message);
      }
      throw new Error("No se pudo iniciar la llamada con el servicio de telefonía.");
    }
  });

/**
 * Reconciles an active/stuck call_logs record directly against ElevenLabs + analyze-call
 * when the call completes, hits voicemail, or is rejected before webhook delivery.
 */
export const reconcileCall = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        personId: z.string().uuid(),
        conversationId: z
          .string()
          .trim()
          .regex(/^[A-Za-z0-9_-]{4,120}$/)
          .optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { personId, conversationId } = data;
    const { data: canCare, error: canCareErr } = await context.supabase.rpc("can_care", {
      _sid: personId,
      _uid: context.userId,
    });
    if (canCareErr || !canCare) {
      throw new Error("Sin autorización para consultar esta llamada.");
    }

    const { getRequest } = await import("@tanstack/react-start/server");
    const authHeader = getRequest()?.headers.get("authorization") || "";
    const accessToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : undefined;

    const { reconcileSeniorCall } = await import("@/lib/outbound-call.server");
    const dataClient = process.env["SUPABASE_SERVICE_ROLE_KEY"]?.trim()
      ? (await import("@/integrations/supabase/client.server")).supabaseAdmin
      : context.supabase;

    try {
      return await reconcileSeniorCall({
        dataClient,
        seniorId: personId,
        actorUserId: context.userId,
        conversationId,
        accessToken,
      });
    } catch {
      throw new Error("No se pudo actualizar el estado de la llamada.");
    }
  });
