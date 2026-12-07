import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { buildOutboundCallContext } from "@/lib/call-memory";
import type { Database } from "@/integrations/supabase/types";

const requestSchema = z.object({
  person_id: z.string().trim().uuid(),
});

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

        // Prefer service-role when configured so non-console callers still get neighborhood resources,
        // otherwise fall back to the caller's already-verified RLS session client (avoids 500 without service key).
        const dataClient = process.env["SUPABASE_SERVICE_ROLE_KEY"]?.trim()
          ? (await import("@/integrations/supabase/client.server")).supabaseAdmin
          : sb;

        // Load person details
        const { data: senior, error: seniorError } = await dataClient
          .from("seniors")
          .select("id, name, phone, age, neighborhood")
          .eq("id", personId)
          .maybeSingle();

        if (seniorError || !senior) {
          return Response.json({ error: "Persona no encontrada" }, { status: 404 });
        }

        // Load relation, recent completed calls, care sheet, and community resources in parallel
        const [
          { data: link },
          { data: recentCompleted },
          { data: seniorCare },
          { data: communityResources },
        ] = await Promise.all([
          dataClient
            .from("person_links")
            .select("relation")
            .eq("senior_id", personId)
            .limit(1)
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
          dataClient
            .from("community_resources")
            .select("name, category, neighborhood, schedule, active")
            .eq("active", true)
            .limit(20),
        ]);

        const relationship = link?.relation || "Familiar";
        const outboundContext = buildOutboundCallContext({
          recentCompleted: recentCompleted ?? [],
          seniorCare: seniorCare ?? null,
          communityResources: communityResources ?? [],
          neighborhood: senior.neighborhood,
        });

        // Format phone to E.164 without spaces
        let rawPhone = (senior.phone || "").replace(/[^\d+]/g, "");
        if (!rawPhone) {
          return Response.json({ error: "Teléfono no registrado" }, { status: 400 });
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

        const payload = {
          person_id: senior.id,
          name: senior.name,
          phone: rawPhone,
          age: senior.age ?? null,
          relationship,
          ...outboundContext,
        };

        const makeUrl = process.env["MAKE_START_CALL_URL"]?.trim();
        if (!makeUrl) {
          return Response.json(
            { error: "Servicio de telefonía no configurado (MAKE_START_CALL_URL)" },
            { status: 503 },
          );
        }

        try {
          const makeRes = await fetch(makeUrl, {
            method: "POST",
            signal: AbortSignal.timeout(10000),
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });

          if (!makeRes.ok) {
            const err = await makeRes.text().catch(() => "");
            console.error("[api/start-call] Make S1 upstream error:", makeRes.status, err);
            return Response.json(
              { error: "No se pudo iniciar la llamada en telefonía" },
              { status: 502 },
            );
          }

          const makeData = (await makeRes.json().catch(() => ({}))) as {
            ok?: boolean;
            conversation_id?: string;
            call_sid?: string;
          };

          return Response.json({
            ok: true,
            conversation_id: makeData.conversation_id ?? null,
            call_sid: makeData.call_sid ?? null,
          });
        } catch (err) {
          console.error("[api/start-call] Make S1 connection error:", err);
          return Response.json(
            { error: "No se pudo conectar con el servicio de telefonía" },
            { status: 500 },
          );
        }
      },
    },
  },
});
