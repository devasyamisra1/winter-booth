import { downloadBlob } from "./vaultStorage.js";

// -> "shared" | "downloaded" | "cancelled"
export async function shareImage(blob, name, title = "HalfFrame") {
  try {
    const file = new File([blob], name, { type: blob.type || "image/png" });
    if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title });
      return "shared";
    }
  } catch (e) {
    if (e?.name === "AbortError") return "cancelled";
    /* any other failure: fall back to download */
  }
  downloadBlob(blob, name);
  return "downloaded";
}