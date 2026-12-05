import { createFileRoute } from "@tanstack/react-router";
import { isPublicDemoEnabled } from "@/lib/demo-mode";

function isSupabaseConfigured(): boolean {
  const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  const url =
    (typeof process !== "undefined"
      ? process.env["SUPABASE_URL"] || process.env["VITE_SUPABASE_URL"]
      : undefined) || metaEnv?.["VITE_SUPABASE_URL"];
  const key =
    (typeof process !== "undefined"
      ? process.env["SUPABASE_PUBLISHABLE_KEY"] || process.env["VITE_SUPABASE_PUBLISHABLE_KEY"]
      : undefined) || metaEnv?.["VITE_SUPABASE_PUBLISHABLE_KEY"];

  return Boolean(url && url.trim() && key && key.trim());
}

export const Route = createFileRoute("/api/health")({
  server: {
    handlers: {
      GET: async () => {
        return Response.json(
          {
            ok: true,
            service: "oye-platform",
            version: "1.0.0",
            region: "eu",
            timestamp: new Date().toISOString(),
            checks: {
              supabase_configured: isSupabaseConfigured(),
              public_demo_enabled: isPublicDemoEnabled(),
            },
          },
          {
            status: 200,
            headers: {
              "Cache-Control": "no-store",
            },
          }
        );
      },
    },
  },
});
