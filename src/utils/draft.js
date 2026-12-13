const KEY = (side) => `halfframe:draft:${side}`;
const TTL = 24 * 60 * 60 * 1000;

export function loadDraft(side) {
  try {
    const raw = localStorage.getItem(KEY(side));
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (!d || d.v !== 1 || Date.now() - d.savedAt > TTL) {
      localStorage.removeItem(KEY(side));
      return null;
    }
    return d;
  } catch {
    return null;
  }
}

export function saveDraft(side, data) {
  try {
    localStorage.setItem(KEY(side), JSON.stringify({ v: 1, savedAt: Date.now(), ...data }));
    return true;
  } catch {
    return false; // storage full or blocked: the app keeps working without autosave
  }
}

export function clearDraft(side) {
  try {
    localStorage.removeItem(KEY(side));
  } catch {
    /* ignore */
  }
}