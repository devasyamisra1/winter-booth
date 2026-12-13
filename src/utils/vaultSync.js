import { cloudEnabled, fetchStatus, fetchCompleted } from "./stripStorage.js";
import { listWaiting, untrackWaiting, saveCompleted, blobFromDataUrl, thumbFromBlob } from "./vaultStorage.js";

// Returns the IDs that were newly completed and saved to this device's Vault.
export async function syncWaiting() {
  const done = [];
  if (!cloudEnabled) return done;
  for (const w of listWaiting()) {
    try {
      const st = await fetchStatus(w.id);
      if (st.state === "expired") {
        untrackWaiting(w.id);
        continue;
      }
      if (st.state === "missing") {
        if (w.cloud) untrackWaiting(w.id);
        continue;
      }
      if (st.state !== "completed") continue;

      const res = await fetchCompleted(w.id);
      if (!res?.completed) continue;
      const c = res.completed;
      const [stripBlob, storyBlob] = await Promise.all([blobFromDataUrl(c.strip), blobFromDataUrl(c.story)]);
      const thumbBlob = await thumbFromBlob(stripBlob);
      await saveCompleted({
        id: w.id,
        frames: c.frames || w.frames,
        themeId: c.themeId || w.themeId,
        stripBlob,
        storyBlob,
        thumbBlob,
        role: "p1",
        createdAt: Date.parse(res.completed_at) || Date.now(),
      });
      done.push(w.id);
    } catch (e) {
      console.error(e);
    }
  }
  return done;
}