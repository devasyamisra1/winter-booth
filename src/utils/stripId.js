export const ID_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no I, O, 0, 1
export const ID_RE = /^WNTR-[A-HJ-NP-Z2-9]{6,7}$/;

export function generateStripId(len = 6) {
  const buf = new Uint32Array(len);
  crypto.getRandomValues(buf);
  return "WNTR-" + Array.from(buf, (n) => ID_ALPHABET[n % ID_ALPHABET.length]).join("");
}

// Live typing: uppercase, drop symbols/spaces
export const sanitizeTyping = (raw = "") =>
  String(raw).toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 13);

// On submit: accepts "k7m2qx", "wntr k7m2qx" or "WNTR-K7M2QX"
export function normalizeId(raw = "") {
  let s = String(raw).toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (s.startsWith("WNTR") && s.length > 7) s = s.slice(4);
  return s ? `WNTR-${s}` : "";
}

export const partnerLink = (id) => `${window.location.origin}/complete?id=${encodeURIComponent(id)}`;

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}