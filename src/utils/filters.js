export const PHOTO_FILTERS = {
  original: { label: "Original", css: "none" },
  frost: { label: "Frost", css: "brightness(1.06) contrast(1.04) saturate(0.85) hue-rotate(8deg)" },
  rosy: { label: "Rosy", css: "brightness(1.04) contrast(1.03) saturate(1.18) sepia(0.16) hue-rotate(-10deg)" },
  cocoa: { label: "Cocoa", css: "brightness(0.95) contrast(1.12) saturate(0.82) sepia(0.34)" },
  film: { label: "Film", css: "brightness(1.02) contrast(1.16) saturate(1.12) sepia(0.18)" },
  noir: { label: "Noir", css: "grayscale(1) contrast(1.22) brightness(0.98)" },
};

export const FILTER_IDS = Object.keys(PHOTO_FILTERS);

const ALIAS = { none: "original", rose: "rosy" }; // old saved drafts / halves

export function normalizeFilterId(id) {
  const k = String(id || "").toLowerCase().trim();
  const m = ALIAS[k] || k;
  return PHOTO_FILTERS[m] ? m : "original";
}

export const getCssFilter = (id) => PHOTO_FILTERS[normalizeFilterId(id)].css;

/* ---------- canvas support test (Safari ignores ctx.filter silently) ---------- */
let canvasFilterOk;
export function supportsCanvasFilter() {
  if (canvasFilterOk !== undefined) return canvasFilterOk;
  try {
    const src = document.createElement("canvas");
    src.width = src.height = 1;
    const sx = src.getContext("2d");
    sx.fillStyle = "#ff0000";
    sx.fillRect(0, 0, 1, 1);
    const dst = document.createElement("canvas");
    dst.width = dst.height = 1;
    const dx = dst.getContext("2d");
    if (typeof dx.filter === "undefined") return (canvasFilterOk = false);
    dx.filter = "grayscale(1)";
    dx.drawImage(src, 0, 0);
    const d = dx.getImageData(0, 0, 1, 1).data;
    canvasFilterOk = d[0] < 250 && Math.abs(d[0] - d[1]) < 8; // pure red became gray
  } catch {
    canvasFilterOk = false;
  }
  return canvasFilterOk;
}

/* ---------- pixel fallback: CSS filter string -> one 3x4 color matrix ---------- */
const IDENT = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];

// result = O applied after M (both 3x4, row-major, last column = offset)
function mul(O, M) {
  const R = new Array(12);
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 4; j++) {
      let s = 0;
      for (let k = 0; k < 3; k++) s += O[i * 4 + k] * M[k * 4 + j];
      R[i * 4 + j] = s + (j === 3 ? O[i * 4 + 3] : 0);
    }
  }
  return R;
}

const m3 = (a) => [a[0], a[1], a[2], 0, a[3], a[4], a[5], 0, a[6], a[7], a[8], 0];

function opMatrix(name, v) {
  const clamp01 = (x) => Math.min(1, Math.max(0, x));
  if (name === "brightness") return [v, 0, 0, 0, 0, v, 0, 0, 0, 0, v, 0];
  if (name === "contrast") {
    const o = 127.5 * (1 - v);
    return [v, 0, 0, o, 0, v, 0, o, 0, 0, v, o];
  }
  if (name === "grayscale") {
    const k = 1 - clamp01(v);
    return m3([
      0.2126 + 0.7874 * k, 0.7152 - 0.7152 * k, 0.0722 - 0.0722 * k,
      0.2126 - 0.2126 * k, 0.7152 + 0.2848 * k, 0.0722 - 0.0722 * k,
      0.2126 - 0.2126 * k, 0.7152 - 0.7152 * k, 0.0722 + 0.9278 * k,
    ]);
  }
  if (name === "sepia") {
    const k = 1 - clamp01(v);
    return m3([
      0.393 + 0.607 * k, 0.769 - 0.769 * k, 0.189 - 0.189 * k,
      0.349 - 0.349 * k, 0.686 + 0.314 * k, 0.168 - 0.168 * k,
      0.272 - 0.272 * k, 0.534 - 0.534 * k, 0.131 + 0.869 * k,
    ]);
  }
  if (name === "saturate") {
    const s = Math.max(0, v);
    return m3([
      0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s,
      0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s,
      0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s,
    ]);
  }
  if (name === "hue-rotate") {
    const a = (v * Math.PI) / 180;
    const c = Math.cos(a);
    const s = Math.sin(a);
    return m3([
      0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928,
      0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.14, 0.072 - c * 0.072 - s * 0.283,
      0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072,
    ]);
  }
  return IDENT;
}

export function applyCssFilterToImageData(imageData, css) {
  let M = IDENT;
  const re = /([a-z-]+)\(\s*(-?[\d.]+)(deg|%)?\s*\)/g;
  let m;
  while ((m = re.exec(css))) {
    let v = parseFloat(m[2]);
    if (m[3] === "%") v /= 100;
    M = mul(opMatrix(m[1], v), M);
  }
  const d = imageData.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    d[i] = M[0] * r + M[1] * g + M[2] * b + M[3];
    d[i + 1] = M[4] * r + M[5] * g + M[6] * b + M[7];
    d[i + 2] = M[8] * r + M[9] * g + M[10] * b + M[11];
  }
  return imageData;
}

// Draws img into ctx with the chosen filter. Works with or without ctx.filter support.
export function drawFiltered(ctx, img, dx, dy, dw, dh, filterId) {
  const css = getCssFilter(filterId);
  if (css === "none") {
    ctx.drawImage(img, dx, dy, dw, dh);
    return;
  }
  if (supportsCanvasFilter()) {
    ctx.save();
    ctx.filter = css;
    ctx.drawImage(img, dx, dy, dw, dh);
    ctx.restore();
    return;
  }
  const w = Math.max(1, Math.round(dw));
  const h = Math.max(1, Math.round(dh));
  const t = document.createElement("canvas");
  t.width = w;
  t.height = h;
  const tx = t.getContext("2d");
  tx.drawImage(img, 0, 0, w, h);
  tx.putImageData(applyCssFilterToImageData(tx.getImageData(0, 0, w, h), css), 0, 0);
  ctx.drawImage(t, dx, dy, dw, dh);
}