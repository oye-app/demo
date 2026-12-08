import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  detectCallValidity,
  GENERIC_UNAVAILABLE_RE,
  THIRD_PARTY_BLOCKED_RE,
  UNAMBIGUOUS_VOICEMAIL_RE,
} from "@/lib/call-validity";

describe("Call Validity & Spanish Carrier Voicemail Detection", () => {
  it("flags the real Spanish carrier voicemail from conv_9101m8ybyz5memh8m965wtfsefh9 as voicemail_or_incomplete", () => {
    const text =
      "La persona con la que intentas comunicarte no está disponible. Graba tu mensaje después del tono. Puedes colgar cuando hayas terminado de grabar.";

    const res = detectCallValidity({
      userTurns: [{ role: "user", text }],
      userFullText: text,
    });

    expect(res.valid).toBe(false);
    expect(res.callValidity).toBe("voicemail_or_incomplete");
  });

  it("flags common Spanish operator voicemails (Movistar, Vodafone, Orange, Yoigo, Digi) in usted and tú forms", () => {
    const voicemails = [
      "El teléfono al que llama está apagado o fuera de cobertura. Por favor, deje su mensaje después de la señal.",
      "Su llamada está siendo desviada al buzón de voz. Grabe su mensaje tras el tono.",
      "La persona a la que llamas no puede contestar en este momento. Deja tu mensaje después de la señal.",
      "El buzón de voz de este usuario está lleno y no admite más mensajes.",
      "Para enviar una llamada de aviso pulse la almohadilla.",
    ];

    for (const msg of voicemails) {
      const res = detectCallValidity({
        userTurns: [{ role: "user", text: msg }],
        userFullText: msg,
      });
      expect(res.valid, `Expected voicemail invalid for: ${msg}`).toBe(false);
      expect(res.callValidity).toBe("voicemail_or_incomplete");
    }
  });

  it("flags third-party household interception only on short calls when the senior cannot come to the phone", () => {
    const shortRes = detectCallValidity({
      userTurns: [{ role: "user", text: "Mi madre ha salido y no está ahora en casa." }],
      userFullText: "Mi madre ha salido y no está ahora en casa.",
    });

    expect(shortRes.valid).toBe(false);
    expect(shortRes.callValidity).toBe("third_party_blocked");

    const multiTurnTurns = [
      { role: "user" as const, text: "Hola, sí soy Carmen, dígame." },
      {
        role: "user" as const,
        text: "Hoy estoy bien, aunque mi hijo salió y no está ahora en casa.",
      },
      { role: "user" as const, text: "Ya desayuné tostadas con aceite y me tomé mi pastilla." },
    ];
    const multiRes = detectCallValidity({
      userTurns: multiTurnTurns,
      userFullText: multiTurnTurns.map((t) => t.text).join(" "),
    });

    expect(multiRes.valid).toBe(true);
    expect(multiRes.callValidity).toBe("verified_human");
  });

  it("flags empty userTurns or ultra-short (<4 words) calls as incomplete", () => {
    const emptyTurns = detectCallValidity({
      userTurns: [],
      userFullText: "Texto largo sin turnos de usuario registrados",
    });
    expect(emptyTurns.valid).toBe(false);
    expect(emptyTurns.callValidity).toBe("voicemail_or_incomplete");

    const shortRes = detectCallValidity({
      userTurns: [{ role: "user", text: "Dígame sí" }],
      userFullText: "Dígame sí",
    });
    expect(shortRes.valid).toBe(false);
    expect(shortRes.callValidity).toBe("voicemail_or_incomplete");
  });

  it("accepts a real multi-turn human conversation mentioning someone else's availability in passing", () => {
    const turns = [
      { role: "user" as const, text: "Hola buenos días, sí, tengo un momento para charlar." },
      {
        role: "user" as const,
        text: "He dormido bastante bien y esta mañana ya me he tomado el desayuno.",
      },
      {
        role: "user" as const,
        text: "Llamé a mi doctora pero no está disponible hasta el jueves, y mi hijo no puede contestar en el trabajo.",
      },
      {
        role: "user" as const,
        text: "Luego saldré a dar un paseo tranquilo con mi vecina Rosa por el parque.",
      },
    ];
    const res = detectCallValidity({
      userTurns: turns,
      userFullText: turns.map((t) => t.text).join(" "),
    });

    expect(res.valid).toBe(true);
    expect(res.callValidity).toBe("verified_human");
  });

  it("keeps Supabase analyze-call Edge Function voicemail detection and linear parser aligned", () => {
    const edgeSource = readFileSync(
      resolve(process.cwd(), "supabase/functions/analyze-call/index.ts"),
      "utf8",
    );
    expect(edgeSource).toContain(UNAMBIGUOUS_VOICEMAIL_RE.source);
    expect(edgeSource).toContain(GENERIC_UNAVAILABLE_RE.source);
    expect(edgeSource).toContain(THIRD_PARTY_BLOCKED_RE.source);
    expect(edgeSource).toContain("MAX_BODY_BYTES");
    expect(edgeSource).toContain("parseSpeakerLine");
  });
});
