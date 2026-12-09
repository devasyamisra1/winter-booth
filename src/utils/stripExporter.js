export const CELL_W = 480;
export const CELL_H = 600;
const PAD = 32;
const GAP = 12;
const FOOT = 110;
const FEATHER = 72;
const INK = "#19131C";
const PAPER = "#FBF6EE";
const PLUM = "#261C2B";
const CORAL = "#FF5D73";
const FROST = "#6CE5E8";
const SERIF = '"Fraunces", Georgia, serif';

const KEY = (id) => `strip:${id}`;
const makeCanvas = (w, h) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};

export const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });

/* ---------- Strip ID + storage ---------- */
export const isValidId = (id) => /^WNTR-\d{4}$/.test(id);

export function normalizeId(raw = "") {
  const s = raw.trim().toUpperCase().replace(/\s+/g, "");
  const digits = s.replace(/^WNTR-?/, "");
  return /^\d{4}$/.test(digits) ? `WNTR-${digits}` : s;
}

export function generateStripId() {
  for (let i = 0; i < 50; i++) {
    const id = `WNTR-${Math.floor(1000 + Math.random() * 9000)}`;
    try {
      if (!localStorage.getItem(KEY(id))) return id;
    } catch {
      return id;
    }
  }
  return `WNTR-${String(Date.now()).slice(-4)}`;
}

// data = { id, frames, mode: "unified" | "original", img: dataURL, createdAt }
export const saveHalf = (id, data) => localStorage.setItem(KEY(id), JSON.stringify(data));
export const loadHalf = (id) => {
  const raw = localStorage.getItem(KEY(id));
  return raw ? JSON.parse(raw) : null;
};

export function downloadHalfFile(id, data) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${id}.half.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export async function readHalfFile(file) {
  const data = JSON.parse(await file.text());
  if (!data?.id || !data?.img || !data?.frames) throw new Error("Invalid half file");
  return data;
}

export function downloadCanvas(canvas, name) {
  canvas.toBlob((blob) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }, "image/png");
}

/* ---------- One vertical half (filter + stickers baked in) ---------- */
export async function renderHalf({ shots, frames, css, stickers, stickerSize = 0.3 }) {
  const c = makeCanvas(CELL_W, CELL_H * frames);
  const ctx = c.getContext("2d");
  ctx.fillStyle = PLUM;
  ctx.fillRect(0, 0, c.width, c.height);

  const canFilter = "filter" in ctx; // Safari lacks canvas filters
  for (let i = 0; i < frames; i++) {
    const img = await loadImage(shots[i]);
    ctx.filter = canFilter ? css : "none";
    ctx.drawImage(img, 0, i * CELL_H, CELL_W, CELL_H);
  }
  ctx.filter = "none";

  ctx.fillStyle = INK;
  for (let i = 1; i < frames; i++) ctx.fillRect(0, i * CELL_H - 2, CELL_W, 4);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const s of stickers) {
    ctx.font = `${stickerSize * s.scale * CELL_W}px "Apple Color Emoji","Segoe UI Emoji",sans-serif`;
    ctx.fillText(s.emoji, s.x * CELL_W, s.y * c.height);
  }
  return { canvas: c, filterSupported: canFilter || css === "none" };
}

/* ---------- Combined strip ---------- */
// Fades the edge that touches the seam so a "unified" half melts into the shared backdrop.
function feather(img, edge, h) {
  const c = makeCanvas(CELL_W, h);
  const g = c.getContext("2d");
  g.drawImage(img, 0, 0, CELL_W, h);
  const right = edge === "right";
  const grad = g.createLinearGradient(right ? CELL_W - FEATHER : FEATHER, 0, right ? CELL_W : 0, 0);
  grad.addColorStop(0, "rgba(0,0,0,0)");
  grad.addColorStop(1, "rgba(0,0,0,1)");
  g.globalCompositeOperation = "destination-out";
  g.fillStyle = grad;
  g.fillRect(right ? CELL_W - FEATHER : 0, 0, FEATHER, h);
  return c;
}

export async function composeStrip({ leftSrc, rightSrc, leftMode = "original", rightMode = "original", id = "" }) {
  await document.fonts?.ready;
  const [L, R] = await Promise.all([loadImage(leftSrc), loadImage(rightSrc)]);
  const H = L.naturalHeight;
  const bothOriginal = leftMode === "original" && rightMode === "original";
  const gap = bothOriginal ? GAP : 0;
  const aw = CELL_W * 2 + gap;

  const out = makeCanvas(aw + PAD * 2, PAD + H + FOOT);
  const ctx = out.getContext("2d");
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, out.width, out.height);

  const ax = PAD;
  const ay = PAD;

  if (!bothOriginal) {
    const back = ctx.createLinearGradient(ax, ay, ax + aw, ay + H);
    back.addColorStop(0, "#2B1D33");
    back.addColorStop(0.5, "#5A2A47");
    back.addColorStop(1, "#1D3944");
    ctx.fillStyle = back;
    ctx.fillRect(ax, ay, aw, H);
  }

  const halves = [
    { img: L, mode: leftMode, x: ax, edge: "right" },
    { img: R, mode: rightMode, x: ax + CELL_W + gap, edge: "left" },
  ];
  for (const h of halves) {
    const src = h.mode === "unified" ? feather(h.img, h.edge, H) : h.img;
    ctx.drawImage(src, h.x, ay, CELL_W, H);
  }

  // one shared color wash across unified halves
  const wash = ctx.createLinearGradient(ax, ay, ax + aw, ay + H);
  wash.addColorStop(0, "rgba(108,229,232,0.35)");
  wash.addColorStop(1, "rgba(255,93,115,0.35)");
  ctx.save();
  ctx.globalCompositeOperation = "soft-light";
  ctx.fillStyle = wash;
  for (const h of halves) if (h.mode === "unified") ctx.fillRect(h.x, ay, CELL_W, H);
  ctx.restore();

  ctx.textAlign = "center";
  ctx.fillStyle = INK;
  ctx.font = `800 36px ${SERIF}`;
  ctx.fillText(`❄ winter break ${new Date().getFullYear()}`, out.width / 2, ay + H + 58);
  if (id) {
    ctx.fillStyle = CORAL;
    ctx.font = `700 24px ${SERIF}`;
    ctx.fillText(`#${id}`, out.width / 2, ay + H + 92);
  }
  return out;
}

/* ---------- 9:16 Instagram Story (1080x1920) ---------- */
export async function composeStory(strip, id = "") {
  await document.fonts?.ready;
  const W = 1080;
  const H = 1920;
  const c = makeCanvas(W, H);
  const ctx = c.getContext("2d");
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, W, H);

  const glow = (x, y, r, rgb) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb},0.35)`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  };
  glow(160, 200, 800, "255,93,115");
  glow(960, 1700, 900, "108,229,232");

  ctx.fillStyle = "rgba(251,246,238,0.55)";
  for (let i = 0; i < 70; i++) {
    const x = (Math.sin(i * 91.7) * 0.5 + 0.5) * W;
    const y = (Math.sin(i * 47.3 + 1) * 0.5 + 0.5) * H;
    ctx.beginPath();
    ctx.arc(x, y, 2 + ((i * 7) % 5), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.textAlign = "center";
  ctx.fillStyle = FROST;
  ctx.font = `700 34px ${SERIF}`;
  ctx.fillText("WINTER BREAK · TWO HALVES, ONE STRIP", W / 2, 250);

  // keep inside Instagram's UI-safe zone (y 300–1560)
  const availW = W - 200;
  const availH = 1260;
  const s = Math.min(availW / strip.width, availH / strip.height);
  const dw = strip.width * s;
  const dh = strip.height * s;
  ctx.save();
  ctx.translate(W / 2, 300 + availH / 2);
  ctx.rotate(-0.02);
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 50;
  ctx.shadowOffsetY = 24;
  ctx.drawImage(strip, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();

  if (id) {
    ctx.fillStyle = CORAL;
    ctx.font = `800 54px ${SERIF}`;
    ctx.fillText(`#${id}`, W / 2, 1640);
  }
  ctx.fillStyle = "rgba(251,246,238,0.6)";
  ctx.font = `500 30px ${SERIF}`;
  ctx.fillText("made at FrostedBooth ❄", W / 2, 1690);
  return c;
}