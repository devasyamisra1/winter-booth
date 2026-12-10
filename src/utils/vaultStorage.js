const DB_NAME = "frostedbooth";
const STORE = "vault";
export const RETENTION_MS = 72 * 60 * 60 * 1000;

const open = () =>
  new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "key" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

export const canvasToBlob = (canvas, type = "image/png", quality) =>
  new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't encode image"))), type, quality)
  );

export function makeThumb(canvas, width = 260) {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = Math.round((canvas.height / canvas.width) * width);
  c.getContext("2d").drawImage(canvas, 0, 0, c.width, c.height);
  return canvasToBlob(c, "image/jpeg", 0.8);
}

export async function saveCompleted({ id, frames, themeId, stripBlob, storyBlob, thumbBlob }) {
  const now = Date.now();
  const rec = {
    key: `${id}-${now}`,
    id,
    frames,
    themeId,
    createdAt: now,
    expiresAt: now + RETENTION_MS,
    strip: stripBlob,
    story: storyBlob,
    thumb: thumbBlob,
  };
  const db = await open();
  await new Promise((resolve, reject) => {
    const t = db.transaction(STORE, "readwrite");
    t.objectStore(STORE).put(rec);
    t.oncomplete = resolve;
    t.onerror = t.onabort = () => reject(t.error);
  }).finally(() => db.close());
  return rec;
}

// Returns non-expired strips (newest first) and deletes expired ones.
export async function listCompleted() {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, "readwrite");
    const store = t.objectStore(STORE);
    const req = store.getAll();
    const live = [];
    req.onsuccess = () => {
      const now = Date.now();
      for (const r of req.result) {
        if (r.expiresAt <= now) store.delete(r.key);
        else live.push(r);
      }
    };
    t.oncomplete = () => {
      db.close();
      resolve(live.sort((a, b) => b.createdAt - a.createdAt));
    };
    t.onerror = t.onabort = () => {
      db.close();
      reject(t.error);
    };
  });
}

export async function removeCompleted(key) {
  const db = await open();
  await new Promise((resolve, reject) => {
    const t = db.transaction(STORE, "readwrite");
    t.objectStore(STORE).delete(key);
    t.oncomplete = resolve;
    t.onerror = t.onabort = () => reject(t.error);
  }).finally(() => db.close());
}

export function timeLeft(expiresAt, now = Date.now()) {
  const ms = Math.max(0, expiresAt - now);
  const m = Math.floor(ms / 60000);
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  if (d >= 1) return `${d}d ${h}h left`;
  if (h >= 1) return `${h}h ${m % 60}m left`;
  return `${Math.max(1, m)}m left`;
}

export function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}