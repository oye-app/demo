import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import {
  getMadridClock,
  initiateSeniorOutboundCall,
  OutboundCallError,
} from "@/lib/outbound-call.server";

const BATCH = 10;

export const Route = createFileRoute("/api/public/jobs/llamadas")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        if (!process.env["SUPABASE_SERVICE_ROLE_KEY"]?.trim()) {
          return Response.json(
            { error: "Servicio administrativo no configurado" },
            { status: 503 },
          );
        }

        const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");
        const { runCallAnalysis, AiError } = await import("@/lib/call.server");
        const { SCENARIOS } = await import("@/lib/scenarios");

        const { data: state } = await sb.from("call_job_state").select("*").eq("id", 1).single();
        const probe = !!state?.paused_reason; // paused: at most one probe item per run

        // Single-flight lease
        const until = new Date(Date.now() + 5 * 60_000).toISOString();
        const { data: lock } = await sb
          .from("call_job_state")
          .update({ locked_until: until })
          .eq("id", 1)
          .or(`locked_until.is.null,locked_until.lt.${new Date().toISOString()}`)
          .select("id");
        if (!lock?.length) return Response.json({ skipped: "locked" });

        const now = getMadridClock();
        let done = 0;
        let realDispatched = 0;
        let demoSimulated = 0;
        let blockedQuietHours = 0;

        try {
          const { data: due } = await sb
            .from("call_schedules")
            .select("*")
            .eq("active", true)
            .lte("call_hour", now.hour)
            .contains("days", [now.dow])
            .or(`last_run_on.is.null,last_run_on.lt.${now.date}`)
            .order("call_hour", { ascending: true })
            .limit(probe ? 1 : BATCH);

          const seniorIds = [
            ...new Set((due ?? []).map((d) => d.senior_id).filter(Boolean)),
          ] as string[];
          const { data: seniorsList } =
            seniorIds.length > 0
              ? await sb
                  .from("seniors")
                  .select("id, is_demo, active, consent_at, consent_revoked_at")
                  .in("id", seniorIds)
              : { data: [] };
          const seniorMap = new Map((seniorsList ?? []).map((s) => [s.id, s]));

          for (const s of due ?? []) {
            if (!s.senior_id) {
              await sb
                .from("call_schedules")
                .update({ active: false, last_error: "Pendiente de verificar la persona" })
                .eq("id", s.id);
              continue;
            }

            const senior = seniorMap.get(s.senior_id);
            if (!senior || senior.active === false) {
              await sb
                .from("call_schedules")
                .update({ active: false, last_error: "Persona inactiva o no encontrada" })
                .eq("id", s.id);
              continue;
            }

            if (senior.consent_revoked_at) {
              await sb
                .from("call_schedules")
                .update({
                  active: false,
                  last_error: "Consentimiento RGPD revocado",
                })
                .eq("id", s.id);
              continue;
            }

            // Real pilot seniors: strictly enforce Madrid quiet hours (22:00-07:59) without marking last_run_on
            if (!senior.is_demo && now.isQuietHours) {
              blockedQuietHours++;
              await sb
                .from("call_schedules")
                .update({
                  last_error: "Pospuesto por horario de silencio (22:00-07:59 Madrid)",
                })
                .eq("id", s.id);
              continue;
            }

            // Mark first so a crash never repeats the same call today.
            await sb
              .from("call_schedules")
              .update({ last_run_on: now.date, last_error: "" })
              .eq("id", s.id);

            try {
              if (senior.is_demo) {
                const r = Math.random();
                const key =
                  r < 0.5 ? "bien" : r < 0.75 ? "compania" : r < 0.92 ? "bajo" : "no_contesta";
                await runCallAnalysis(sb, s.created_by, {
                  seniorId: s.senior_id,
                  seniorName: s.senior_name,
                  lines: SCENARIOS[key].lines(s.senior_name),
                });
                demoSimulated++;
              } else {
                const outboundRes = await initiateSeniorOutboundCall({
                  dataClient: sb,
                  seniorId: s.senior_id,
                  actorUserId: s.created_by,
                  requireConsentTimestamp: true,
                  enforceQuietHours: true,
                });
                if (!outboundRes.simulated) {
                  realDispatched++;
                }
              }

              done++;
              if (probe) await sb.from("call_job_state").update({ paused_reason: "" }).eq("id", 1);
            } catch (e) {
              const status =
                e instanceof OutboundCallError ? e.status : e instanceof AiError ? e.status : 500;
              await sb
                .from("call_schedules")
                .update({
                  last_error: (e as Error).message,
                  last_run_on: status === 429 || status >= 500 ? null : now.date,
                })
                .eq("id", s.id);
              if (status === 402 || status === 403) {
                if (senior.is_demo) {
                  await sb
                    .from("call_job_state")
                    .update({ paused_reason: (e as Error).message })
                    .eq("id", 1);
                  break;
                }
                // For a single non-demo senior missing consent/active, keep processing other seniors
                continue;
              }
              if (status === 429) break;
            }
          }
        } finally {
          await sb.from("call_job_state").update({ locked_until: null }).eq("id", 1);
        }
        return Response.json({
          success: true,
          done,
          real_dispatched: realDispatched,
          demo_simulated: demoSimulated,
          blocked_quiet_hours: blockedQuietHours,
          madrid_hour: now.hour,
        });
      },
    },
  },
});
