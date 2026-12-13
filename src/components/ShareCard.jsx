import { useEffect, useRef, useState } from "react";
import { Pill, Label } from "./StripCustomizer.jsx";
import { copyText, partnerLink } from "../utils/stripId.js";
import { track } from "../utils/analytics.js";

const PRESETS = [
  {
    key: "couple",
    label: "Couple",
    body: "I shot my half of our photo strip 📸 Now it’s your turn. Shoot yours and we’ll make one frame together 💞",
  },
  {
    key: "pose",
    label: "Pose challenge",
    body: "Pose challenge! 📸 I took my half. Match my pose, shoot your half, and let’s see if our two halves line up 😄",
  },
  {
    key: "bestie",
    label: "Bestie / distance",
    body: "Miss you! 🫶 I started a photo strip for us. Add your half from wherever you are and we’ll be in one frame, even from far away.",
  },
];

export function buildMessage(presetKey, note, id) {
  const p = PRESETS.find((x) => x.key === presetKey) || PRESETS[0];
  const n = note.replace(/\s+/g, " ").trim();
  const lines = [p.body];
  if (n) lines.push("", n);
  lines.push("", `Shoot your half here: ${partnerLink(id)}`, `Strip ID: ${id}`);
  return lines.join("\n");
}

export default function ShareCard({ id }) {
  const [preset, setPreset] = useState("couple");
  const [note, setNote] = useState("");
  const [done, setDone] = useState(null); // "copy" | "share" | "fail"
  const timer = useRef(null);
  const message = buildMessage(preset, note, id);

  useEffect(() => () => clearTimeout(timer.current), []);

  const flash = (kind) => {
    setDone(kind);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setDone(null), 2400);
  };

  const copy = async () => {
    const ok = await copyText(message);
    flash(ok ? "copy" : "fail");
    if (ok) track("share_message_copied", { preset });
  };

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: "HalfFrame", text: message });
        track("share_message_shared", { preset, method: "native" });
      } catch (e) {
        if (e?.name !== "AbortError") flash((await copyText(message)) ? "share" : "fail");
      }
      return;
    }
    const ok = await copyText(message);
    flash(ok ? "share" : "fail");
    if (ok) track("share_message_shared", { preset, method: "clipboard" });
  };

  return (
    <div className="space-y-4 rounded-2xl border border-cream/15 bg-plum-soft p-4">
      <div>
        <Label>Send it to Partner 2</Label>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <Pill key={p.key} active={preset === p.key} onClick={() => setPreset(p.key)}>
              {p.label}
            </Pill>
          ))}
        </div>
      </div>

      <div>
        <label htmlFor="share-note" className="mb-1.5 block text-xs font-bold uppercase tracking-widest text-cream/60">
          Add a short note (optional)
        </label>
        <input
          id="share-note"
          value={note}
          maxLength={100}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Pick your best angle 😉"
          className="min-h-11 w-full rounded-xl border border-cream/20 bg-plum px-4 py-2 text-cream placeholder:text-cream/40 focus:border-frost focus:outline-none"
        />
      </div>

      <div>
        <p className="mb-1.5 text-xs font-bold uppercase tracking-widest text-cream/60">Preview</p>
        <div className="whitespace-pre-wrap break-words rounded-2xl rounded-bl-sm border border-frost/30 bg-frost/10 p-4 text-sm leading-relaxed text-cream">
          {message}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={copy} className="shutter-btn min-h-11 px-5 py-2 text-sm font-bold">
          {done === "copy" ? "✓ Copied!" : "Copy Message & Link"}
        </button>
        <Pill active onClick={share}>
          {done === "share" ? "✓ Copied! Paste it in any chat" : "Share via WhatsApp / Apps"}
        </Pill>
      </div>
      <p role="status" aria-live="polite" className="min-h-4 text-xs text-coral">
        {done === "fail" ? "Couldn’t copy automatically. Select the preview text and copy it by hand." : ""}
      </p>
    </div>
  );
}