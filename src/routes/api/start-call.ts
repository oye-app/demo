import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  initiateSeniorOutboundCall,
  normalizePhoneToE164,
  OutboundCallError,
} from "@/lib/outbound-call.server";
import type { Database } from "@/integrations/supabase/types";

export { normalizePhoneToE164 };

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

        const dataClient = process.env["SUPABASE_SERVICE_ROLE_KEY"]?.trim()
          ? (await import("@/integrations/supabase/client.server")).supabaseAdmin
          : sb;

        try {
          const result = await initiateSeniorOutboundCall({
            dataClient,
            seniorId: personId,
            actorUserId: userData.user.id,
          });
          return Response.json(result);
        } catch (err) {
          if (err instanceof OutboundCallError) {
            return Response.json({ error: err.message }, { status: err.status });
          }
          console.error("[api/start-call] Unexpected error:", err);
          return Response.json(
            { error: "No se pudo conectar con el servicio de telefonía" },
            { status: 502 },
          );
        }
      },
    },
  },
});
