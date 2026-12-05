/**
 * Controls whether one-click public demo credentials and seeding endpoints are exposed.
 * Defaults to enabled for the public sandbox showcase unless explicitly turned off
 * via `VITE_ENABLE_PUBLIC_DEMO=false` (or `0`) in dedicated B2B production deployments.
 */
export function isPublicDemoFlagEnabled(raw?: string): boolean {
  if (raw === undefined || raw === null) return true;
  const normalized = raw.trim().toLowerCase();
  if (!normalized) return true;
  return !["false", "0", "off", "no"].includes(normalized);
}

export function isPublicDemoEnabled(): boolean {
  const clientEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  const raw = clientEnv?.["VITE_ENABLE_PUBLIC_DEMO"] ?? (typeof process !== "undefined" ? process.env["VITE_ENABLE_PUBLIC_DEMO"] : undefined);
  return isPublicDemoFlagEnabled(raw);
}
