const DB_NAME = "frostedbooth"; // keep the name so existing saved strips still load
const STORE = "vault";
const WAIT_KEY = "fb:waiting";
export const DRAFT_MS = 72 * 60 * 60 * 1000; // unfinished halves only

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

export function smallDataUrl(canvas, width = 120) {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = Math.round((canvas.height / canvas.width) * width);
  c.getContext("2d").drawImage(canvas, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.7);
}

// Downscaled JPEG used for the shared (cloud) copy
export function toJpegDataUrl(canvas, maxW = 1080, quality = 0.82) {
  const s = Math.min(1, maxW / canvas.width);
  const c = document.createElement("canvas");
  c.width = Math.round(canvas.width * s);
  c.height = Math.round(canvas.height * s);
  const x = c.getContext("2d");
  x.fillStyle = "#ffffff";
  x.fillRect(0, 0, c.width, c.height);
  x.drawImage(canvas, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", quality);
}

export const blobFromDataUrl = async (url) => (await fetch(url)).blob();

export async function thumbFromBlob(blob, width = 260) {
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const c = document.createElement("canvas");
    c.width = width;
    c.height = Math.round((img.naturalHeight / img.naturalWidth) * width);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return await canvasToBlob(c, "image/jpeg", 0.8);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/* ---------- completed strips (IndexedDB, kept until the user deletes them) ---------- */
export async function saveCompleted({
  id,
  frames,
  themeId,
  stripBlob,
  storyBlob,
  thumbBlob,
  role = "p2",
  createdAt = Date.now(),
}) {
  const rec = {
    key: id,
    id,
    frames,
    themeId,
    role,
    createdAt,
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
  untrackWaiting(id);
  return rec;
}

// Every completed strip, newest first. Nothing is auto-deleted (older records' expiry is ignored).
export async function listCompleted() {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, "readonly");
    const req = t.objectStore(STORE).getAll();
    t.oncomplete = () => {
      db.close();
      resolve(req.result.sort((a, b) => b.createdAt - a.createdAt));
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

/* ---------- Partner 1 drafts waiting for Partner 2 (localStorage, expire after 72 h) ---------- */
const readWaiting = () => {
  try {
    return JSON.parse(localStorage.getItem(WAIT_KEY) || "[]");
  } catch {
    return [];
  }
};
const writeWaiting = (list) => {
  try {
    localStorage.setItem(WAIT_KEY, JSON.stringify(list));
  } catch {
    /* storage unavailable */
  }
};

// item: { id, frames, themeId, thumb, cloud, createdAt? }
export function trackWaiting(item) {
  const createdAt = item.createdAt || Date.now();
  const list = readWaiting().filter((w) => w.id !== item.id);
  list.unshift({ ...item, createdAt, expiresAt: createdAt + DRAFT_MS });
  writeWaiting(list.slice(0, 20));
}

export function untrackWaiting(id) {
  writeWaiting(readWaiting().filter((w) => w.id !== id));
}

export function listWaiting() {
  const now = Date.now();
  const all = readWaiting();
  const live = all.filter((w) => w.expiresAt > now);
  if (live.length !== all.length) writeWaiting(live);
  return live;
}

/* ---------- helpers ---------- */
export function timeLeft(expiresAt, now = Date.now()) {
  const ms = Math.max(0, expiresAt - now);
  const m = Math.floor(ms / 60000);
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  if (d >= 1) return `${d}d ${h}h left`;
  if (h >= 1) return `${h}h ${m % 60}m left`;
  return `${Math.max(1, m)}m left`;
}

export const extFor = (blob) => (blob?.type?.includes("jpeg") ? "jpg" : "png");

export function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}