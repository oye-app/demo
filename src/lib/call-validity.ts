export type CallValidityTurn = {
  role: "agent" | "user";
  timeSec?: number;
  text: string;
};

export type CallValidityResult = {
  valid: boolean;
  reason: string;
  callValidity: "verified_human" | "voicemail_or_incomplete" | "third_party_blocked";
};

export const UNAMBIGUOUS_VOICEMAIL_RE =
  /(buz[oó]n de voz|buz[oó]n est[aá] lleno|deje su mensaje|deja tu mensaje|grabe su mensaje|graba tu mensaje|despu[eé]s de la se[ñn]al|despu[eé]s del tono|tras el tono|contestador autom[aá]tico|intentas comunicarte|el tel[eé]fono al que llama|persona a la que llama|llamada est[aá] siendo desviada|pulse la almohadilla|puedes colgar cuando hayas terminado)/i;

export const GENERIC_UNAVAILABLE_RE =
  /(no se encuentra disponible|no est[aá] disponible|no puede contestar|apagado o fuera de cobertura)/i;

export const THIRD_PARTY_BLOCKED_RE =
  /(no est[aá] en casa ahora|no est[aá] ahora en casa|no puede ponerse ahora|se equivoca de n[uú]mero|n[uú]mero equivocado|sali[oó] y no est[aá])/i;

/**
 * Classifies whether a call transcript reflects a genuine conversation with the older adult
 * or an automated carrier voicemail / third-party interception / insufficient speech.
 */
export function detectCallValidity(params: {
  userTurns: CallValidityTurn[];
  userFullText: string;
}): CallValidityResult {
  const { userTurns, userFullText } = params;
  const trimmed = userFullText.trim();
  const words = trimmed.split(/\s+/).filter(Boolean);
  const isShortCall = userTurns.length <= 3 && words.length <= 45;

  if (
    UNAMBIGUOUS_VOICEMAIL_RE.test(trimmed) ||
    (isShortCall && GENERIC_UNAVAILABLE_RE.test(trimmed))
  ) {
    return {
      valid: false,
      reason: "Contestador automático o buzón de voz detectado: se requiere rellamada real.",
      callValidity: "voicemail_or_incomplete",
    };
  }

  if (userTurns.length <= 2 && THIRD_PARTY_BLOCKED_RE.test(trimmed)) {
    return {
      valid: false,
      reason: "Atendió un tercero sin poder hablar con la persona mayor: pendiente de reintento.",
      callValidity: "third_party_blocked",
    };
  }

  if (userTurns.length === 0 || words.length < 4) {
    return {
      valid: false,
      reason:
        "Llamada sin respuesta verbal suficiente (< 4 palabras): no puede validarse como Verde.",
      callValidity: "voicemail_or_incomplete",
    };
  }

  return {
    valid: true,
    reason: "",
    callValidity: "verified_human",
  };
}
