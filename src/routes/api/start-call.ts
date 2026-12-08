import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { buildOutboundCallContext } from "@/lib/call-memory";
import type { Database } from "@/integrations/supabase/types";

const requestSchema = z.object({
  person_id: z.string().trim().uuid(),
});

const E164_PHONE_RE = /^\+[1-9]\d{6,14}$/;

export function normalizePhoneToE164(raw: string): string | null {
  const cleaned = raw.trim().replace(/[^\d+]/g, "");
  if (!cleaned) return null;
  let normalized: string;
  if (cleaned.startsWith("00")) {
    normalized = "+" + cleaned.slice(2).replace(/\+/g, "");
  } else if (cleaned.startsWith("+")) {
    normalized = "+" + cleaned.slice(1).replace(/\+/g, "");
  } else {
    const digitsOnly = cleaned.replace(/\+/g, "");
    normalized = digitsOnly.length === 9 ? "+34" + digitsOnly : "+" + digitsOnly;
  }
  return E164_PHONE_RE.test(normalized) ? normalized : null;
}

export const Route = createFileRoute("/api/start-call")({
  server: {
    handlers: {
      POST: async ({ request }) => {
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

        let json: unknown;
        try {
          json = await request.json();
        } catch {
          return Response.json({ error: "JSON inválido" }, { status: 400 });
        }

        const parsed = requestSchema.safeParse(json);
        if (!parsed.success) {
          return Response.json({ error: "person_id UUID es obligatorio" }, { status: 400 });
        }

        const personId = parsed.data.person_id;
        const { data: canCare, error: careErr } = await sb.rpc("can_care", {
          _sid: personId,
          _uid: userData.user.id,
        });
        if (careErr || !canCare) {
          return Response.json({ error: "Sin autorización para esta persona" }, { status: 403 });
        }

        // Prefer service-role when configured for verified senior reads,
        // otherwise fall back to the caller's already-verified RLS session client.
        const dataClient = process.env["SUPABASE_SERVICE_ROLE_KEY"]?.trim()
          ? (await import("@/integrations/supabase/client.server")).supabaseAdmin
          : sb;

        const [{ data: senior, error: seniorError }, { data: demoMember }] = await Promise.all([
          dataClient
            .from("seniors")
            .select("id, name, phone, age, neighborhood, is_demo, org_id, consent_revoked_at")
            .eq("id", personId)
            .maybeSingle(),
          sb.from("demo_members").select("user_id").eq("user_id", userData.user.id).maybeSingle(),
        ]);

        if (seniorError || !senior) {
          return Response.json({ error: "Persona no encontrada" }, { status: 404 });
        }

        if (senior.consent_revoked_at) {
          return Response.json(
            { error: "Consentimiento de llamadas revocado para esta persona" },
            { status: 403 },
          );
        }

        // Never place real billable PSTN / Make / ElevenLabs calls for public demo accounts or demo seniors
        if (senior.is_demo || demoMember) {
          return Response.json({
            ok: true,
            simulated: true,
            provider: "demo_sandbox",
            conversation_id: null,
            call_sid: null,
          });
        }

        // Scope community resources strictly to the senior's tenant organization
        const communityQuery = senior.org_id
          ? dataClient
              .from("community_resources")
              .select("name, category, neighborhood, schedule, active")
              .eq("active", true)
              .eq("is_demo", false)
              .eq("org_id", senior.org_id)
              .limit(20)
          : null;

        // Load approved caregiver relation, recent completed calls, care sheet, and tenant community resources
        const [{ data: link }, { data: recentCompleted }, { data: seniorCare }, communityResult] =
          await Promise.all([
            dataClient
              .from("person_links")
              .select("relation")
              .eq("senior_id", personId)
              .eq("user_id", userData.user.id)
              .eq("status", "approved")
              .maybeSingle(),
            dataClient
              .from("call_logs")
              .select("nivel_alerta, global_pct, motivo, created_at, report")
              .eq("person_id", personId)
              .eq("status", "completada")
              .order("created_at", { ascending: false })
              .limit(5),
            dataClient
              .from("senior_care")
              .select("key_contact_name, key_contact_phone, meds, appointments, birthday")
              .eq("senior_id", personId)
              .order("updated_at", { ascending: false })
              .limit(1)
              .maybeSingle(),
            communityQuery ?? Promise.resolve({ data: [] }),
          ]);

        const relationship = link?.relation || "Familiar";
        const outboundContext = buildOutboundCallContext({
          recentCompleted: recentCompleted ?? [],
          seniorCare: seniorCare ?? null,
          communityResources: communityResult.data ?? [],
          neighborhood: senior.neighborhood,
        });

        const rawPhone = normalizePhoneToE164(senior.phone || "");
        if (!rawPhone) {
          return Response.json(
            { error: "Teléfono no registrado o formato E.164 inválido" },
            { status: 400 },
          );
        }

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
          return Response.json({ error: "Servicio de telefonía no configurado" }, { status: 503 });
        }

        const tryDirectElevenLabs = async () => {
          const { startElevenLabsOutboundCall } = await getElModule();
          const elRes = await startElevenLabsOutboundCall(payload);
          if (!elRes.ok) {
            throw new Error(elRes.message || "Outbound telephony initiation failed");
          }
          if (elRes.conversation_id) {
            const firstName = senior.name.trim().split(/\s+/)[0] || "Persona";
            const { error: logErr } = await dataClient.from("call_logs").upsert(
              {
                conversation_id: elRes.conversation_id,
                call_sid: elRes.call_sid ?? null,
                person_id: senior.id,
                nombre: firstName,
                telefono_usuario: rawPhone,
                status: "llamando",
                llamada_inicio: new Date().toISOString(),
                is_simulated: false,
              },
              { onConflict: "conversation_id" },
            );
            if (logErr) {
              console.warn("[api/start-call] call_logs upsert warning:", logErr.message);
            }
          }
          return Response.json({
            ok: true,
            provider: "elevenlabs_direct",
            conversation_id: elRes.conversation_id,
            call_sid: elRes.call_sid,
          });
        };

        let attemptedElevenLabs = false;
        if (preferElevenLabsDirect && canUseElevenLabs) {
          attemptedElevenLabs = true;
          try {
            return await tryDirectElevenLabs();
          } catch (err) {
            console.error("[api/start-call] Direct telephony upstream error:", err);
            if (!makeUrl) {
              return Response.json(
                { error: "No se pudo iniciar la llamada en telefonía" },
                { status: 502 },
              );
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

              return Response.json({
                ok: true,
                provider: "make",
                conversation_id: makeData.conversation_id ?? null,
                call_sid: makeData.call_sid ?? null,
              });
            }

            const err = await makeRes.text().catch(() => "");
            console.error("[api/start-call] Make S1 upstream error:", makeRes.status, err);
          } catch (err) {
            console.error("[api/start-call] Make S1 connection error:", err);
          }
        }

        if (canUseElevenLabs && !attemptedElevenLabs) {
          try {
            return await tryDirectElevenLabs();
          } catch (err) {
            console.error("[api/start-call] Fallback telephony error:", err);
            return Response.json(
              { error: "No se pudo iniciar la llamada en telefonía" },
              { status: 502 },
            );
          }
        }

        return Response.json(
          { error: "No se pudo conectar con el servicio de telefonía" },
          { status: 502 },
        );
      },
    },
  },
});
