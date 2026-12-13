import { getTheme } from "../data/stripThemes.js";

export const L = { cellW: 480, cellH: 600, gap: 16, M: 56, T: 56, bandB: 36, foot: 214, nordic: 56 };
export const STICKER_SIZE = 0.3; // fraction of one half's width at scale 1 (matches StickerLayer)

const SERIF = '"Fraunces", Georgia, serif';
const EMOJI = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';

const mk = (w, h) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};

export const rgba = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};
const isDark = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) < 128;
};
const rng = (seed) => () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;

function rr(ctx, x, y, w, h, r, begin = true) {
  r = Math.min(r, w / 2, h / 2);
  if (begin) ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/* ---------- image cache ---------- */
const cache = new Map();
export function loadImg(src) {
  if (!src) return Promise.resolve(null);
  if (typeof src !== "string") return Promise.resolve(src); // canvas / image
  if (cache.has(src)) return cache.get(src);
  const p = new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = src;
  });
  p.catch(() => cache.delete(src));
  cache.set(src, p);
  if (cache.size > 16) cache.delete(cache.keys().next().value);
  return p;
}

/* ---------- layout ---------- */
export function getLayout(frames, theme) {
  const photoH = frames * L.cellH + (frames - 1) * L.gap;
  const extra = theme?.extras?.nordic ? L.nordic : 0;
  const W = L.M * 2 + L.cellW * 2;
  const by = L.T;
  return {
    W,
    H: by + photoH + L.bandB + L.foot + extra,
    bx: L.M,
    by,
    bw: L.cellW * 2,
    bh: photoH,
    photoH,
    footTop: by + photoH + L.bandB,
  };
}

/* ---------- one partner's vertical half (photos + filter only; stickers stay separate) ---------- */
export async function buildHalf({ shots, frames, filterCss = "none", themeId, tag = "" }) {
  const th = getTheme(themeId);
  const c = mk(L.cellW, frames * L.cellH + (frames - 1) * L.gap);
  const ctx = c.getContext("2d");
  const canFilter = "filter" in ctx;
  for (let i = 0; i < frames; i++) {
    const y = i * (L.cellH + L.gap);
    const img = shots[i] ? await loadImg(shots[i]) : null;
    if (img) {
      ctx.filter = canFilter ? filterCss : "none";
      ctx.drawImage(img, 0, y, L.cellW, L.cellH);
      ctx.filter = "none";
    } else {
      ctx.fillStyle = th.photoBg;
      ctx.fillRect(0, y, L.cellW, L.cellH);
      ctx.fillStyle = rgba(th.ink, 0.3);
      ctx.font = `800 60px ${SERIF}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`${tag ? tag + " " : ""}#${i + 1}`, L.cellW / 2, y + L.cellH / 2);
    }
  }
  return { canvas: c, filterSupported: canFilter || filterCss === "none" };
}

/* ---------- decorations ---------- */
function flake(ctx, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineWidth = Math.max(1.5, r / 6);
  ctx.lineCap = "round";
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    ctx.moveTo(0, -r * 0.55);
    ctx.lineTo(r * 0.28, -r * 0.8);
    ctx.moveTo(0, -r * 0.55);
    ctx.lineTo(-r * 0.28, -r * 0.8);
    ctx.stroke();
  }
  ctx.restore();
}

function heart(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.9);
  ctx.bezierCurveTo(x - s * 1.5, y - s * 0.1, x - s * 0.7, y - s * 1.1, x, y - s * 0.35);
  ctx.bezierCurveTo(x + s * 0.7, y - s * 1.1, x + s * 1.5, y - s * 0.1, x, y + s * 0.9);
  ctx.closePath();
  ctx.fill();
}

function sparkle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.closePath();
  ctx.fill();
}

function paintPattern(ctx, o) {
  const { kind, W, H, margin, maxY, color, color2 } = o;
  if (!kind || kind === "none") return;
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  if (kind === "sprockets") {
    for (const x of [margin / 2, W - margin / 2])
      for (let y = 22; y < H - 30; y += 58) {
        rr(ctx, x - 11, y, 22, 32, 7);
        ctx.fill();
      }
  } else if (kind === "checkerboard") {
    const q = 12;
    const ring = 24;
    for (let r = 0; r * q < H; r++)
      for (let c = 0; c * q < W; c++) {
        const x = c * q;
        const y = r * q;
        if ((x < ring || y < ring || x + q > W - ring || y + q > H - ring) && (r + c) % 2 === 0)
          ctx.fillRect(x, y, q, q);
      }
  } else if (kind === "dots") {
    ctx.globalAlpha *= 0.6;
    let row = 0;
    for (let y = 18; y < maxY; y += 26, row++)
      for (let x = (row % 2 ? 13 : 0) + 14; x < W; x += 26) {
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
  } else if (kind === "airmail") {
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.rect(24, 24, W - 48, H - 48);
    ctx.clip("evenodd");
    ctx.lineWidth = 16;
    for (let i = 0; i * 30 < W + H + 60; i++) {
      const x0 = i * 30 - H;
      ctx.strokeStyle = i % 2 ? color2 : color;
      ctx.beginPath();
      ctx.moveTo(x0, H);
      ctx.lineTo(x0 + H, 0);
      ctx.stroke();
    }
  } else if (kind === "snowflakes") {
    const rnd = rng(7);
    let row = 0;
    ctx.globalAlpha *= 0.8;
    for (let y = 30; y < maxY - 10; y += 66, row++)
      for (let x = (row % 2 ? 34 : 0) + 30; x < W; x += 68)
        flake(ctx, x + (rnd() - 0.5) * 10, y + (rnd() - 0.5) * 10, 8 + rnd() * 6);
  } else if (kind === "diagonal-stripes") {
    ctx.lineCap = "butt";
    ctx.globalAlpha *= 0.3;
    ctx.lineWidth = 12;
    for (let k = -maxY; k < W + maxY; k += 34) {
      ctx.beginPath();
      ctx.moveTo(k, 0);
      ctx.lineTo(k + maxY, maxY);
      ctx.stroke();
    }
    ctx.strokeStyle = color2;
    ctx.globalAlpha *= 0.7;
    ctx.lineWidth = 3;
    for (let k = -maxY + 17; k < W + maxY; k += 34) {
      ctx.beginPath();
      ctx.moveTo(k, 0);
      ctx.lineTo(k + maxY, maxY);
      ctx.stroke();
    }
  } else if (kind === "hearts-mini") {
    ctx.globalAlpha *= 0.42;
    let row = 0;
    for (let y = 26; y < maxY - 6; y += 40, row++)
      for (let c = 0, x = (row % 2 ? 20 : 0) + 20; x < W; x += 40, c++) heart(ctx, x, y, 5 + ((row + c) % 3 === 0 ? 2 : 0));
  } else if (kind === "stars-twinkle") {
    const rnd = rng(23);
    ctx.globalAlpha *= 0.5;
    let row = 0;
    for (let y = 28; y < maxY - 8; y += 54, row++)
      for (let x = (row % 2 ? 28 : 0) + 26; x < W; x += 56) {
        const big = rnd() < 0.25;
        sparkle(ctx, x + (rnd() - 0.5) * 14, y + (rnd() - 0.5) * 14, big ? 13 : 6 + rnd() * 3);
      }
  } else if (kind === "gingham-plaid") {
    ctx.globalAlpha *= 0.14;
    for (let x = 0; x < W; x += 48) ctx.fillRect(x, 0, 24, maxY);
    for (let y = 0; y < maxY; y += 48) ctx.fillRect(0, y, W, 24);
  } else if (kind === "wave-zig") {
    ctx.globalAlpha *= 0.4;
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    let row = 0;
    for (let y = 22; y < maxY - 6; y += 30, row++) {
      ctx.beginPath();
      for (let x = -10; x <= W + 10; x += 6) {
        const yy =
          row % 2
            ? y + (Math.abs(((x / 16) % 2) - 1) - 0.5) * 12
            : y + Math.sin((x / 22) * Math.PI + row) * 6;
        if (x === -10) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
  } else if (kind === "polaroid-grid") {
    ctx.globalAlpha *= 0.45;
    ctx.lineWidth = 2;
    for (let y = 42; y < maxY; y += 84)
      for (let x = 42; x < W; x += 84) {
        ctx.beginPath();
        ctx.moveTo(x - 7, y);
        ctx.lineTo(x + 7, y);
        ctx.moveTo(x, y - 7);
        ctx.lineTo(x, y + 7);
        ctx.stroke();
        ctx.fillRect(x + 40.5, y + 40.5, 3, 3);
      }
  }
  ctx.restore();
}

function nordic(ctx, W, y, h, th, color) {
  ctx.save();
  ctx.fillStyle = th.accent2;
  ctx.fillRect(0, y + 5, W, 5);
  ctx.fillRect(0, y + h - 10, W, 5);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  const cy = y + h / 2;
  let i = 0;
  for (let x = 22; x < W; x += 34, i++) {
    if (i % 2 === 0) flake(ctx, x, cy, 11);
    else {
      ctx.beginPath();
      ctx.moveTo(x, cy - 8);
      ctx.lineTo(x + 7, cy);
      ctx.lineTo(x, cy + 8);
      ctx.lineTo(x - 7, cy);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

function postmark(ctx, cx, cy, r, color, date) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.18);
  ctx.globalAlpha = 0.75;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, r - 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `800 17px ${SERIF}`;
  ctx.fillText("AIR MAIL", 0, -10);
  ctx.font = `600 13px ${SERIF}`;
  ctx.fillText(date || "WINTER BREAK", 0, 14);
  ctx.lineWidth = 3;
  for (let k = 0; k < 4; k++) {
    ctx.beginPath();
    for (let x = -r - 150; x <= -r - 6; x += 6) {
      const y = -24 + k * 16 + Math.sin(x / 9) * 4;
      if (x === -r - 150) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

let grain;
function grainTile() {
  if (grain) return grain;
  const c = mk(180, 180);
  const x = c.getContext("2d");
  const d = x.createImageData(180, 180);
  const r = rng(11);
  for (let i = 0; i < d.data.length; i += 4) {
    d.data[i] = d.data[i + 1] = d.data[i + 2] = r() < 0.5 ? 0 : 70;
    d.data[i + 3] = r() * 16;
  }
  x.putImageData(d, 0, 0);
  return (grain = c);
}

function fit(ctx, text, weight, size, maxW) {
  let s = size;
  do {
    ctx.font = `${weight} ${s}px ${SERIF}`;
    if (ctx.measureText(text).width <= maxW) break;
    s -= 2;
  } while (s > 16);
}

const stamp = () =>
  new Date().toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" }).toUpperCase();

/* ---------- the strip ---------- */
// left/right: { src: dataURL | canvas | null, stickers: [] }. Left = Partner 1, right = Partner 2.
export async function renderStripCanvas({ design, left, right, id = "", scale = 1 }) {
  const th = getTheme(design.themeId);
  const ex = th.extras;
  const border = design.borderColor || th.border;
  const g = getLayout(design.frames, th);
  try {
    await Promise.all([document.fonts.load(`800 40px Fraunces`), document.fonts.load(`600 24px Fraunces`)]);
  } catch {
    /* fall back to Georgia */
  }
  const [imgL, imgR] = await Promise.all([loadImg(left?.src), loadImg(right?.src)]);

  const c = mk(Math.round(g.W * scale), Math.round(g.H * scale));
  const ctx = c.getContext("2d");
  ctx.scale(scale, scale);

  // paper + grain
  ctx.fillStyle = th.bg;
  ctx.fillRect(0, 0, g.W, g.H);
  if (ex.grain) {
    ctx.fillStyle = ctx.createPattern(grainTile(), "repeat");
    ctx.fillRect(0, 0, g.W, g.H);
  }

  // pattern overlay (only in the paper border, never over photos)
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, g.W, g.H);
  rr(ctx, g.bx, g.by, g.bw, g.bh, 0, false);
  ctx.clip("evenodd");
  paintPattern(ctx, {
    kind: design.pattern, W: g.W, H: g.H, margin: L.M, maxY: g.footTop, color: border, color2: th.accent2,
  });
  ctx.restore();

  if (ex.nordic) {
    nordic(ctx, g.W, 0, L.T, th, border);
    nordic(ctx, g.W, g.H - L.nordic, L.nordic, th, border);
  }

  // frame lines
  const ringOk = ["none", "dots", "snowflakes", "hearts-mini", "stars-twinkle", "gingham-plaid", "wave-zig", "polaroid-grid", "diagonal-stripes"].includes(design.pattern);
  if (ex.frame === "ring" && ringOk) {
    ctx.save();
    ctx.strokeStyle = border;
    ctx.lineWidth = 4;
    if (ex.neon) {
      ctx.shadowColor = border;
      ctx.shadowBlur = 14;
    }
    rr(ctx, 16, 16, g.W - 32, g.H - 32, design.rounded ? 30 : 4);
    ctx.stroke();
    ctx.restore();
  }
  if (ex.frame === "hairline") {
    ctx.save();
    ctx.strokeStyle = border;
    ctx.lineWidth = 2;
    rr(ctx, 20, 20, g.W - 40, g.H - 40, 0);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.7;
    rr(ctx, g.bx - 12, g.by - 12, g.bw + 24, g.bh + 24, 0);
    ctx.stroke();
    ctx.restore();
  }

  // photo rows: each row = left cell + seam + right cell
  const cx = g.bx + L.cellW;
  const amp = 10;
  const radius = design.rounded ? 26 : 0;

  for (let i = 0; i < design.frames; i++) {
    const y = g.by + i * (L.cellH + L.gap);
    const sy = i * (L.cellH + L.gap);

    const side = (img, dx, label) => {
      if (img) ctx.drawImage(img, 0, sy, L.cellW, L.cellH, dx, y, L.cellW, L.cellH);
      else {
        ctx.fillStyle = th.photoBg;
        ctx.fillRect(dx, y, L.cellW, L.cellH);
        ctx.fillStyle = rgba(th.ink, 0.35);
                ctx.font = `800 56px ${SERIF}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`${dx === g.bx ? "P1" : "P2"} #${i + 1}`, dx + L.cellW / 2, y + L.cellH / 2);
      }
    };
    const zig = (which) => {
      const edge = which === "L" ? g.bx - 4 : g.bx + g.bw + 4;
      ctx.beginPath();
      ctx.moveTo(edge, y);
      for (let k = 0, yy = 0; yy < L.cellH + 18; k++, yy += 18) {
        const x = which === "L" ? cx - (k % 2 ? amp : 0) : cx + (k % 2 ? 0 : amp);
        ctx.lineTo(x, y + Math.min(yy, L.cellH));
      }
      ctx.lineTo(edge, y + L.cellH);
      ctx.closePath();
    };

    ctx.save();
    rr(ctx, g.bx, y, g.bw, L.cellH, radius);
    ctx.clip();
    if (design.seam === "zigzag-tear") {
      ctx.save(); zig("L"); ctx.clip(); side(imgL, g.bx, "PARTNER 1"); ctx.restore();
      ctx.save(); zig("R"); ctx.clip(); side(imgR, cx, "PARTNER 2"); ctx.restore();
    } else {
      side(imgL, g.bx, "PARTNER 1");
      side(imgR, cx, "PARTNER 2");
    }
    if (design.seam === "thin-line") {
      ctx.fillStyle = th.bg;
      ctx.fillRect(cx - 1.5, y, 3, L.cellH);
    }
    if (design.bgMode === "unified") {
      const gr = ctx.createLinearGradient(g.bx, g.by, g.bx + g.bw, g.by + g.bh);
      gr.addColorStop(0, rgba(border, 0.6));
      gr.addColorStop(1, rgba(th.accent2, 0.6));
      ctx.fillStyle = gr;
      ctx.globalCompositeOperation = "soft-light";
      ctx.fillRect(g.bx, y, g.bw, L.cellH);
      ctx.globalCompositeOperation = "color";
      ctx.globalAlpha = 0.22;
      ctx.fillRect(g.bx, y, g.bw, L.cellH);
    }
    ctx.restore();
  }

  // stickers (positions are fractions of each partner's half)
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const drawStickers = (list, dx) => {
    for (const s of list || []) {
      ctx.font = `${STICKER_SIZE * s.scale * L.cellW}px ${EMOJI}`;
      ctx.fillText(s.emoji, dx + s.x * L.cellW, g.by + s.y * g.photoH);
    }
  };
  drawStickers(left?.stickers, g.bx);
  drawStickers(right?.stickers, cx);

  // footer
  const ft = g.footTop;
  const date = design.showDate ? stamp() : "";
  const midX = ex.postmark ? g.W * 0.36 : g.W / 2;
  const maxW = ex.postmark ? g.W * 0.56 : g.W - L.M * 2 - 20;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "center";

  if (ex.ticket) {
    ctx.save();
    ctx.strokeStyle = rgba(th.ink, 0.4);
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 9]);
    ctx.beginPath();
    ctx.moveTo(26, ft);
    ctx.lineTo(g.W - 26, ft);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = rgba(th.ink, 0.6);
    ctx.font = `700 16px ${SERIF}`;
    ctx.textAlign = "left";
    ctx.fillText("ADMIT TWO", L.M + 8, ft + 34);
    ctx.textAlign = "right";
    ctx.fillText("WINTER BREAK", g.W - L.M - 8, ft + 34);
    ctx.textAlign = "center";
    const r = rng([...(id || "WNTR")].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7));
    ctx.fillStyle = th.ink;
    for (let x = g.W / 2 - 130; x < g.W / 2 + 130; ) {
      const w = 1 + Math.floor(r() * 4);
      ctx.fillRect(x, ft + 160, w, 24);
      x += w + 2 + Math.floor(r() * 3);
    }
  }

  if (design.caption) {
    ctx.save();
    fit(ctx, design.caption, 800, 46, maxW);
    ctx.fillStyle = th.ink;
    if (ex.neon) {
      ctx.shadowColor = th.accent2;
      ctx.shadowBlur = 18;
    }
    ctx.fillText(design.caption, midX, ft + 70);
    ctx.restore();
  }
  const cities = [design.city1, design.city2].filter(Boolean).join("  ↔  ");
  if (cities) {
    fit(ctx, cities, 600, 28, maxW);
    ctx.fillStyle = ex.neon ? th.accent2 : border;
    ctx.fillText(cities, midX, ft + 114);
  }
  const meta = [date, id && `#${id}`].filter(Boolean).join("  ·  ");
  if (meta) {
    ctx.font = `600 22px ${SERIF}`;
    ctx.fillStyle = rgba(th.ink, 0.7);
    ctx.fillText(meta, midX, ft + 150);
  }
    if (ex.postmark) postmark(ctx, g.W - L.M - 80, ft + 96, 60, th.ink, date);

  // HalfFrame stamp (subtle)
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = rgba(th.ink, 0.5);
  if ("letterSpacing" in ctx) ctx.letterSpacing = "3px";
  ctx.font = `800 15px ${SERIF}`;
  ctx.fillText("HALFFRAME  ·  @halfframe.app", g.W / 2, ft + 204);
  ctx.restore();

  // ticket punch-outs (real transparency)
  if (ex.ticket) {
    ctx.globalCompositeOperation = "destination-out";
    for (const x of [0, g.W]) {
      ctx.beginPath();
      ctx.arc(x, ft, 18, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
  }
  return c;
}

/* ---------- 1080x1920 Instagram Story ---------- */
export async function renderStory({ strip, design, id = "" }) {
  const th = getTheme(design.themeId);
  const border = design.borderColor || th.border;
  const W = 1080;
  const H = 1920;
  const c = mk(W, H);
  const ctx = c.getContext("2d");
  const dark = isDark(th.bg);

  ctx.fillStyle = th.bg;
  ctx.fillRect(0, 0, W, H);
  const glow = (x, y, r, col, a) => {
    const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, rgba(col, a));
    gr.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, W, H);
  };
  glow(140, 220, 950, border, 0.3);
  glow(960, 1700, 1050, th.accent2, 0.28);

  ctx.save();
  ctx.globalAlpha = ["diagonal-stripes", "hearts-mini", "stars-twinkle", "gingham-plaid", "wave-zig", "polaroid-grid"].includes(design.pattern) ? 0.75 : 0.2;  paintPattern(ctx, { kind: design.pattern, W, H, margin: 90, maxY: H, color: border, color2: th.accent2 });
  ctx.restore();

  const r = rng(5);
  ctx.fillStyle = dark ? "rgba(255,255,255,0.6)" : rgba(border, 0.4);
  for (let i = 0; i < 80; i++) {
    ctx.beginPath();
    ctx.arc(r() * W, r() * H, 2 + r() * 4, 0, Math.PI * 2);
    ctx.fill();
  }
  if (!["sprockets", "checkerboard", "airmail"].includes(design.pattern)) {
    ctx.strokeStyle = rgba(border, 0.6);
    ctx.lineWidth = 3;
    rr(ctx, 40, 40, W - 80, H - 80, design.rounded ? 48 : 8);
    ctx.stroke();
  }

  try {
    await document.fonts.load(`800 40px Fraunces`);
  } catch {
    /* ignore */
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  if ("letterSpacing" in ctx) ctx.letterSpacing = "8px";
  ctx.fillStyle = border;
  ctx.font = `800 40px ${SERIF}`;
  ctx.fillText("HALFFRAME", W / 2, 190);
  if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
  const sub = [design.city1, design.city2].filter(Boolean).join("  ↔  ") || design.caption;
  if (sub) {
    ctx.fillStyle = rgba(th.ink, 0.85);
    fit(ctx, sub, 600, 32, W - 220);
    ctx.fillText(sub, W / 2, 246);
  }

  const s = Math.min(860 / strip.width, 1320 / strip.height);
  const dw = strip.width * s;
  const dh = strip.height * s;
  ctx.save();
  ctx.translate(W / 2, 960);
  ctx.rotate(-0.015);
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 50;
  ctx.shadowOffsetY = 24;
  ctx.drawImage(strip, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();

  ctx.fillStyle = border;
  ctx.font = `800 48px ${SERIF}`;
  if (id) ctx.fillText(`#${id}`, W / 2, 1740);
  ctx.fillStyle = rgba(th.ink, 0.6);
  ctx.font = `600 28px ${SERIF}`;
  ctx.fillText("made with HalfFrame · @halfframe.app", W / 2, 1795);
  return c;
}

// Exports both: the standalone vertical strip (scale 2 = high-res) and the 9:16 Story.
export async function exportStripAndStory({ design, left, right, id = "", scale = 2 }) {
  const strip = await renderStripCanvas({ design, left, right, id, scale });
  const story = await renderStory({ strip, design, id });
  return { strip, story };
}