import { describe, expect, it, vi } from "vitest";
import {
  buildElevenLabsDynamicVariables,
  getElevenLabsClient,
  isElevenLabsConfigured,
  startElevenLabsOutboundCall,
} from "@/lib/elevenlabs.server";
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
});
