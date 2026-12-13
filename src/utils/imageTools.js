let webpOk;
export function supportsWebpEncode() {
  if (webpOk !== undefined) return webpOk;
  try {
    const c = document.createElement("canvas");
    c.width = c.height = 1;
    webpOk = c.toDataURL("image/webp").startsWith("data:image/webp");
  } catch {
    webpOk = false;
  }
  return webpOk;
}

// type: "image/jpeg" (default) | "image/webp" | "auto" (WebP if supported, else JPEG)
export function compressCanvas(src, { maxSide = 1080, quality = 0.82, type = "image/jpeg" } = {}) {
  const w = src.width;
  const h = src.height;
  const s = Math.min(1, maxSide / Math.max(w, h));
  let c = src;
  if (s < 1) {
    c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w * s));
    c.height = Math.max(1, Math.round(h * s));
    const x = c.getContext("2d");
    x.imageSmoothingQuality = "high";
    x.drawImage(src, 0, 0, c.width, c.height);
  }
  const mime = type === "auto" ? (supportsWebpEncode() ? "image/webp" : "image/jpeg") : type;
  return c.toDataURL(mime, quality);
}

// Decodes an uploaded photo (EXIF-rotated) straight into a canvas no larger than maxSide
export async function fileToCanvas(file, maxSide = 1080) {
  let src = null;
  let w = 0;
  let h = 0;
  let cleanup = () => {};

  try {
    if (typeof createImageBitmap === "function") {
      src = await createImageBitmap(file, { imageOrientation: "from-image" });
      w = src.width;
      h = src.height;
      cleanup = () => src.close?.();
    }
  } catch {
    src = null;
  }

  if (!src) {
    const url = URL.createObjectURL(file);
    cleanup = () => URL.revokeObjectURL(url);
    try {
      src = await new Promise((res, rej) => {
        const i = new Image();
        i.onload = () => res(i);
        i.onerror = rej;
        i.src = url;
      });
    } catch (e) {
      cleanup();
      throw e;
    }
    w = src.naturalWidth;
    h = src.naturalHeight;
  }

  const s = Math.min(1, maxSide / Math.max(w, h));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w * s));
  c.height = Math.max(1, Math.round(h * s));
  const x = c.getContext("2d");
  x.imageSmoothingQuality = "high";
  x.drawImage(src, 0, 0, c.width, c.height);
  cleanup();
  return c;
}