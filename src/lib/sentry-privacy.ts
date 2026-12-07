import type * as Sentry from "@sentry/tanstackstart-react";
import type { Breadcrumb, ErrorEvent } from "@sentry/tanstackstart-react";

type SentryInitOptions = Parameters<typeof Sentry.init>[0];
type BeforeSendSpanCallback = NonNullable<SentryInitOptions["beforeSendSpan"]>;
type StreamedSpan = Parameters<BeforeSendSpanCallback>[0];

const SENSITIVE_KEY_RE =
  /(?:auth|cookie|token|secret|password|pwd|apikey|api_key|signature|phone|telefono|email|transcript|transcripcion|meds|medicacion|notes|notas|body|data|query_string|ip_address)/i;

const SENSITIVE_SPAN_ATTR_RE =
  /^(?:http\.request\.(?:body|header)|http\.response\.(?:body|header)|url\.query|user\.|db\.query\.parameter|gen_ai\.(?:input|output|prompt|completion))/i;

const TOKEN_QUERY_RE =
  /((?:^|[?&])(?:token|access_token|apikey|secret|code|password|pwd|phone)=)[^&#]*/gi;
const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const PHONE_RE = /(?:\+?\d[\d\s().-]{7,}\d)/g;
const IPV4_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/;

/** Read Sentry DSN from server or Vite public environment without hardcoding secrets. */
export function getSentryDsn(): string | undefined {
  const serverDsn =
    typeof process !== "undefined"
      ? (process.env["SENTRY_DSN"] ?? process.env["VITE_SENTRY_DSN"])
      : undefined;
  const clientDsn =
    typeof import.meta !== "undefined" && import.meta.env
      ? (import.meta.env["VITE_SENTRY_DSN"] as string | undefined)
      : undefined;
  const raw = (serverDsn ?? clientDsn ?? "").trim();
  return raw.length > 0 ? raw : undefined;
}

/** Resolve normalized runtime environment for Sentry tagging and test suppression. */
export function getSentryEnvironment(): "test" | "production" | "development" {
  const isVitest =
    (typeof process !== "undefined" &&
      (process.env["VITEST"] === "true" || process.env["NODE_ENV"] === "test")) ||
    (typeof import.meta !== "undefined" && import.meta.env && import.meta.env["MODE"] === "test");
  if (isVitest) return "test";

  const isProd =
    (typeof process !== "undefined" &&
      (process.env["VERCEL_ENV"] === "production" || process.env["NODE_ENV"] === "production")) ||
    (typeof import.meta !== "undefined" && import.meta.env && Boolean(import.meta.env["PROD"]));
  return isProd ? "production" : "development";
}

function scrubString(value: string): string {
  return value
    .replace(TOKEN_QUERY_RE, "$1[REDACTED]")
    .replace(EMAIL_RE, "[EMAIL_REDACTED]")
    .replace(PHONE_RE, (match) => (IPV4_RE.test(match.trim()) ? match : "[PHONE_REDACTED]"));
}

function scrubUnknown(value: unknown, depth = 0): unknown {
  if (depth > 4) return "[TRUNCATED]";
  if (typeof value === "string") return scrubString(value);
  if (Array.isArray(value)) return value.map((item) => scrubUnknown(item, depth + 1));
  if (value && typeof value === "object") {
    const cleanObj: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      cleanObj[k] = SENSITIVE_KEY_RE.test(k) ? "[REDACTED]" : scrubUnknown(v, depth + 1);
    }
    return cleanObj;
  }
  return value;
}

/** Scrub PII, console arguments, and fetch payloads from breadcrumbs before storage. */
export function sanitizeSentryBreadcrumb(breadcrumb: Breadcrumb): Breadcrumb | null {
  if (breadcrumb.category === "ui.click") {
    const cleanClick: Breadcrumb = { ...breadcrumb };
    if ("data" in cleanClick) delete cleanClick.data;
    if (typeof cleanClick.message === "string") {
      cleanClick.message = scrubString(cleanClick.message);
    }
    return cleanClick;
  }

  const next: Breadcrumb = { ...breadcrumb };
  if (typeof next.message === "string") {
    next.message = scrubString(next.message);
  }
  if (next.data && typeof next.data === "object") {
    const cleanData: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(next.data)) {
      if (k === "arguments" || SENSITIVE_KEY_RE.test(k) || k.toLowerCase().includes("header")) {
        cleanData[k] = "[REDACTED]";
      } else {
        cleanData[k] = scrubUnknown(v);
      }
    }
    next.data = cleanData;
  }
  return next;
}

/** Scrub RGPD Art. 9 PII, request bodies, headers, and query params from streamed Sentry v11 spans. */
export function sanitizeSentrySpan(span: StreamedSpan): StreamedSpan {
  const next: StreamedSpan = {
    ...span,
    name: scrubString(span.name),
    attributes: {},
  };

  if (span.attributes && typeof span.attributes === "object") {
    const cleanAttrs: Record<string, unknown> = {};
    for (const [k, attr] of Object.entries(span.attributes)) {
      if (SENSITIVE_SPAN_ATTR_RE.test(k) || SENSITIVE_KEY_RE.test(k)) {
        continue;
      }
      if (attr && typeof attr === "object" && "value" in attr) {
        const typedAttr = attr as { value: unknown; type: unknown };
        cleanAttrs[k] = { ...typedAttr, value: scrubUnknown(typedAttr.value) };
      } else {
        cleanAttrs[k] = scrubUnknown(attr);
      }
    }
    next.attributes = cleanAttrs as StreamedSpan["attributes"];
  }

  return next;
}

/** Strip RGPD Art. 9 PII, payloads, headers, exceptions, contexts, and breadcrumbs before ingest. */
export function sanitizeSentryEvent(event: ErrorEvent): ErrorEvent {
  const next: ErrorEvent = { ...event };

  if ("user" in next) {
    delete next.user;
  }

  if (typeof next.message === "string") {
    next.message = scrubString(next.message);
  }

  if (next.exception?.values) {
    next.exception = {
      ...next.exception,
      values: next.exception.values.map((ex) => ({
        ...ex,
        ...(typeof ex.value === "string" ? { value: scrubString(ex.value) } : {}),
        ...(ex.stacktrace?.frames
          ? {
              stacktrace: {
                ...ex.stacktrace,
                frames: ex.stacktrace.frames.map((frame) => {
                  const cleanFrame = { ...frame };
                  if ("vars" in cleanFrame) delete cleanFrame.vars;
                  return cleanFrame;
                }),
              },
            }
          : {}),
      })),
    };
  }

  if (next.request) {
    const req = { ...next.request };
    if ("cookies" in req) delete req.cookies;
    if ("data" in req) delete req.data;
    if (typeof req.url === "string") req.url = scrubString(req.url);
    if (typeof req.query_string === "string") {
      req.query_string = scrubString(req.query_string);
    } else if (req.query_string && typeof req.query_string === "object") {
      req.query_string = "[REDACTED]";
    }
    if (req.headers && typeof req.headers === "object") {
      const cleanHeaders: Record<string, string> = {};
      for (const [k, v] of Object.entries(req.headers)) {
        cleanHeaders[k] = SENSITIVE_KEY_RE.test(k) ? "[REDACTED]" : scrubString(String(v));
      }
      req.headers = cleanHeaders;
    }
    next.request = req;
  }

  if (next.extra) {
    next.extra = scrubUnknown(next.extra) as Record<string, unknown>;
  }

  if (next.contexts) {
    next.contexts = scrubUnknown(next.contexts) as NonNullable<ErrorEvent["contexts"]>;
  }

  if (next.tags) {
    next.tags = scrubUnknown(next.tags) as NonNullable<ErrorEvent["tags"]>;
  }

  if (Array.isArray(next.breadcrumbs)) {
    next.breadcrumbs = next.breadcrumbs
      .map((crumb) => sanitizeSentryBreadcrumb(crumb))
      .filter((c): c is Breadcrumb => c !== null);
  }

  return next;
}

/** Build Sentry v11 initialization options with full RGPD dataCollection lock-down, or null when disabled. */
export function buildSentryInitOptions(
  overrides: { dsn?: string | undefined; environment?: "test" | "production" | "development" } = {},
): SentryInitOptions | null {
  const dsn = overrides.dsn ?? getSentryDsn();
  const environment = overrides.environment ?? getSentryEnvironment();
  if (!dsn || environment === "test") return null;

  return {
    dsn,
    environment,
    tracesSampleRate: environment === "production" ? 0.2 : 1.0,
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      graphQL: { document: false, variables: false },
      genAI: { inputs: false, outputs: false },
      mcp: { inputs: false, outputs: false },
      databaseQueryData: false,
      queues: false,
      stackFrameVariables: false,
    },
    beforeSend: sanitizeSentryEvent,
    beforeSendSpan: sanitizeSentrySpan,
    beforeBreadcrumb: sanitizeSentryBreadcrumb,
  };
}
