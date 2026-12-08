import dns from "node:dns/promises";
import { createFileRoute } from "@tanstack/react-router";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import {
  isPrivateOrReservedIp,
  signPayloadHmacSha256,
  validateWebhookTargetUrl,
} from "@/lib/console";

const WEBHOOK_EVENT_TYPES = [
  "oye.test.ping",
  "oye.triage.completed",
  "oye.mid_call_emergency",
  "oye.fhir.bundle",
] as const;

const bodySchema = z.object({
  targetUrl: z.string().trim().url(),
  payload: z.unknown().refine((val) => val !== undefined, {
    message: "payload es obligatorio",
  }),
  secret: z.string().trim().min(4).max(128).optional().default("oye-b2b-sandbox-key"),
  event_type: z.enum(WEBHOOK_EVENT_TYPES).optional().default("oye.test.ping"),
});

function sanitizeAuditTargetUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    return `${parsed.origin}${parsed.pathname}`.slice(0, 400);
  } catch {
    return rawUrl.slice(0, 200);
  }
}

async function recordWebhookDeliveryAudit(
  userClient: SupabaseClient<Database>,
  params: {
    eventType: string;
    targetUrl: string;
    statusCode?: number;
    latencyMs: number;
    ok: boolean;
    errorMessage?: string;
    signaturePrefix: string;
  },
): Promise<void> {
  try {
    const { error } = await userClient.rpc("console_record_webhook_delivery", {
      _event_type: params.eventType,
      _target_url: params.targetUrl,
      ...(typeof params.statusCode === "number" ? { _status_code: params.statusCode } : {}),
      _latency_ms: Math.max(0, Math.round(params.latencyMs)),
      _ok: params.ok,
      _error_message: (params.errorMessage ?? "").slice(0, 300),
      _signature_prefix: params.signaturePrefix.slice(0, 18),
    });
    if (error) {
      console.warn("[api/console/webhook-test] Audit RPC failed:", error.message);
    }
  } catch (err) {
    console.warn("[api/console/webhook-test] Audit RPC exception:", err);
  }
}

export const Route = createFileRoute("/api/console/webhook-test")({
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

        const { data: isOp, error: opErr } = await sb.rpc("is_console_operator");
        if (opErr || !isOp) {
          return Response.json(
            { error: "Solo operadores autorizados de la Consola NGO" },
            { status: 403 },
          );
        }

        const { data: isDemoScope } = await sb.rpc("operator_is_demo_scope");

        let json: unknown;
        try {
          json = await request.json();
        } catch {
          return Response.json({ error: "Body JSON inválido" }, { status: 400 });
        }

        const parsed = bodySchema.safeParse(json);
        if (!parsed.success) {
          return Response.json(
            { error: "Parámetros inválidos", issues: parsed.error.issues },
            { status: 400 },
          );
        }

        const bodyText = JSON.stringify(parsed.data.payload);
        if (typeof bodyText !== "string") {
          return Response.json({ error: "payload JSON no serializable" }, { status: 400 });
        }
        if (bodyText.length > 100_000) {
          return Response.json({ error: "Payload demasiado grande (máx 100KB)." }, { status: 400 });
        }

        const timestamp = String(Math.floor(Date.now() / 1000));
        const signature = await signPayloadHmacSha256(bodyText, parsed.data.secret);
        const eventType = parsed.data.event_type;

        const check = validateWebhookTargetUrl(parsed.data.targetUrl);
        if (!check.ok) {
          await recordWebhookDeliveryAudit(sb, {
            eventType,
            targetUrl: sanitizeAuditTargetUrl(parsed.data.targetUrl),
            latencyMs: 0,
            ok: false,
            errorMessage: check.reason,
            signaturePrefix: signature.slice(0, 18),
          });
          return Response.json({ error: check.reason }, { status: 400 });
        }

        const targetOriginPath = check.url.origin + check.url.pathname;

        // Short-circuit public demo accounts BEFORE performing outbound DNS lookup or TCP connection
        if (isDemoScope) {
          await recordWebhookDeliveryAudit(sb, {
            eventType,
            targetUrl: targetOriginPath,
            statusCode: 200,
            latencyMs: 12,
            ok: true,
            errorMessage: "",
            signaturePrefix: signature.slice(0, 18),
          });
          return Response.json({
            ok: true,
            simulated: true,
            event_type: eventType,
            status: 200,
            statusText: "Demo Sandbox Simulated OK",
            attempts: 1,
            latencyMs: 12,
            signature,
            timestamp,
            responsePreview:
              "Simulación verificada sin DNS ni tráfico HTTP externo desde cuenta de demostración pública.",
          });
        }

        // Resolve DNS on server and pin validated IP directly to prevent DNS rebinding TOCTOU SSRF
        const hostname = check.url.hostname.replace(/^\[|\]$/g, "");
        let pinnedRecord: { address: string; family: number };
        try {
          const resolved = await dns.lookup(hostname, { all: true });
          if (!resolved.length || resolved.some((r) => isPrivateOrReservedIp(r.address))) {
            await recordWebhookDeliveryAudit(sb, {
              eventType,
              targetUrl: targetOriginPath,
              latencyMs: 0,
              ok: false,
              errorMessage: "SSRF blocked private/reserved DNS target",
              signaturePrefix: signature.slice(0, 18),
            });
            return Response.json(
              { error: "El destino resuelve a una red privada o no pública (bloqueado por SSRF)." },
              { status: 400 },
            );
          }
          pinnedRecord = resolved[0]!;
        } catch {
          await recordWebhookDeliveryAudit(sb, {
            eventType,
            targetUrl: targetOriginPath,
            latencyMs: 0,
            ok: false,
            errorMessage: "DNS resolution failed",
            signaturePrefix: signature.slice(0, 18),
          });
          return Response.json(
            { error: "No se pudo resolver el dominio HTTPS destino." },
            { status: 400 },
          );
        }

        const { deliverWithExponentialBackoff, pinnedHttpsPost } =
          await import("@/lib/webhook-delivery.server");
        const t0 = Date.now();
        try {
          const upstream = await deliverWithExponentialBackoff(
            () =>
              pinnedHttpsPost({
                url: check.url,
                pinnedIp: pinnedRecord.address,
                pinnedFamily: pinnedRecord.family,
                bodyText,
                maxDurationMs: 2500,
                headers: {
                  "Content-Type": "application/json",
                  "User-Agent": "OYE-Console-B2B-Webhook/1.0",
                  "X-OYE-Signature": signature,
                  "X-OYE-Timestamp": timestamp,
                },
              }),
            { maxAttempts: 3, baseDelayMs: 250, budgetMs: 8000 },
          );
          const latencyMs = Date.now() - t0;
          const ok = upstream.ok;
          await recordWebhookDeliveryAudit(sb, {
            eventType,
            targetUrl: targetOriginPath,
            statusCode: upstream.status,
            latencyMs,
            ok,
            errorMessage: ok ? "" : upstream.statusText || `HTTP ${upstream.status}`,
            signaturePrefix: signature.slice(0, 18),
          });
          return Response.json({
            ok,
            event_type: eventType,
            status: upstream.status,
            statusText: upstream.statusText,
            attempts: upstream.attempts,
            latencyMs,
            signature,
            timestamp,
            responsePreview: upstream.body,
          });
        } catch (err) {
          const latencyMs = Date.now() - t0;
          const errorMessage =
            err instanceof Error && err.message.startsWith("Webhook timeout")
              ? err.message
              : "Error de red al conectar con el webhook destino";
          await recordWebhookDeliveryAudit(sb, {
            eventType,
            targetUrl: targetOriginPath,
            latencyMs,
            ok: false,
            errorMessage,
            signaturePrefix: signature.slice(0, 18),
          });
          return Response.json(
            {
              error: "Error de red al conectar con el webhook destino",
              latencyMs,
              signature,
            },
            { status: 502 },
          );
        }
      },
    },
  },
});
