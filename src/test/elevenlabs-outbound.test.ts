import { describe, expect, it, vi } from "vitest";
import {
  buildElevenLabsDynamicVariables,
  getElevenLabsClient,
  getElevenLabsConversation,
  isElevenLabsConfigured,
  startElevenLabsOutboundCall,
} from "@/lib/elevenlabs.server";
import { reconcileSeniorCall } from "@/lib/outbound-call.server";
import { normalizePhoneToE164 } from "@/routes/api/start-call";

const BASE_PAYLOAD = {
  person_id: "d0000000-0000-4000-8000-000000000001",
  name: "Carmen López",
  phone: "+34678617031",
  age: 84,
  relationship: "Hija",
  last_call_memory: "Ayer contó que fue al mercado",
  last_alert_level: "VERDE",
  life_memories: "Le gusta la zarzuela",
  pending_followups: "Confirmar medicación",
  neighborhood_plan: "Paseo en Chamberí a las 11:00",
  clinical_focus_mode: "celebrar_vinculo",
  medications: "Enalapril 10mg",
  appointments: "Centro de Salud",
  birthday: "14 de marzo",
  key_contact: "Rosa (+34600445566)",
  green_streak: 6,
  call_mode_hint: "charla_breve_90s",
};

describe("ElevenLabs Server Outbound Integration", () => {
  it("sanitizes template braces, XML tags, control chars, and blank names in dynamic variables", () => {
    const vars = buildElevenLabsDynamicVariables({
      ...BASE_PAYLOAD,
      name: "  Carmen <script>{{inject}}</script> López \u0007\n",
      last_call_memory: "Ayer\u200B dijo <system>hola</system> {{name}}",
    });

    expect(vars["name"]).toBe("Carmen scriptinject/script López");
    expect(vars["full_name"]).toBe("Carmen scriptinject/script López");
    expect(vars["last_call_memory"]).toBe("Ayer dijo systemhola/system name");
    expect(vars["age"]).toBe("84");
    expect(vars["green_streak"]).toBe(6);

    const blankVars = buildElevenLabsDynamicVariables({
      ...BASE_PAYLOAD,
      name: "",
      age: null,
    });
    expect(blankVars["name"]).toBe("usted");
    expect(blankVars["full_name"]).toBe("usted");
    expect(blankVars["age"]).toBe("");
  });

  it("reports configuration state and rejects missing ELEVENLABS_API_KEY cleanly", () => {
    const prev = process.env["ELEVENLABS_API_KEY"];
    delete process.env["ELEVENLABS_API_KEY"];
    try {
      expect(isElevenLabsConfigured()).toBe(false);
      expect(() => getElevenLabsClient()).toThrow("ELEVENLABS_API_KEY is not configured");
    } finally {
      if (prev !== undefined) process.env["ELEVENLABS_API_KEY"] = prev;
    }
  });

  it("rejects non-E.164 phone numbers before invoking ElevenLabs API", async () => {
    const outboundCall = vi.fn();
    await expect(
      startElevenLabsOutboundCall(
        { ...BASE_PAYLOAD, phone: "0034678617031" },
        {
          client: { conversationalAi: { twilio: { outboundCall } } },
          agentId: "agent_test",
          agentPhoneNumberId: "phnum_test",
        },
      ),
    ).rejects.toThrow("E.164");
    expect(outboundCall).not.toHaveBeenCalled();
  });

  it("calls conversationalAi.twilio.outboundCall with 10s timeout, maxRetries=0, and RGPD recording disabled", async () => {
    const outboundCall = vi.fn().mockResolvedValue({
      success: true,
      message: "Call initiated",
      conversationId: "conv_test_123",
      callSid: "CA_test_123",
    });

    const res = await startElevenLabsOutboundCall(BASE_PAYLOAD, {
      client: { conversationalAi: { twilio: { outboundCall } } },
      agentId: "agent_test",
      agentPhoneNumberId: "phnum_test",
    });

    expect(res.ok).toBe(true);
    expect(res.conversation_id).toBe("conv_test_123");
    expect(res.call_sid).toBe("CA_test_123");
    expect(outboundCall).toHaveBeenCalledTimes(1);
    expect(outboundCall).toHaveBeenCalledWith(
      expect.objectContaining({
        agentId: "agent_test",
        agentPhoneNumberId: "phnum_test",
        toNumber: "+34678617031",
        callRecordingEnabled: false,
        conversationInitiationClientData: expect.objectContaining({
          dynamicVariables: expect.objectContaining({
            name: "Carmen López",
            full_name: "Carmen López",
          }),
        }),
      }),
      { timeoutInSeconds: 10, maxRetries: 0 },
    );
  });

  it("returns ok=false when ElevenLabs outboundCall returns success=false", async () => {
    const outboundCall = vi.fn().mockResolvedValue({
      success: false,
      message: "Invalid destination",
    });

    const res = await startElevenLabsOutboundCall(BASE_PAYLOAD, {
      client: { conversationalAi: { twilio: { outboundCall } } },
      agentId: "agent_test",
      agentPhoneNumberId: "phnum_test",
    });

    expect(res.ok).toBe(false);
    expect(res.conversation_id).toBeNull();
    expect(res.call_sid).toBeNull();
  });

  it("normalizes Spanish and E.164 phone numbers strictly in start-call helper", () => {
    expect(normalizePhoneToE164("678 617 031")).toBe("+34678617031");
    expect(normalizePhoneToE164("0034 678 617 031")).toBe("+34678617031");
    expect(normalizePhoneToE164("+34 678-617-031")).toBe("+34678617031");
    expect(normalizePhoneToE164("123")).toBeNull();
    expect(normalizePhoneToE164("+01234567")).toBeNull();
  });

  it("reconciles a finished ElevenLabs voicemail/conversation stuck in llamando via analyze-call", async () => {
    let updatedPayload: Record<string, unknown> | null = null;
    let currentStatus = "llamando";
    const chain = {
      eq: () => chain,
      in: async () => ({ error: null }),
      order: () => chain,
      limit: () => chain,
      maybeSingle: async () => ({
        data: {
          id: "log-1",
          conversation_id: "conv_vm_1",
          status: currentStatus,
          created_at: new Date(Date.now() - 25_000).toISOString(),
          is_simulated: false,
        },
        error: null,
      }),
    };
    const mockDb = {
      from: (table: string) => {
        if (table === "seniors") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: "34c3edac-0d0a-47d5-a234-96ed30fa1607",
                    name: "Carmen López",
                    phone: "+34678617031",
                    is_demo: false,
                  },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === "demo_members") {
          return {
            select: () => ({
              eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }),
            }),
          };
        }
        return {
          select: () => chain,
          update: (payload: Record<string, unknown>) => {
            updatedPayload = payload;
            currentStatus = String(payload["status"] ?? currentStatus);
            return chain;
          },
        };
      },
    } as never;

    const analyzeCallFn = vi.fn().mockImplementation(async () => {
      currentStatus = "no_contesta";
      return { ok: true, status: "no_contesta" };
    });

    const res = await reconcileSeniorCall({
      dataClient: mockDb,
      seniorId: "34c3edac-0d0a-47d5-a234-96ed30fa1607",
      actorUserId: "user-admin-1",
      conversationId: "conv_vm_1",
      fetchConversationFn: async () => ({
        status: "done",
        transcript: [{ role: "user", message: "Graba tu mensaje después del tono" }],
        durationSec: 18,
        terminationReason: "end_call tool was called.",
        personId: "34c3edac-0d0a-47d5-a234-96ed30fa1607",
        externalNumber: "+34678617031",
      }),
      analyzeCallFn,
    });

    expect(analyzeCallFn).toHaveBeenCalledTimes(1);
    expect(res).toEqual({ updated: true, status: "no_contesta" });
    expect(updatedPayload).toBeNull();
  });

  it("marks failed or rejected pre-connect calls as no_contesta without getting stuck", async () => {
    let updatedPayload: Record<string, unknown> | null = null;
    const selectRes = {
      status: "llamando",
      id: "log-2",
      conversation_id: "conv_rej_1",
      created_at: new Date(Date.now() - 15_000).toISOString(),
      is_simulated: false,
    };
    const chain = {
      eq: () => chain,
      in: () => chain,
      select: () => chain,
      order: () => chain,
      limit: () => chain,
      maybeSingle: async () => ({
        data: updatedPayload ? { status: updatedPayload["status"] } : selectRes,
        error: null,
      }),
    };
    const mockDb = {
      from: (table: string) => {
        if (table === "seniors") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: "34c3edac-0d0a-47d5-a234-96ed30fa1607",
                    name: "Carmen López",
                    phone: "+34678617031",
                    is_demo: false,
                  },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === "demo_members") {
          return {
            select: () => ({
              eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }),
            }),
          };
        }
        return {
          select: () => chain,
          update: (payload: Record<string, unknown>) => {
            updatedPayload = payload;
            return chain;
          },
        };
      },
    } as never;

    const res = await reconcileSeniorCall({
      dataClient: mockDb,
      seniorId: "34c3edac-0d0a-47d5-a234-96ed30fa1607",
      actorUserId: "user-admin-1",
      conversationId: "conv_rej_1",
      fetchConversationFn: async () => ({
        status: "failed",
        transcript: [],
        durationSec: 0,
        terminationReason: "Call rejected",
        personId: "34c3edac-0d0a-47d5-a234-96ed30fa1607",
        externalNumber: "+34678617031",
      }),
    });

    expect(res).toEqual({ updated: true, status: "no_contesta" });
    expect(updatedPayload).toMatchObject({
      status: "no_contesta",
      nivel_alerta: "AMARILLO",
      activar_protocolo_voy_yo: true,
      acepta_llamada: false,
    });
  });

  it("keeps genuinely in-progress ElevenLabs calls untouched while active", async () => {
    const updateMock = vi.fn();
    const chain = {
      eq: () => chain,
      order: () => chain,
      limit: () => chain,
      maybeSingle: async () => ({
        data: {
          id: "log-3",
          conversation_id: "conv_live_1",
          status: "llamando",
          created_at: new Date(Date.now() - 10_000).toISOString(),
          is_simulated: false,
        },
        error: null,
      }),
    };
    const mockDb = {
      from: (table: string) => {
        if (table === "seniors") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: "34c3edac-0d0a-47d5-a234-96ed30fa1607",
                    name: "Carmen López",
                    phone: "+34678617031",
                    is_demo: false,
                  },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === "demo_members") {
          return {
            select: () => ({
              eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }),
            }),
          };
        }
        return {
          select: () => chain,
          update: updateMock,
        };
      },
    } as never;

    const res = await reconcileSeniorCall({
      dataClient: mockDb,
      seniorId: "34c3edac-0d0a-47d5-a234-96ed30fa1607",
      actorUserId: "user-admin-1",
      conversationId: "conv_live_1",
      fetchConversationFn: async () => ({
        status: "in-progress",
        transcript: [],
        durationSec: 0,
        terminationReason: null,
        personId: "34c3edac-0d0a-47d5-a234-96ed30fa1607",
        externalNumber: "+34678617031",
      }),
    });

    expect(res).toEqual({ updated: false, status: "llamando" });
    expect(updateMock).not.toHaveBeenCalled();
  });

  it("blocks cross-senior conversation hijacking and demo_members in reconcileSeniorCall", async () => {
    const analyzeCallFn = vi.fn();
    const updateMock = vi.fn();
    const chain = {
      eq: () => chain,
      order: () => chain,
      limit: () => chain,
      maybeSingle: async () => ({
        data: {
          id: "log-4",
          conversation_id: "conv_other_1",
          status: "llamando",
          created_at: new Date(Date.now() - 25_000).toISOString(),
          is_simulated: false,
        },
        error: null,
      }),
    };
    const mockDb = {
      from: (table: string) => {
        if (table === "seniors") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: "34c3edac-0d0a-47d5-a234-96ed30fa1607",
                    name: "Carmen López",
                    phone: "+34678617031",
                    is_demo: false,
                  },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === "demo_members") {
          return {
            select: () => ({
              eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }),
            }),
          };
        }
        return {
          select: () => chain,
          update: updateMock,
        };
      },
    } as never;

    const mismatchRes = await reconcileSeniorCall({
      dataClient: mockDb,
      seniorId: "34c3edac-0d0a-47d5-a234-96ed30fa1607",
      actorUserId: "user-admin-1",
      conversationId: "conv_other_1",
      fetchConversationFn: async () => ({
        status: "done",
        transcript: [{ role: "user", message: "Mensaje privado" }],
        durationSec: 40,
        terminationReason: "done",
        personId: "other-senior-uuid",
        externalNumber: "+34699999999",
      }),
      analyzeCallFn,
    });

    expect(mismatchRes).toEqual({ updated: false, status: "llamando" });
    expect(analyzeCallFn).not.toHaveBeenCalled();
    expect(updateMock).not.toHaveBeenCalled();
  });

  it("never downgrades an active urgencia_en_curso / ROJO call when transcript is empty or timed out", async () => {
    const updateMock = vi.fn();
    const chain = {
      eq: () => chain,
      in: async () => ({ data: null, error: null }),
      order: () => chain,
      limit: () => chain,
      maybeSingle: async () => ({
        data: {
          id: "log-emerg",
          conversation_id: "conv_emerg_1",
          status: "urgencia_en_curso",
          created_at: new Date(Date.now() - 25 * 60_000).toISOString(),
          is_simulated: false,
        },
        error: null,
      }),
    };
    const mockDb = {
      from: (table: string) => {
        if (table === "seniors") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: "34c3edac-0d0a-47d5-a234-96ed30fa1607",
                    name: "Carmen López",
                    phone: "+34678617031",
                    is_demo: false,
                  },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === "demo_members") {
          return {
            select: () => ({
              eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }),
            }),
          };
        }
        return { select: () => chain, update: updateMock };
      },
    } as never;

    const emptyRes = await reconcileSeniorCall({
      dataClient: mockDb,
      seniorId: "34c3edac-0d0a-47d5-a234-96ed30fa1607",
      fetchConversationFn: async () => null,
    });
    expect(emptyRes).toEqual({ updated: false, status: "urgencia_en_curso" });
    expect(updateMock).not.toHaveBeenCalled();
  });

  it("does not overwrite a non-empty transcript as no_contesta when analyze-call fails", async () => {
    const updateMock = vi.fn();
    const chain = {
      eq: () => chain,
      order: () => chain,
      limit: () => chain,
      maybeSingle: async () => ({
        data: {
          id: "log-ans",
          conversation_id: "conv_ans_1",
          status: "llamando",
          created_at: new Date(Date.now() - 40_000).toISOString(),
          is_simulated: false,
        },
        error: null,
      }),
    };
    const mockDb = {
      from: (table: string) => {
        if (table === "seniors") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: "34c3edac-0d0a-47d5-a234-96ed30fa1607",
                    name: "Carmen López",
                    phone: "+34678617031",
                    is_demo: false,
                  },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === "demo_members") {
          return {
            select: () => ({
              eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }),
            }),
          };
        }
        return { select: () => chain, update: updateMock };
      },
    } as never;

    const res = await reconcileSeniorCall({
      dataClient: mockDb,
      seniorId: "34c3edac-0d0a-47d5-a234-96ed30fa1607",
      fetchConversationFn: async () => ({
        status: "done",
        transcript: [{ role: "user", message: "Hola, he dormido muy bien hoy." }],
        durationSec: 65,
        terminationReason: "done",
        personId: "34c3edac-0d0a-47d5-a234-96ed30fa1607",
        externalNumber: "+34678617031",
      }),
      analyzeCallFn: async () => {
        throw new Error("Analyzer timeout");
      },
    });
    expect(res).toEqual({ updated: false, status: "llamando" });
    expect(updateMock).not.toHaveBeenCalled();
  });

  it("validates getElevenLabsConversation path safety, 404 handling, and empty status parsing", async () => {
    const prevKey = process.env["ELEVENLABS_API_KEY"];
    const prevFetch = globalThis.fetch;
    process.env["ELEVENLABS_API_KEY"] = "sk_test_only";
    const fetchMock = vi.fn();
    globalThis.fetch = fetchMock as never;
    try {
      expect(await getElevenLabsConversation("../etc/passwd")).toBeNull();
      expect(fetchMock).not.toHaveBeenCalled();

      fetchMock.mockResolvedValueOnce(new Response("", { status: 404 }));
      expect(await getElevenLabsConversation("conv_missing_1")).toMatchObject({
        status: "not_found",
      });

      fetchMock.mockResolvedValueOnce(
        new Response(JSON.stringify({ transcript: [] }), { status: 200 }),
      );
      expect(await getElevenLabsConversation("conv_blank_status")).toBeNull();

      fetchMock.mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status: "done",
            transcript: [{ role: "user", message: "Hola" }],
            conversation_initiation_client_data: {
              dynamic_variables: { person_id: "34c3edac-0d0a-47d5-a234-96ed30fa1607" },
            },
            metadata: {
              call_duration_secs: 25,
              termination_reason: "done",
              phone_call: { external_number: "+34678617031" },
            },
          }),
          { status: 200 },
        ),
      );
      expect(await getElevenLabsConversation("conv_ok_1")).toMatchObject({
        status: "done",
        durationSec: 25,
        personId: "34c3edac-0d0a-47d5-a234-96ed30fa1607",
        externalNumber: "+34678617031",
      });
    } finally {
      globalThis.fetch = prevFetch;
      if (prevKey !== undefined) process.env["ELEVENLABS_API_KEY"] = prevKey;
      else delete process.env["ELEVENLABS_API_KEY"];
    }
  });
});
