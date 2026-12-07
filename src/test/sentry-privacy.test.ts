import { describe, expect, it } from "vitest";
import type { Breadcrumb, ErrorEvent } from "@sentry/tanstackstart-react";
import {
  buildSentryInitOptions,
  getSentryEnvironment,
  sanitizeSentryBreadcrumb,
  sanitizeSentryEvent,
  sanitizeSentrySpan,
} from "@/lib/sentry-privacy";

describe("Sentry RGPD Art. 9 Privacy Scrubbing", () => {
  it("suppresses live Sentry initialization inside Vitest and locks down dataCollection in production", () => {
    expect(getSentryEnvironment()).toBe("test");
    expect(buildSentryInitOptions()).toBeNull();

    const prodOpts = buildSentryInitOptions({
      dsn: "https://public@o1.ingest.de.sentry.io/1",
      environment: "production",
    });
    expect(prodOpts?.dataCollection).toEqual({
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
    });
  });

  it("strips user identity, exception vars, nested extras, cookies, headers, emails, and phones (preserving IPv4 localhost)", () => {
    const rawEvent = {
      event_id: "test-event-1",
      message: "Error llamando a +34611223344 desde http://127.0.0.1:4321/",
      user: {
        id: "user-123",
        email: "familia@demo.oye.app",
        ip_address: "192.0.2.10",
      },
      exception: {
        values: [
          {
            type: "Error",
            value: "Fallo para familia@demo.oye.app (+34 611 22 33 44)",
            stacktrace: {
              frames: [{ filename: "test.ts", vars: { phone: "+34611223344" } }],
            },
          },
        ],
      },
      extra: {
        seniorPhone: "+34611223344",
        nested: ["Correo familia@demo.oye.app"],
      },
      contexts: {
        trace: {
          trace_id: "abc",
          data: { phone: "+34611223344" },
        },
      },
      request: {
        url: "https://demo-pi-rose-73.vercel.app/api/start-call?token=secret123&phone=+34611223344",
        query_string: "code=abc&apikey=xyz",
        cookies: { sb_access: "secret-cookie" },
        data: { transcript: "Carmen tiene dolor de pecho", phone: "+34611223344" },
        headers: {
          authorization: "Bearer jwt-token-123",
          "x-webhook-secret": "hmac-secret",
          "user-agent": "Mozilla/5.0",
        },
      },
      breadcrumbs: [
        {
          category: "console",
          message: "Called Carmen +34611223344 (familia@demo.oye.app)",
          data: {
            arguments: ["secret transcript", "+34611223344"],
            body: "sensitive medical payload",
            url: "https://example.com/?token=abcd",
          },
        },
      ],
    } as unknown as ErrorEvent;

    const clean = sanitizeSentryEvent(rawEvent);

    expect(clean.user).toBeUndefined();
    expect(clean.message).toContain("[PHONE_REDACTED]");
    expect(clean.message).toContain("http://127.0.0.1:4321/");
    expect(clean.exception?.values?.[0]?.value).toBe(
      "Fallo para [EMAIL_REDACTED] ([PHONE_REDACTED])",
    );
    expect(clean.exception?.values?.[0]?.stacktrace?.frames?.[0]?.vars).toBeUndefined();
    expect((clean.extra as Record<string, unknown>)["seniorPhone"]).toBe("[REDACTED]");
    expect((clean.extra as Record<string, unknown[]>)["nested"]?.[0]).toBe(
      "Correo [EMAIL_REDACTED]",
    );
    expect(clean.request?.cookies).toBeUndefined();
    expect(clean.request?.data).toBeUndefined();
    expect(clean.request?.headers?.["authorization"]).toBe("[REDACTED]");
    expect(clean.request?.headers?.["x-webhook-secret"]).toBe("[REDACTED]");
    expect(clean.request?.headers?.["user-agent"]).toBe("Mozilla/5.0");
    expect(clean.request?.url).toContain("token=[REDACTED]");
    expect(clean.request?.url).toContain("phone=[REDACTED]");
    expect(clean.request?.query_string).toContain("code=[REDACTED]");
    expect(clean.breadcrumbs?.[0]?.message).toContain("[PHONE_REDACTED]");
    expect(clean.breadcrumbs?.[0]?.message).toContain("[EMAIL_REDACTED]");
    expect(clean.breadcrumbs?.[0]?.data?.["arguments"]).toBe("[REDACTED]");
    expect(clean.breadcrumbs?.[0]?.data?.["body"]).toBe("[REDACTED]");
    expect(clean.breadcrumbs?.[0]?.data?.["url"]).toContain("token=[REDACTED]");

    const uiClick = sanitizeSentryBreadcrumb({
      category: "ui.click",
      message: "button#llamar[aria-label='Llamar a Carmen (+34611223344)']",
      data: { node: "secret" },
    } as Breadcrumb);
    expect(uiClick?.data).toBeUndefined();
    expect(uiClick?.message).toContain("[PHONE_REDACTED]");
  });

  it("strips sensitive body, header, query, user, and AI attributes from streamed Sentry spans", () => {
    const dirtySpan = {
      trace_id: "trace-1",
      span_id: "span-1",
      name: "POST /api/start-call?token=abc",
      start_timestamp: 1000,
      status: "ok" as const,
      is_segment: true,
      attributes: {
        "http.method": { value: "POST", type: "string" },
        "http.request.body.data": { value: { transcript: "Dolor torácico" }, type: "string" },
        "http.request.header.cookie": { value: "sb=secret", type: "string" },
        "url.query": { value: "token=abc", type: "string" },
        "user.email": { value: "familia@demo.oye.app", type: "string" },
        "gen_ai.input.messages": { value: "Paciente Carmen", type: "string" },
        "url.full": {
          value: "https://demo-pi-rose-73.vercel.app/api/start-call?token=abc",
          type: "string",
        },
      },
    };

    const cleanSpan = sanitizeSentrySpan(dirtySpan as never);
    expect(cleanSpan.name).toBe("POST /api/start-call?token=[REDACTED]");
    expect(cleanSpan.attributes["http.request.body.data"]).toBeUndefined();
    expect(cleanSpan.attributes["http.request.header.cookie"]).toBeUndefined();
    expect(cleanSpan.attributes["url.query"]).toBeUndefined();
    expect(cleanSpan.attributes["user.email"]).toBeUndefined();
    expect(cleanSpan.attributes["gen_ai.input.messages"]).toBeUndefined();
    expect((cleanSpan.attributes["url.full"] as { value: string }).value).toBe(
      "https://demo-pi-rose-73.vercel.app/api/start-call?token=[REDACTED]",
    );
  });
});
