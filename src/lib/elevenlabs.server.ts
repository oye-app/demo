import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";

export const DEFAULT_OYE_AGENT_ID = "agent_4201m54gasp6fq2sh0ar3endww5m";
export const DEFAULT_OYE_PHONE_NUMBER_ID = "phnum_8601m5513kqqe0a94d58jtyn2bzd";
const E164_PHONE_RE = /^\+[1-9]\d{6,14}$/;
const ALLOWED_LOCAL_ENV_KEYS = new Set([
  "ELEVENLABS_API_KEY",
  "ELEVENLABS_AGENT_ID",
  "ELEVENLABS_PHONE_NUMBER_ID",
  "ELEVENLABS_RECORDING_ENABLED",
]);

export type OutboundCallPayload = {
  person_id: string;
  name: string;
  phone: string;
  age: number | null;
  relationship: string;
  last_call_memory: string;
  last_alert_level: string;
  life_memories: string;
  pending_followups: string;
  neighborhood_plan: string;
  clinical_focus_mode: string;
  medications: string;
  appointments: string;
  birthday: string;
  key_contact: string;
  green_streak: number;
  call_mode_hint: string;
};

export type ElevenLabsTwilioOutboundClient = {
  conversationalAi: {
    twilio: {
      outboundCall: (
        request: {
          agentId: string;
          agentPhoneNumberId: string;
          toNumber: string;
          callRecordingEnabled?: boolean;
          conversationInitiationClientData?: {
            dynamicVariables?: Record<string, unknown>;
          };
        },
        requestOptions?: {
          timeoutInSeconds?: number;
          maxRetries?: number;
        },
      ) => Promise<{
        success: boolean;
        message: string;
        conversationId?: string;
        callSid?: string;
      }>;
    };
  };
};

let envLocalLoaded = false;

function isBrowserRuntime(): boolean {
  return (
    typeof window !== "undefined" && (typeof process === "undefined" || !process.versions?.node)
  );
}

function stripMatchingOuterQuotes(value: string): string {
  if (
    value.length >= 2 &&
    ((value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'")))
  ) {
    return value.slice(1, -1);
  }
  return value;
}

/**
 * Loads allowlisted ELEVENLABS_* env vars from .env.local in local Node runtimes when not injected
 * by the platform environment. Skipped in browser and under Vitest test isolation.
 */
function ensureLocalEnvLoaded(): void {
  if (isBrowserRuntime() || envLocalLoaded || process.env["VITEST"] === "true") {
    return;
  }
  envLocalLoaded = true;
  try {
    const envLocalPath = resolve(process.cwd(), ".env.local");
    if (!existsSync(envLocalPath)) return;
    const raw = readFileSync(envLocalPath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      if (!ALLOWED_LOCAL_ENV_KEYS.has(key)) continue;
      if (!process.env[key]?.trim()) {
        const val = stripMatchingOuterQuotes(trimmed.slice(eq + 1).trim());
        if (val) process.env[key] = val;
      }
    }
  } catch {
    // Best-effort local fallback; production relies on platform env vars.
  }
}

export function isElevenLabsConfigured(): boolean {
  if (isBrowserRuntime()) return false;
  ensureLocalEnvLoaded();
  return Boolean(process.env["ELEVENLABS_API_KEY"]?.trim());
}

export function getElevenLabsClient(): ElevenLabsClient {
  if (isBrowserRuntime()) {
    throw new Error("ElevenLabsClient must only be instantiated on the server");
  }
  ensureLocalEnvLoaded();
  const apiKey = process.env["ELEVENLABS_API_KEY"]?.trim();
  if (!apiKey) {
    throw new Error("ELEVENLABS_API_KEY is not configured");
  }
  return new ElevenLabsClient({ apiKey, timeoutInSeconds: 10, maxRetries: 0 });
}

function sanitizeVar(value: unknown, maxLen = 400): string {
  return String(value ?? "")
    .replace(/\p{Cc}+/gu, " ")
    .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, "")
    .replace(/[<>]/g, "")
    .replace(/\{\{|\}\}/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

/**
 * Normalizes OYE longitudinal memory & clinical context into ElevenLabs dynamic variables,
 * ensuring `name` and `full_name` are always populated safely without blank greetings.
 */
export function buildElevenLabsDynamicVariables(
  payload: OutboundCallPayload,
): Record<string, string | number> {
  const safeName = sanitizeVar(payload.name, 100) || "usted";
  return {
    person_id: sanitizeVar(payload.person_id, 64),
    name: safeName,
    full_name: safeName,
    phone: sanitizeVar(payload.phone, 32),
    age: payload.age !== null && Number.isFinite(payload.age) ? String(payload.age) : "",
    relationship: sanitizeVar(payload.relationship, 60) || "Familiar",
    last_call_memory: sanitizeVar(payload.last_call_memory, 420),
    last_alert_level: sanitizeVar(payload.last_alert_level, 20) || "VERDE",
    life_memories: sanitizeVar(payload.life_memories, 420),
    pending_followups: sanitizeVar(payload.pending_followups, 300),
    neighborhood_plan: sanitizeVar(payload.neighborhood_plan, 240),
    clinical_focus_mode: sanitizeVar(payload.clinical_focus_mode, 60) || "celebrar_vinculo",
    medications: sanitizeVar(payload.medications, 200) || "No especificadas",
    appointments: sanitizeVar(payload.appointments, 200) || "Sin citas registradas",
    birthday: sanitizeVar(payload.birthday, 60),
    key_contact: sanitizeVar(payload.key_contact, 160),
    green_streak: Number.isFinite(payload.green_streak)
      ? Math.max(0, Math.round(payload.green_streak))
      : 0,
    call_mode_hint: sanitizeVar(payload.call_mode_hint, 60) || "seguimiento_cercano_3min",
  };
}

/**
 * Initiates an outbound check-in call directly via ElevenLabs ConvAI Twilio integration,
 * with strict E.164 phone validation, 10s timeout, zero automatic retries, and recording off by default.
 */
export async function startElevenLabsOutboundCall(
  payload: OutboundCallPayload,
  options?: {
    client?: ElevenLabsTwilioOutboundClient;
    agentId?: string;
    agentPhoneNumberId?: string;
    callRecordingEnabled?: boolean;
  },
): Promise<{
  ok: boolean;
  message: string;
  conversation_id: string | null;
  call_sid: string | null;
}> {
  if (isBrowserRuntime()) {
    throw new Error("startElevenLabsOutboundCall must only run on the server");
  }
  ensureLocalEnvLoaded();

  const normalizedPhone = sanitizeVar(payload.phone, 32);
  if (!E164_PHONE_RE.test(normalizedPhone)) {
    throw new Error("Teléfono destino E.164 inválido");
  }

  const client = options?.client ?? getElevenLabsClient();
  const agentId =
    options?.agentId || process.env["ELEVENLABS_AGENT_ID"]?.trim() || DEFAULT_OYE_AGENT_ID;
  const agentPhoneNumberId =
    options?.agentPhoneNumberId ||
    process.env["ELEVENLABS_PHONE_NUMBER_ID"]?.trim() ||
    DEFAULT_OYE_PHONE_NUMBER_ID;
  const callRecordingEnabled =
    options?.callRecordingEnabled ?? process.env["ELEVENLABS_RECORDING_ENABLED"] === "true";

  const dynamicVariables = buildElevenLabsDynamicVariables({
    ...payload,
    phone: normalizedPhone,
  });

  const response = await client.conversationalAi.twilio.outboundCall(
    {
      agentId,
      agentPhoneNumberId,
      toNumber: normalizedPhone,
      callRecordingEnabled,
      conversationInitiationClientData: {
        dynamicVariables,
      },
    },
    { timeoutInSeconds: 10, maxRetries: 0 },
  );

  return {
    ok: Boolean(response.success),
    message: response.message || "",
    conversation_id: response.conversationId ?? null,
    call_sid: response.callSid ?? null,
  };
}

const SAFE_CONVERSATION_ID_RE = /^[A-Za-z0-9_-]{4,120}$/;

export type ElevenLabsConversationSnapshot = {
  status: string;
  transcript: Array<Record<string, unknown>>;
  durationSec: number;
  terminationReason: string | null;
  personId: string | null;
  externalNumber: string | null;
};

/**
 * Reads a live or completed ElevenLabs ConvAI conversation directly on the server
 * to reconcile UI call_logs state independently of third-party webhook delivery.
 */
export async function getElevenLabsConversation(
  conversationId: string,
): Promise<ElevenLabsConversationSnapshot | null> {
  if (isBrowserRuntime()) {
    throw new Error("getElevenLabsConversation must only run on the server");
  }
  ensureLocalEnvLoaded();
  const apiKey = process.env["ELEVENLABS_API_KEY"]?.trim();
  const cleanId = conversationId.trim();
  if (!apiKey || !SAFE_CONVERSATION_ID_RE.test(cleanId)) return null;

  try {
    const res = await fetch(
      `https://api.elevenlabs.io/v1/convai/conversations/${encodeURIComponent(cleanId)}`,
      {
        headers: { "xi-api-key": apiKey },
        redirect: "error",
        signal: AbortSignal.timeout(8000),
      },
    );
    if (res.status === 404) {
      return {
        status: "not_found",
        transcript: [],
        durationSec: 0,
        terminationReason: null,
        personId: null,
        externalNumber: null,
      };
    }
    if (!res.ok) return null;
    const data = (await res.json()) as {
      status?: string;
      transcript?: Array<Record<string, unknown>>;
      conversation_initiation_client_data?: {
        dynamic_variables?: Record<string, unknown>;
      };
      metadata?: {
        call_duration_secs?: number;
        termination_reason?: string;
        phone_call?: {
          external_number?: string;
        };
      };
    };
    const cleanStatus = typeof data.status === "string" ? data.status.trim() : "";
    if (!cleanStatus) return null;
    const dyn = data.conversation_initiation_client_data?.dynamic_variables;
    const rawPersonId = typeof dyn?.["person_id"] === "string" ? dyn["person_id"].trim() : "";
    const rawExternal =
      typeof data.metadata?.phone_call?.external_number === "string"
        ? data.metadata.phone_call.external_number
        : typeof dyn?.["system__called_number"] === "string"
          ? dyn["system__called_number"]
          : typeof dyn?.["phone"] === "string"
            ? dyn["phone"]
            : "";
    return {
      status: cleanStatus,
      transcript: Array.isArray(data.transcript) ? data.transcript : [],
      durationSec:
        typeof data.metadata?.call_duration_secs === "number" &&
        Number.isFinite(data.metadata.call_duration_secs)
          ? Math.max(0, Math.round(data.metadata.call_duration_secs))
          : 0,
      terminationReason:
        typeof data.metadata?.termination_reason === "string"
          ? data.metadata.termination_reason
          : null,
      personId: rawPersonId || null,
      externalNumber: rawExternal.trim() || null,
    };
  } catch {
    return null;
  }
}
