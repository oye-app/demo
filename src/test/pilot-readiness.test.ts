import { describe, expect, it, vi, beforeEach } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { isValidE164Phone, normalizePhoneToE164 } from "@/lib/phone";
import { parseSeniorCsv } from "@/lib/console";
import {
  getMadridClock,
  initiateSeniorOutboundCall,
  OutboundCallError,
} from "@/lib/outbound-call.server";

const mockStartElevenLabs = vi.fn();
const mockSupabaseClient = {
  auth: { getUser: vi.fn() },
  rpc: vi.fn(),
  from: vi.fn(),
};

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => mockSupabaseClient,
}));

vi.mock("@/lib/elevenlabs.server", () => ({
  isElevenLabsConfigured: () => true,
  startElevenLabsOutboundCall: (...args: unknown[]) => mockStartElevenLabs(...args),
  getElevenLabsClient: () => ({
    conversationalAi: {
      phoneNumbers: {
        list: async () => [{ phoneNumberId: "phnum_test", phoneNumber: "+34910000000" }],
      },
    },
  }),
  DEFAULT_OYE_AGENT_ID: "agent_test",
  DEFAULT_OYE_PHONE_NUMBER_ID: "phnum_test",
}));

function buildMockSupabase(opts: {
  senior?: Record<string, unknown> | null;
  isDemoMember?: boolean;
  calls?: Record<string, unknown>[];
  care?: Record<string, unknown> | null;
  resources?: Record<string, unknown>[];
  upsertSpy?: ReturnType<typeof vi.fn>;
}) {
  const upsertSpy = opts.upsertSpy ?? vi.fn().mockResolvedValue({ error: null });
  return {
    from: (table: string) => {
      if (table === "seniors") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: opts.senior ?? null,
                error: opts.senior ? null : { message: "not found" },
              }),
            }),
          }),
        };
      }
      if (table === "demo_members") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: opts.isDemoMember ? { user_id: "u1" } : null,
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === "person_links") {
        const chain = {
          eq: () => chain,
          order: () => chain,
          limit: () => chain,
          maybeSingle: async () => ({ data: { relation: "Hija" }, error: null }),
        };
        return { select: () => chain };
      }
      if (table === "call_logs") {
        const chain = {
          eq: () => chain,
          order: () => chain,
          limit: async () => ({ data: opts.calls ?? [], error: null }),
          maybeSingle: async () => ({ data: null, error: null }),
        };
        return {
          select: () => chain,
          upsert: upsertSpy,
        };
      }
      if (table === "senior_care") {
        return {
          select: () => ({
            eq: () => ({
              order: () => ({
                limit: () => ({
                  maybeSingle: async () => ({ data: opts.care ?? null, error: null }),
                }),
              }),
            }),
          }),
        };
      }
      if (table === "community_resources") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                eq: () => ({
                  limit: async () => ({ data: opts.resources ?? [], error: null }),
                }),
              }),
            }),
          }),
        };
      }
      return {};
    },
  } as never;
}

describe("Pilot Readiness: Phone, Madrid Clock, Outbound Guards & CSV", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env["ELEVENLABS_DIRECT_CALL"] = "true";
    delete process.env["MAKE_START_CALL_URL"];
  });

  it("validates and normalizes E.164 Spanish and international phones", () => {
    expect(normalizePhoneToE164("612 345 678")).toBe("+34612345678");
    expect(normalizePhoneToE164("0034 912345678")).toBe("+34912345678");
    expect(normalizePhoneToE164("+34612345678")).toBe("+34612345678");
    expect(normalizePhoneToE164("abc")).toBeNull();
    expect(isValidE164Phone("+34612345678")).toBe(true);
    expect(isValidE164Phone("612345678")).toBe(false);
  });

  it("normalizes phone numbers inside parseSeniorCsv and flags invalid phones", () => {
    const { rows, warnings } = parseSeniorCsv(
      "nombre;edad;telefono;barrio\nCarmen Pérez;84;612 345 678;Chamberí\nAntonio Ruiz;80;123;Retiro",
    );
    expect(rows).toHaveLength(2);
    expect(rows[0]?.phone).toBe("+34612345678");
    expect(rows[1]?.phone).toBe("123");
    expect(warnings.some((w) => w.includes("Antonio Ruiz") && w.includes("E.164"))).toBe(true);
  });

  it("computes Madrid quiet hours accurately around 22:00-07:59 boundary", () => {
    // 2026-01-15 in winter (UTC+1): 20:59 UTC = 21:59 Madrid (active), 21:00 UTC = 22:00 Madrid (quiet)
    const activeEvening = getMadridClock(new Date("2026-01-15T20:59:00Z"));
    expect(activeEvening.hour).toBe(21);
    expect(activeEvening.isQuietHours).toBe(false);

    const quietNight = getMadridClock(new Date("2026-01-15T21:00:00Z"));
    expect(quietNight.hour).toBe(22);
    expect(quietNight.isQuietHours).toBe(true);

    const quietEarly = getMadridClock(new Date("2026-01-15T06:59:00Z"));
    expect(quietEarly.hour).toBe(7);
    expect(quietEarly.isQuietHours).toBe(true);

    const activeMorning = getMadridClock(new Date("2026-01-15T07:00:00Z"));
    expect(activeMorning.hour).toBe(8);
    expect(activeMorning.isQuietHours).toBe(false);
  });

  it("blocks real calls when RGPD consent is revoked or missing timestamp when required", async () => {
    const sbRevoked = buildMockSupabase({
      senior: {
        id: "s1",
        name: "Carmen",
        phone: "+34612345678",
        age: 84,
        neighborhood: "Chamberí",
        is_demo: false,
        org_id: "org-1",
        active: true,
        consent_at: "2026-12-01T10:00:00Z",
        consent_revoked_at: "2026-12-10T10:00:00Z",
      },
    });
    await expect(
      initiateSeniorOutboundCall({ dataClient: sbRevoked, seniorId: "s1" }),
    ).rejects.toThrow(/revocado/i);

    const sbNoConsent = buildMockSupabase({
      senior: {
        id: "s1",
        name: "Carmen",
        phone: "+34612345678",
        age: 84,
        neighborhood: "Chamberí",
        is_demo: false,
        org_id: "org-1",
        active: true,
        consent_at: null,
        consent_revoked_at: null,
      },
    });
    await expect(
      initiateSeniorOutboundCall({
        dataClient: sbNoConsent,
        seniorId: "s1",
        requireConsentTimestamp: true,
        now: new Date("2026-01-15T10:00:00Z"),
      }),
    ).rejects.toBeInstanceOf(OutboundCallError);
    expect(mockStartElevenLabs).not.toHaveBeenCalled();
  });

  it("short-circuits demo seniors and demo_members into demo_sandbox without telephony API calls", async () => {
    const sbDemo = buildMockSupabase({
      senior: {
        id: "d0000000-0000-4000-8000-000000000001",
        name: "Carmen Demo",
        phone: "+34600000001",
        age: 82,
        neighborhood: "Chamberí",
        is_demo: true,
        org_id: null,
        active: true,
        consent_at: "2026-12-01T10:00:00Z",
        consent_revoked_at: null,
      },
    });
    const res = await initiateSeniorOutboundCall({
      dataClient: sbDemo,
      seniorId: "d0000000-0000-4000-8000-000000000001",
    });
    expect(res).toEqual({
      ok: true,
      simulated: true,
      provider: "demo_sandbox",
      conversation_id: null,
      call_sid: null,
    });
    expect(mockStartElevenLabs).not.toHaveBeenCalled();
  });

  it("blocks automated real calls during Madrid quiet hours and dispatches during active hours", async () => {
    const upsertSpy = vi.fn().mockResolvedValue({ error: null });
    const sbReal = buildMockSupabase({
      senior: {
        id: "s-real",
        name: "María López",
        phone: "612345678",
        age: 81,
        neighborhood: "Retiro",
        is_demo: false,
        org_id: "org-real",
        active: true,
        consent_at: "2026-12-01T10:00:00Z",
        consent_revoked_at: null,
      },
      upsertSpy,
    });

    await expect(
      initiateSeniorOutboundCall({
        dataClient: sbReal,
        seniorId: "s-real",
        requireConsentTimestamp: true,
        enforceQuietHours: true,
        now: new Date("2026-01-15T22:30:00Z"), // 23:30 Madrid
      }),
    ).rejects.toThrow(/horario de silencio/i);

    mockStartElevenLabs.mockResolvedValueOnce({
      ok: true,
      message: "queued",
      conversation_id: "conv_real_123",
      call_sid: "CA_real_123",
    });

    const okRes = await initiateSeniorOutboundCall({
      dataClient: sbReal,
      seniorId: "s-real",
      requireConsentTimestamp: true,
      enforceQuietHours: true,
      now: new Date("2026-01-15T10:00:00Z"), // 11:00 Madrid
    });
    expect(okRes.provider).toBe("elevenlabs_direct");
    expect(okRes.conversation_id).toBe("conv_real_123");
    expect(mockStartElevenLabs).toHaveBeenCalledWith(
      expect.objectContaining({
        person_id: "s-real",
        phone: "+34612345678",
      }),
    );
    expect(upsertSpy).toHaveBeenCalledTimes(1);
  });

  it("keeps pilot onboarding migration, scheduler workflow, and runbook in repo", () => {
    const root = process.cwd();
    const migration = fs.readFileSync(
      path.join(root, "supabase/migrations/20261212_pilot_org_onboarding.sql"),
      "utf8",
    );
    expect(migration).toContain("Admins insert organizations");
    expect(migration).toContain("Admins update organizations");
    const eraseFix = fs.readFileSync(
      path.join(root, "supabase/migrations/20261212_rgpd_erase_fix_and_orgs_revoke.sql"),
      "utf8",
    );
    expect(eraseFix).toContain("REVOKE ALL ON public.organizations FROM PUBLIC, anon");
    expect(eraseFix).toContain("requested_phone = NULL");
    expect(eraseFix).toContain("qa_reviewed_by = ''");
    expect(
      fs.existsSync(
        path.join(root, "company/02-producto-ingenieria/pilot-scheduler.github-workflow.yml"),
      ),
    ).toBe(true);
    expect(
      fs.existsSync(path.join(root, "company/02-producto-ingenieria/PILOT-LAUNCH-RUNBOOK.md")),
    ).toBe(true);
  });

  it("fails closed on /api/pilot-readiness for unauthenticated, demo ONG, and unassigned coordinators", async () => {
    const { handlePilotReadinessGet } = await import("@/routes/api/pilot-readiness");

    const unauth = await handlePilotReadinessGet(
      new Request("https://demo.oye/api/pilot-readiness"),
    );
    expect(unauth.status).toBe(401);

    mockSupabaseClient.auth.getUser.mockResolvedValue({
      data: { user: { id: "demo-ong-uid" } },
      error: null,
    });
    mockSupabaseClient.rpc.mockImplementation(async (fn: string) => {
      if (fn === "has_role") return { data: false, error: null };
      if (fn === "is_console_operator") return { data: true, error: null };
      if (fn === "operator_is_demo_scope") return { data: true, error: null };
      if (fn === "operator_org_id") return { data: null, error: null };
      return { data: null, error: null };
    });

    const demoBlocked = await handlePilotReadinessGet(
      new Request("https://demo.oye/api/pilot-readiness", {
        headers: { Authorization: "Bearer aaa.bbb.ccc" },
      }),
    );
    expect(demoBlocked.status).toBe(403);

    mockSupabaseClient.rpc.mockImplementation(async (fn: string) => {
      if (fn === "has_role") return { data: false, error: null };
      if (fn === "is_console_operator") return { data: true, error: null };
      if (fn === "operator_is_demo_scope") return { data: false, error: null };
      if (fn === "operator_org_id") return { data: null, error: null };
      return { data: null, error: null };
    });
    const unassignedBlocked = await handlePilotReadinessGet(
      new Request("https://demo.oye/api/pilot-readiness", {
        headers: { Authorization: "Bearer aaa.bbb.ccc" },
      }),
    );
    expect(unassignedBlocked.status).toBe(403);
  });

  it("returns redacted org-scoped telemetry for real coordinators and full telemetry for admins", async () => {
    const { handlePilotReadinessGet } = await import("@/routes/api/pilot-readiness");
    const prevServiceRole = process.env["SUPABASE_SERVICE_ROLE_KEY"];
    delete process.env["SUPABASE_SERVICE_ROLE_KEY"];
    try {
      mockSupabaseClient.auth.getUser.mockResolvedValue({
        data: { user: { id: "real-coord-uid" } },
        error: null,
      });
      mockSupabaseClient.rpc.mockImplementation(async (fn: string) => {
        if (fn === "has_role") return { data: false, error: null };
        if (fn === "is_console_operator") return { data: true, error: null };
        if (fn === "operator_is_demo_scope") return { data: false, error: null };
        if (fn === "operator_org_id") return { data: "org-123", error: null };
        return { data: null, error: null };
      });
      mockSupabaseClient.from.mockImplementation((table: string) => {
        if (table === "seniors") {
          const chain = {
            eq: () => chain,
            limit: async () => ({
              data: [
                {
                  id: "s1",
                  phone: "+34612345678",
                  consent_at: "2026-12-01T10:00:00Z",
                  consent_revoked_at: null,
                  org_id: "org-123",
                },
              ],
              error: null,
            }),
          };
          return { select: () => chain };
        }
        if (table === "organizations" || table === "coordinators" || table === "call_schedules") {
          const chain = {
            eq: () => chain,
            in: async () => ({ count: 1, error: null }),
            then: (resolve: (v: { count: number; error: null }) => void) =>
              resolve({ count: 1, error: null }),
          };
          return { select: () => chain };
        }
        return {};
      });

      const coordRes = await handlePilotReadinessGet(
        new Request("https://demo.oye/api/pilot-readiness", {
          headers: { Authorization: "Bearer aaa.bbb.ccc" },
        }),
      );
      expect(coordRes.status).toBe(200);
      const coordBody = (await coordRes.json()) as Record<string, Record<string, unknown>>;
      expect(coordBody["telephony"]?.["agent_id"]).toBeNull();
      expect(coordBody["runtime"]?.["service_role_configured"]).toBeNull();
      expect(coordBody["cohort"]?.["real_active_seniors"]).toBe(1);

      mockSupabaseClient.rpc.mockImplementation(async (fn: string) => {
        if (fn === "has_role") return { data: true, error: null };
        return { data: false, error: null };
      });
      const adminRes = await handlePilotReadinessGet(
        new Request("https://demo.oye/api/pilot-readiness", {
          headers: { Authorization: "Bearer aaa.bbb.ccc" },
        }),
      );
      expect(adminRes.status).toBe(200);
      const adminBody = (await adminRes.json()) as Record<string, Record<string, unknown>>;
      expect(adminBody["telephony"]?.["agent_id"]).toBe("agent_test");
      expect(adminBody["telephony"]?.["caller_id_prefix"]).toBe("+34");
      expect(adminBody["telephony"]?.["non_spanish_caller_warning"]).toBe(false);
    } finally {
      if (prevServiceRole !== undefined) process.env["SUPABASE_SERVICE_ROLE_KEY"] = prevServiceRole;
    }
  });
});
