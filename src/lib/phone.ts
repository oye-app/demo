const E164_PHONE_RE = /^\+[1-9]\d{6,14}$/;

/**
 * Normalizes Spanish (9-digit -> +34...) and international (00... / +...) phone numbers
 * into strict E.164 format, or returns null when the number cannot be validated.
 */
export function normalizePhoneToE164(raw: string): string | null {
  const cleaned = raw.trim().replace(/[^\d+]/g, "");
  if (!cleaned) return null;
  let normalized: string;
  if (cleaned.startsWith("00")) {
    normalized = "+" + cleaned.slice(2).replace(/\+/g, "");
  } else if (cleaned.startsWith("+")) {
    normalized = "+" + cleaned.slice(1).replace(/\+/g, "");
  } else {
    const digitsOnly = cleaned.replace(/\+/g, "");
    normalized = digitsOnly.length === 9 ? "+34" + digitsOnly : "+" + digitsOnly;
  }
  return E164_PHONE_RE.test(normalized) ? normalized : null;
}

export function isValidE164Phone(raw: string | null | undefined): boolean {
  if (!raw) return false;
  return E164_PHONE_RE.test(raw.trim());
}
