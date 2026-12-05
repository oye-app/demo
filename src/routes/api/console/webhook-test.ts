import dns from "node:dns/promises";
import https from "node:https";
import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { isPrivateOrReservedIp, signPayloadHmacSha256, validateWebhookTargetUrl } from "@/lib/console";

const bodySchema = z.object({
  targetUrl: z.string().trim().url(),
  payload: z.unknown(),
  secret: z.string().trim().min(4).max(128).optional().default("oye-b2b-sandbox-key"),
});

function pinnedHttpsPost(opts: {
  url: URL;
  pinnedIp: string;
  pinnedFamily: number;
  bodyText: string;
  headers: Record<string, string>;
}): Promise<{ status: number; statusText: string; body: string }> {
  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        protocol: "https:",
        hostname: opts.url.hostname.replace(/^\[|\]$/g, ""),
        port: opts.url.port ? Number(opts.url.port) : 443,
        path: `${opts.url.pathname}${opts.url.search}`,
        method: "POST",
        headers: {
          ...opts.headers,
          Host: opts.url.host,
          "Content-Length": Buffer.byteLength(opts.bodyText),
        },
        timeout: 5000,
        // Pin the DNS-validated IP address directly on the TCP socket (prevents DNS rebinding TOCTOU)
        lookup: (_hostname, _options, cb) => {
          cb(null, opts.pinnedIp, opts.pinnedFamily === 6 ? 6 : 4);
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        let total = 0;
        res.on("data", (chunk: Buffer) => {
          if (total < 1024) {
            chunks.push(chunk.subarray(0, 1024 - total));
            total += chunk.length;
          }
        });
        res.on("end", () => {
          resolve({
            status: res.statusCode ?? 0,
            statusText: res.statusMessage ?? "",
            body: Buffer.concat(chunks).toString("utf8").slice(0, 300),
          });
        });
      }
    );

    req.on("timeout", () => {
      req.destroy(new Error("Webhook timeout (5s)"));
    });
    req.on("error", reject);
    req.write(opts.bodyText);
    req.end();
  });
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

        const sb = createClient(supabaseUrl, publishableKey, {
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
          return Response.json({ error: "Solo operadores autorizados de la Consola NGO" }, { status: 403 });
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
            { status: 400 }
          );
        }

        const check = validateWebhookTargetUrl(parsed.data.targetUrl);
        if (!check.ok) {
          return Response.json({ error: check.reason }, { status: 400 });
        }

        const bodyText = JSON.stringify(parsed.data.payload);
        if (bodyText.length > 100_000) {
          return Response.json({ error: "Payload demasiado grande (máx 100KB)." }, { status: 400 });
        }

        const timestamp = String(Math.floor(Date.now() / 1000));
        const signature = await signPayloadHmacSha256(bodyText, parsed.data.secret);

        // Short-circuit public demo accounts BEFORE performing outbound DNS lookup or TCP connection
        if (isDemoScope) {
          return Response.json({
            ok: true,
            simulated: true,
            status: 200,
            statusText: "Demo Sandbox Simulated OK",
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
            return Response.json(
              { error: "El destino resuelve a una red privada o no pública (bloqueado por SSRF)." },
              { status: 400 }
            );
          }
          pinnedRecord = resolved[0]!;
        } catch {
          return Response.json({ error: "No se pudo resolver el dominio HTTPS destino." }, { status: 400 });
        }

        const t0 = Date.now();
        try {
          const upstream = await pinnedHttpsPost({
            url: check.url,
            pinnedIp: pinnedRecord.address,
            pinnedFamily: pinnedRecord.family,
            bodyText,
            headers: {
              "Content-Type": "application/json",
              "User-Agent": "OYE-Console-B2B-Webhook/1.0",
              "X-OYE-Signature": signature,
              "X-OYE-Timestamp": timestamp,
            },
          });
          const latencyMs = Date.now() - t0;
          return Response.json({
            ok: upstream.status >= 200 && upstream.status < 300,
            status: upstream.status,
            statusText: upstream.statusText,
            latencyMs,
            signature,
            timestamp,
            responsePreview: upstream.body,
          });
        } catch {
          return Response.json(
            {
              error: "Error de red al conectar con el webhook destino",
              latencyMs: Date.now() - t0,
              signature,
            },
            { status: 502 }
          );
        }
      },
    },
  },
});
