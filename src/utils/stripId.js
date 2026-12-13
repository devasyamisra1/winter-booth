export const ID_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no I, O, 0, 1
export const ID_RE = /^(HALF|WNTR)-[A-HJ-NP-Z2-9]{6,7}$/;

export function generateStripId(len = 6) {
  const buf = new Uint32Array(len);
  crypto.getRandomValues(buf);
  return "HALF-" + Array.from(buf, (n) => ID_ALPHABET[n % ID_ALPHABET.length]).join("");
}

// Live typing: uppercase, drop symbols/spaces
export const sanitizeTyping = (raw = "") =>
  String(raw).toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 13);

// On submit: accepts "k7m2qx", "half k7m2qx", "HALF-K7M2QX" or an old "WNTR-K7M2QX"
export function normalizeId(raw = "") {
  const s = String(raw).toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!s) return "";
  const m = s.match(/^(HALF|WNTR)([A-Z0-9]{6,7})$/);
  return m ? `${m[1]}-${m[2]}` : `HALF-${s}`;
}

// A bare code typed without a prefix may be an old WNTR- strip
export const altId = (id) => (id.startsWith("HALF-") ? `WNTR-${id.slice(5)}` : null);

export const partnerLink = (id) => `${window.location.origin}/complete?join=${encodeURIComponent(id)}`;

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}