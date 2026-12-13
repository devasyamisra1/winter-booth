import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import PoseOverlay, { POSE_LIST, poseInfo } from "../components/PoseOverlay.jsx";
import PoseRefs from "../components/PoseRefs.jsx";
import ShareCard from "../components/ShareCard.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import StickerLayer, { STICKER_PALETTE } from "../components/StickerLayer.jsx";
import StripCustomizer, { Pill, Label } from "../components/StripCustomizer.jsx";
import { designFromTheme, getTheme } from "../data/stripThemes.js";
import { L, getLayout, buildHalf, renderStripCanvas, exportStripAndStory } from "../utils/renderStripCanvas.js";
import { CELL_W, CELL_H, downloadHalfFile, readHalfFile } from "../utils/stripExporter.js";
import { ID_RE, normalizeId, sanitizeTyping, copyText } from "../utils/stripId.js";
import { createHalf, fetchHalf, completeStrip } from "../utils/stripStorage.js";
import {
  canvasToBlob,
  makeThumb,
  smallDataUrl,
  toJpegDataUrl,
  saveCompleted,
  trackWaiting,
  listCompleted,
  downloadBlob,
} from "../utils/vaultStorage.js";
import { syncWaiting } from "../utils/vaultSync.js";
import { compressCanvas, fileToCanvas } from "../utils/imageTools.js";
import { loadDraft, saveDraft, clearDraft } from "../utils/draft.js";
import { shareImage } from "../utils/shareImage.js";
import { isInAppBrowser } from "../utils/inApp.js";
import { track } from "../utils/analytics.js";

const FILTERS = {
  none: { label: "Original", css: "none" },
  frost: { label: "Frost", css: "brightness(1.08) contrast(1.05) saturate(0.85) sepia(0.25) hue-rotate(150deg)" },
  rose: { label: "Rosy", css: "saturate(1.3) hue-rotate(-12deg) brightness(1.06)" },
  cocoa: { label: "Cocoa", css: "sepia(0.4) saturate(1.2) contrast(1.05)" },
  film: { label: "Film", css: "sepia(0.5) contrast(1.1) saturate(0.9) brightness(0.95)" },
  noir: { label: "Noir", css: "grayscale(1) contrast(1.15)" },
};

const STEPS = [
  [1, "Shoot Frames"],
  [2, "Style & Stickers"],
  [3, "Finish & Share"],
];

const CHIP = {
  loading: "border-frost/50 text-frost",
  ok: "border-frost bg-frost/10 text-frost",
  error: "border-coral bg-coral/10 text-coral",
};

function camMessage(err) {
  if (isInAppBrowser())
    return "This in-app browser blocks the camera. Tap ••• and choose Open in Safari / Chrome, or add photos from your device.";
  const n = err?.name || "";
  if (n === "NotAllowedError" || n === "SecurityError" || n === "PermissionDeniedError")
    return "Camera access is blocked. Allow it in your browser’s site settings, or add photos from your device.";
  if (n === "NotFoundError" || n === "DevicesNotFoundError" || n === "OverconstrainedError")
    return "No camera was found on this device.";
  if (n === "NotReadableError" || n === "AbortError")
    return "Your camera is busy in another app. Close it and retry, or add photos from your device.";
  return "The camera couldn’t start.";
}

// Crop (cover) or letterbox (contain) any image/video into one 4:5 cell, then compress it.
function cropToCell(source, sw, sh, mirror, fit = "cover") {
  const c = document.createElement("canvas");
  c.width = CELL_W;
  c.height = CELL_H;
  const ctx = c.getContext("2d");
  if (mirror) {
    ctx.translate(CELL_W, 0);
    ctx.scale(-1, 1);
  }
  if (fit === "contain") {
    ctx.fillStyle = "#19131C";
    ctx.fillRect(0, 0, CELL_W, CELL_H);
    const s = Math.min(CELL_W / sw, CELL_H / sh);
    const dw = sw * s;
    const dh = sh * s;
    ctx.drawImage(source, (CELL_W - dw) / 2, (CELL_H - dh) / 2, dw, dh);
  } else {
    const target = CELL_W / CELL_H;
    let cw = sw;
    let ch = sw / target;
    if (ch > sh) {
      ch = sh;
      cw = sh * target;
    }
    ctx.drawImage(source, (sw - cw) / 2, (sh - ch) / 2, cw, ch, 0, 0, CELL_W, CELL_H);
  }
  return compressCanvas(c, { maxSide: 1080, quality: 0.82, type: "auto" });
}

function PoseTip({ pose, side }) {
  const i = poseInfo(pose, side);
  return (
    <div className="rounded-2xl border border-frost/30 bg-plum p-4 text-sm">
      <p className="font-display text-lg font-extrabold text-frost">{i.label}</p>
      <dl className="mt-2 space-y-1.5 text-cream/80">
        <div><dt className="inline font-bold text-cream">Head: </dt><dd className="inline">{i.head}</dd></div>
        <div><dt className="inline font-bold text-cream">Hands: </dt><dd className="inline">{i.hands}</dd></div>
        <div><dt className="inline font-bold text-cream">Distance: </dt><dd className="inline">{i.distance}</dd></div>
      </dl>
    </div>
  );
}

function ShotBadge({ filled, total }) {
  const done = filled >= total;
  return (
    <span
      role="status"
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold ${
        done ? "bg-frost text-plum" : "border border-cream/25 bg-plum text-cream"
      }`}
    >
      <span className="flex gap-1" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className={`h-2 w-2 rounded-full ${i < filled ? (done ? "bg-plum" : "bg-frost") : "bg-cream/25"}`}
          />
        ))}
      </span>
      {filled}/{total} shots ready{done ? " ✓" : ""}
    </span>
  );
}

export default function Booth({ side = "left" }) {
  const [params, setParams] = useSearchParams();
  const urlId = normalizeId(params.get("join") || params.get("id") || "");
  const tag = side === "left" ? "P1" : "P2";
  const who = side === "left" ? "partner1" : "partner2";

  // Unsaved session restored after an accidental refresh (read once)
  const [draft] = useState(() => loadDraft(side));
  const restoredId = side === "right" ? urlId || draft?.stripId || "" : "";

  const [step, setStep] = useState(1);
  const [shootTab, setShootTab] = useState("shoot");
  const [styleTab, setStyleTab] = useState("design");
  const [mode, setMode] = useState("camera");
  const [facing, setFacing] = useState("user");
  const [mirror, setMirror] = useState(true);
  const [fit, setFit] = useState(draft?.fit === "contain" ? "contain" : "cover");
  const [reviewing, setReviewing] = useState(false);
  const [design, setDesign] = useState(
    () => draft?.design || designFromTheme(getTheme(params.get("theme") || "").id, 3)
  );
  const [shots, setShots] = useState(() =>
    Array.isArray(draft?.shots) && draft.shots.length === 4 ? draft.shots : [null, null, null, null]
  );
  const [active, setActive] = useState(() => (Number.isInteger(draft?.active) ? draft.active : 0));
  const [shotFlash, setShotFlash] = useState(null);
  const [filterKey, setFilterKey] = useState(() => (FILTERS[draft?.filterKey] ? draft.filterKey : "none"));
  const [guideOn, setGuideOn] = useState(false);
  const [pose, setPose] = useState("heart");
  const [stickers, setStickers] = useState(() => (Array.isArray(draft?.stickers) ? draft.stickers : []));
  const [selected, setSelected] = useState(null);
  const [count, setCount] = useState(null);
  const [flash, setFlash] = useState(false);
  const [camState, setCamState] = useState("loading"); // loading | slow | ready | error
  const [camError, setCamError] = useState("");
  const [camTry, setCamTry] = useState(0);
  const [partner, setPartner] = useState(null);
  const [stripId, setStripId] = useState(restoredId);
  const [idInput, setIdInput] = useState(restoredId);
  const [tries, setTries] = useState(0);
  const [loadState, setLoadState] = useState({ status: "idle", text: "" });
  const [saved, setSaved] = useState(null);
  const [p1Done, setP1Done] = useState(false);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);

  const videoRef = useRef(null);
  const fileRef = useRef(null);
  const importRef = useRef(null);
  const timerRef = useRef(null);
  const partnerRef = useRef(null);
  const previewRef = useRef(null);
  const outRef = useRef(null);
  const snapRef = useRef(null);
  const draftRef = useRef(null);
  const keepActive = useRef(!!draft);
  const submitRef = useRef(false);
  const token = useRef(0);

  const css = FILTERS[filterKey].css;
  const frames = design.frames;
  const filled = shots.slice(0, frames).filter(Boolean).length;
  const g = getLayout(frames, getTheme(design.themeId));
  const myX = side === "left" ? g.bx : g.bx + L.cellW;
  const slotStyle = (i) => ({
    top: `${((i * (L.cellH + L.gap)) / g.bh) * 100}%`,
    height: `${(L.cellH / g.bh) * 100}%`,
  });
  const started = filled > 0 || !!saved || !!result;
  const submitted = side === "left" ? !!saved : !!result;

  const say = (msg, kind = "info") => setToast({ id: Date.now() + Math.random(), msg, kind });
  const setLoad = (status, text) => setLoadState({ status, text });

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (draft?.shots?.some(Boolean)) say("Restored your unsaved photos.", "ok");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setActive((a) => Math.min(a, frames - 1));
  }, [frames]);

  // ---- Draft autosave (cleared once submitted or reset) ----
  draftRef.current =
    !saved && !result && (shots.some(Boolean) || stickers.length > 0)
      ? { shots, active, design, filterKey, stickers, fit, stripId: side === "right" ? stripId : "" }
      : null;

  useEffect(() => {
    if (saved || result || (!shots.some(Boolean) && stickers.length === 0)) {
      clearDraft(side);
      return;
    }
    const t = setTimeout(() => {
      if (draftRef.current) saveDraft(side, draftRef.current);
    }, 400);
    return () => clearTimeout(t);
  }, [shots, active, design, filterKey, stickers, fit, stripId, saved, result, side]);

  // Flush right away when the page is hidden or closed (mobile refresh / app switch)
  useEffect(() => {
    const flush = () => {
      if (draftRef.current) saveDraft(side, draftRef.current);
    };
    const onVis = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [side]);

  // Frames stay locked to Partner 1's strip once it's loaded
  const onDesign = (next) => {
    const f = partner ? partner.frames : next.frames;
    setDesign({ ...next, frames: f });
    setActive((a) => Math.min(a, f - 1));
  };

  // Camera runs only while shooting. Every failure ends in a visible message + upload option.
  useEffect(() => {
    if (mode !== "camera" || step !== 1) return;
    let stream;
    let cancelled = false;
    setCamState("loading");
    setCamError("");

    if (!window.isSecureContext) {
      setCamState("error");
      setCamError("The camera needs a secure (https) connection. Add photos from your device instead.");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamState("error");
      setCamError(
        isInAppBrowser()
          ? "This in-app browser blocks the camera. Tap ••• and choose Open in Safari / Chrome, or add photos from your device."
          : "This browser can’t open the camera. Add photos from your device instead."
      );
      return;
    }

    const slow = setTimeout(() => setCamState((s) => (s === "loading" ? "slow" : s)), 7000);
    navigator.mediaDevices
      .getUserMedia({
        video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 1280 } },
        audio: false,
      })
      .then((s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        const v = videoRef.current;
        if (v) {
          v.srcObject = s;
          v.play?.().catch(() => {});
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setCamState("error");
        setCamError(camMessage(err));
      });

    return () => {
      cancelled = true;
      clearTimeout(slow);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [mode, facing, step, camTry]);

  useEffect(() => () => clearInterval(timerRef.current), []);

  useEffect(
    () => () => {
      if (result) {
        URL.revokeObjectURL(result.stripUrl);
        URL.revokeObjectURL(result.storyUrl);
      }
    },
    [result]
  );

  const adoptPartner = (data, source = "typed") => {
    if (data.v !== 2) {
      setLoad("error", "That half is from an older version");
      say("That half was saved by an older version. Ask Partner 1 to save again.", "error");
      return;
    }
    partnerRef.current = data;
    setPartner(data);
    setDesign((d) => ({ ...(data.design || d), frames: data.frames }));
    if (!keepActive.current) setActive(0);
    keepActive.current = false;
    setReviewing(false);
    setResult(null);
    setLoad("ok", `Loaded ${data.id} · ${data.frames} frames`);
    say(`Loaded Partner 1’s half (${data.id})`, "ok");
    track("partner2_strip_loaded", { frames: data.frames, source });
  };

  const clearPartner = () => {
    setPartner(null);
    partnerRef.current = null;
  };

  // Partner 2: auto-load Partner 1's half from the link or the typed ID (HALF- or older WNTR-)
  useEffect(() => {
    if (side !== "right" || !stripId) return;
    if (partnerRef.current?.id === stripId) return;
    if (!ID_RE.test(stripId)) {
      clearPartner();
      setLoad("error", "Strip IDs look like HALF-K7M2QX");
      return;
    }
    let cancelled = false;
    setLoad("loading", `Loading ${stripId}…`);
    fetchHalf(stripId)
      .then(({ status, data, id: realId }) => {
        if (cancelled) return;
        if (status === "waiting" && data) {
          if (realId && realId !== stripId) {
            setStripId(realId);
            setIdInput(realId);
          }
          return adoptPartner(data, urlId && urlId === stripId ? "link" : "typed");
        }
        clearPartner();
        const msg =
          status === "expired"
            ? `${stripId} has expired (unfinished halves last 3 days). Ask Partner 1 to save a new one.`
            : status === "completed"
            ? `${stripId} is already completed. If it’s yours, find it in your Vault.`
            : `No strip found for ${stripId}. Check the ID or link.`;
        setLoad("error", msg);
        say(msg, "error");
      })
      .catch(() => {
        if (cancelled) return;
        setLoad("error", "Couldn’t reach the server");
        say("Couldn’t reach the server. Check your connection and press Load.", "error");
      });
    return () => {
      cancelled = true;
    };
  }, [side, stripId, tries]);

  // Live canvas preview (renders the active pattern; my stickers are shown by the draggable overlay)
  useEffect(() => {
    const mine = ++token.current;
    const t = setTimeout(async () => {
      try {
        const { canvas } = await buildHalf({ shots, frames, filterCss: css, themeId: design.themeId, tag });
        const me = { src: canvas, stickers: [] };
        const other = partner ? { src: partner.img, stickers: partner.stickers || [] } : null;
        const out = await renderStripCanvas({
          design,
          left: side === "left" ? me : other,
          right: side === "left" ? other : me,
          id: stripId,
          scale: 0.6,
        });
        const cv = previewRef.current;
        if (mine !== token.current || !cv) return;
        cv.width = out.width;
        cv.height = out.height;
        cv.getContext("2d").drawImage(out, 0, 0);
      } catch (e) {
        console.error(e);
      }
    }, 100);
    return () => clearTimeout(t);
  }, [shots, frames, css, design, partner, stripId, side, tag]);

  // Partner 1: watch for Partner 2 finishing
  useEffect(() => {
    if (side !== "left" || !saved || p1Done) return;
    const check = async () => {
      try {
        const ids = await syncWaiting();
        const local = (await listCompleted()).some((c) => c.id === saved.id);
        if (ids.includes(saved.id) || local) {
          setP1Done(true);
          say("Partner 2 finished! The strip is in your Vault.", "ok");
        }
      } catch (e) {
        console.error(e);
      }
    };
    const t = setInterval(check, 15000);
    return () => clearInterval(t);
  }, [side, saved, p1Done]);

  useEffect(() => {
    if (step === 3 && (result || saved)) outRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [result, saved, step]);

  const onImport = async (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    setLoad("loading", `Reading ${f.name}…`);
    try {
      const data = await readHalfFile(f);
      adoptPartner(data, "file");
      setStripId(data.id);
      setIdInput(data.id);
    } catch {
      setLoad("error", "Not a valid half file");
      say("That isn’t a valid half file.", "error");
    }
  };

  const goStep = (n) => {
    if (n > 1 && filled < frames) say(`${filled}/${frames} shots ready so far.`);
    setStep(n);
    setSelected(null);
  };

  const selectSlot = (i) => {
    if (step !== 1) setStep(1);
    else if (i === active && mode === "upload") fileRef.current?.click();
    setActive(i);
    setReviewing(false);
  };

  const switchToUpload = () => {
    setMode("upload");
    setReviewing(false);
    fileRef.current?.click();
  };

  const retryCamera = () => setCamTry((t) => t + 1);

  // Next empty slot after idx, else any empty slot, else review the finished strip
  const goNext = (idx, arr) => {
    const list = arr.slice(0, frames);
    let n = list.findIndex((s, k) => k > idx && !s);
    if (n < 0) n = list.findIndex((s) => !s);
    if (n >= 0) {
      setActive(n);
      setReviewing(false);
    } else {
      setReviewing(true);
      say("All shots ready. Tap Next to style your strip.", "ok");
    }
  };

  const snap = (idx) => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const url = cropToCell(v, v.videoWidth, v.videoHeight, mirror, fit);
    const arr = shots.map((s, i) => (i === idx ? url : s));
    setShots(arr);
    setFlash(true);
    setShotFlash(idx);
    setTimeout(() => setFlash(false), 700);
    setTimeout(() => setShotFlash(null), 600);
    say(`${tag} #${idx + 1} locked in`, "ok");
    track("photo_snapped", { slot: idx + 1, frames, partner: who });
    goNext(idx, arr);
  };
  snapRef.current = snap;

  const startCountdown = () => {
    if (count !== null || camState !== "ready") return;
    setReviewing(false);
    const idx = active;
    let n = 3;
    setCount(n);
    timerRef.current = setInterval(() => {
      n -= 1;
      if (n <= 0) {
        clearInterval(timerRef.current);
        setCount(null);
        snapRef.current(idx);
      } else setCount(n);
    }, 1000);
  };

  // Uploads are downscaled to max 1080px before cropping, so big phone photos stay light
  const onFiles = async (e) => {
    const files = [...e.target.files].slice(0, frames - active);
    e.target.value = "";
    const arr = [...shots];
    let i = active;
    let ok = 0;
    for (const f of files) {
      try {
        const c = await fileToCanvas(f, 1080);
        arr[i] = cropToCell(c, c.width, c.height, false, fit);
        c.width = c.height = 0;
        i++;
        ok++;
      } catch {
        say("One file couldn’t be read. Try a JPG or PNG.", "error");
      }
    }
    if (!ok) return;
    setShots(arr);
    setShotFlash(active);
    setTimeout(() => setShotFlash(null), 600);
    say(`${ok} photo${ok > 1 ? "s" : ""} added`, "ok");
    track("photo_uploaded", { count: ok, frames, partner: who });
    goNext(i - 1, arr);
  };

  const clearSlot = () => {
    setShots((p) => p.map((s, i) => (i === active ? null : s)));
    setReviewing(false);
  };

  const addSticker = (emoji) => {
    const id = `${Date.now()}${Math.random()}`;
    setStickers((p) => [
      ...p,
      { id, emoji, x: 0.3 + Math.random() * 0.4, y: 0.25 + Math.random() * 0.5, scale: 1 },
    ]);
    setSelected(id);
  };

  const copy = async (text, label) => {
    const ok = await copyText(text);
    say(ok ? `${label} copied` : "Couldn’t copy. Select and copy manually.", ok ? "ok" : "error");
  };

  // Start a fresh run (keeps your style on Partner 1; Partner 2 loads a new Strip ID)
  const resetAll = () => {
    const unsaved = filled > 0 && !saved && !result;
    if (unsaved && !window.confirm("Start a new strip? This clears your current photos.")) return;
    clearInterval(timerRef.current);
    clearDraft(side);
    keepActive.current = false;
    setCount(null);
    setShots([null, null, null, null]);
    setActive(0);
    setStickers([]);
    setSelected(null);
    setResult(null);
    setSaved(null);
    setP1Done(false);
    setReviewing(false);
    setShootTab("shoot");
    setStep(1);
    setStripId("");
    if (side === "right") {
      clearPartner();
      setIdInput("");
      setLoad("idle", "");
      setDesign(designFromTheme("classic-cream", 3));
      setParams({}, { replace: true });
    }
    track("strip_reset", { partner: who });
    say("New strip ready. Start shooting!", "ok");
  };

  const finish = async () => {
    if (submitRef.current) return; // double-tap / slow-network guard
    if (side === "left" && saved) return say(`Already saved as ${saved.id}.`);
    if (side === "right" && result) return say("This strip is already completed.");
    if (filled < frames) return say(`Fill every frame first (${filled}/${frames}).`, "error");
    if (side === "right" && !partner) return say("Load Partner 1’s Strip ID first.", "error");

    submitRef.current = true;
    setBusy(true);
    setSelected(null);
    try {
      const { canvas, filterSupported } = await buildHalf({
        shots,
        frames,
        filterCss: css,
        themeId: design.themeId,
        tag,
      });
      const warn = filterSupported ? "" : " (This browser skipped the color filter. Try Chrome.)";

      if (side === "left") {
        const { data, cloud } = await createHalf({
          v: 2,
          frames,
          // full strip height is kept (maxSide 4000); only the quality is compressed
          img: compressCanvas(canvas, { maxSide: 4000, quality: 0.82, type: "image/jpeg" }),
          stickers,
          design,
          createdAt: Date.now(),
        });
        trackWaiting({
          id: data.id,
          frames,
          themeId: design.themeId,
          thumb: smallDataUrl(canvas),
          cloud,
          createdAt: data.createdAt,
        });
        setStripId(data.id);
        setSaved(data);
        setP1Done(false);
        clearDraft(side);
        track("partner1_strip_created", { frames, theme: design.themeId, pattern: design.pattern, cloud });
        say(
          cloud
            ? `Saved ${data.id}. Send Partner 2 the message below.${warn}`
            : `Saved ${data.id} on this browser only (cloud not connected).${warn}`,
          cloud ? "ok" : "info"
        );
      } else {
        const { strip, story } = await exportStripAndStory({
          design,
          left: { src: partner.img, stickers: partner.stickers || [] },
          right: { src: canvas, stickers },
          id: stripId,
        });
        const [stripBlob, storyBlob, thumbBlob] = await Promise.all([
          canvasToBlob(strip),
          canvasToBlob(story),
          makeThumb(strip),
        ]);

        let cloudState = "local";
        try {
          const r = await completeStrip(stripId, {
            frames,
            themeId: design.themeId,
            strip: toJpegDataUrl(strip, 1080, 0.82),
            story: toJpegDataUrl(story, 1080, 0.82),
          });
          cloudState = r.ok ? "shared" : r.reason;
        } catch (err) {
          console.error(err);
          cloudState = "error";
        }

        let inVault = false;
        try {
          await saveCompleted({ id: stripId, frames, themeId: design.themeId, stripBlob, storyBlob, thumbBlob, role: "p2" });
          inVault = true;
        } catch (err) {
          console.error(err);
          say("Couldn’t save to the Vault (storage blocked). Download your files now.", "error");
        }

        setResult({
          stripBlob,
          storyBlob,
          stripUrl: URL.createObjectURL(stripBlob),
          storyUrl: URL.createObjectURL(storyBlob),
          inVault,
          cloudState,
        });
        clearDraft(side);
        track("partner2_strip_completed", { frames, theme: design.themeId, pattern: design.pattern, sync: cloudState });
        say(cloudState === "shared" ? "Strip saved for both of you." : "Strip ready.", "ok");
      }
    } catch (err) {
      console.error(err);
      say(err?.message || "Something went wrong while rendering.", "error");
    } finally {
      submitRef.current = false;
      setBusy(false);
    }
  };

  // Native share sheet with files; falls back to a normal download
  const shareFile = async (kind) => {
    const blob = kind === "strip" ? result.stripBlob : result.storyBlob;
    const name = `${kind}-${stripId}.png`;
    const r = await shareImage(blob, name, kind === "strip" ? "My HalfFrame strip" : "My HalfFrame Story");
    if (r === "shared") track(`${kind}_exported`, { source: "booth", method: "share" });
    if (r === "downloaded") {
      say("Sharing isn’t available here, so it was downloaded instead.");
      track(`${kind}_exported`, { source: "booth", method: "download" });
    }
  };

  const finishLabel = busy
    ? "Saving…"
    : side === "left"
    ? saved
      ? "✓ Half saved"
      : "Save half & get Strip ID"
    : result
    ? "✓ Strip completed"
    : "Build strip & Story";

  const syncNote = {
    shared: "Saved for both partners. Partner 1 will see it in their Vault.",
    local: "Saved on this device only (cloud not connected). Send Partner 1 the downloads.",
    already: "This strip was already completed elsewhere. A copy is saved here.",
    expired: "Partner 1’s half expired online. Saved here only. Send Partner 1 the downloads.",
    missing: "No online copy of Partner 1’s half. Saved here only. Send Partner 1 the downloads.",
    error: "Couldn’t sync to Partner 1. Saved here. Send them the downloads.",
    toolarge: "Too large to sync to Partner 1. Saved here. Send them the downloads.",
  };

  const camProblem = mode === "camera" && step === 1 && camState !== "ready";

  return (
    <main className="mx-auto min-h-dvh max-w-7xl px-4 pb-8 pt-6 sm:px-6">
      <div className={`flash-overlay ${flash ? "is-flashing" : ""}`} />

      {toast && (
        <div className="pointer-events-none fixed inset-x-0 top-20 z-[60] flex justify-center px-4">
          <p
            key={toast.id}
            role="status"
            aria-live="polite"
            className={`toast max-w-md rounded-full px-5 py-2.5 text-sm font-bold shadow-2xl ${
              toast.kind === "error"
                ? "bg-coral text-plum"
                : toast.kind === "ok"
                ? "bg-frost text-plum"
                : "bg-cream text-plum"
            }`}
          >
            {toast.msg}
          </p>
        </div>
      )}

      <header className="mb-4 flex flex-wrap items-end justify-between gap-4 animate-fade-up">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-frost">
            {side === "left" ? "Partner 1 · left half" : "Partner 2 · right half"}
          </p>
          <h1 className="font-display text-3xl font-extrabold sm:text-4xl">
            {side === "left" ? "Shoot your half" : "Complete the strip"}
            {stripId && <span className="ml-3 text-coral">#{stripId}</span>}
          </h1>
        </div>

        {side === "right" && (
          <div className="flex flex-col items-start gap-2 sm:items-end">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const id = normalizeId(idInput);
                setIdInput(id);
                if (!ID_RE.test(id)) return setLoad("error", "Strip IDs look like HALF-K7M2QX");
                if (id === partnerRef.current?.id) return say(`${id} is already loaded`);
                setStripId(id);
                setTries((t) => t + 1);
              }}
              className="flex flex-wrap gap-2"
            >
              <input
                value={idInput}
                onChange={(e) => setIdInput(sanitizeTyping(e.target.value))}
                placeholder="HALF-K7M2QX"
                aria-label="Strip ID"
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                className="min-h-11 w-44 rounded-full border border-cream/20 bg-plum px-4 py-2 uppercase tracking-widest focus:border-frost focus:outline-none"
              />
              <Pill active type="submit">Load</Pill>
              <Pill onClick={() => importRef.current?.click()}>Import file</Pill>
              <input ref={importRef} type="file" accept=".json,application/json" hidden onChange={onImport} />
            </form>
            {loadState.status !== "idle" && (
              <span
                className={`max-w-sm rounded-2xl border px-3 py-1 text-xs font-bold ${CHIP[loadState.status]} ${
                  loadState.status === "loading" ? "animate-pulse" : ""
                }`}
              >
                {loadState.status === "ok" ? "✓ " : loadState.status === "error" ? "! " : ""}
                {loadState.text}
              </span>
            )}
          </div>
        )}
      </header>

      {/* Step bar */}
      <ol aria-label="Steps" className="mb-5 flex items-center gap-2 overflow-x-auto pb-1">
        {STEPS.map(([n, label]) => (
          <li key={n}>
            <button
              type="button"
              onClick={() => goStep(n)}
              aria-current={step === n ? "step" : undefined}
              className={`flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full px-4 text-sm font-bold transition ${
                step === n ? "bg-coral text-plum" : "bg-cream/10 text-cream/80 hover:bg-cream/20"
              }`}
            >
              <span
                className={`grid h-6 w-6 place-items-center rounded-full text-xs ${
                  step === n ? "bg-plum text-coral" : step > n ? "bg-frost text-plum" : "bg-plum text-cream/70"
                }`}
              >
                {step > n ? "✓" : n}
              </span>
              {label}
            </button>
          </li>
        ))}
        {started && (
          <li className="ml-auto">
            <Pill onClick={resetAll}>↺ New strip</Pill>
          </li>
        )}
      </ol>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        {/* Live strip: camera feed sits inside the active slot */}
        <section>
          <div className="mb-2 flex justify-center">
            <ShotBadge filled={filled} total={frames} />
          </div>
          <div
            className="relative mx-auto overflow-hidden rounded-xl shadow-2xl"
            style={{
              aspectRatio: `${g.W} / ${g.H}`,
              width: `min(100%, 26rem, max(16rem, calc((100dvh - 12rem) * ${g.W / g.H})))`,
            }}
            onPointerDown={() => setSelected(null)}
          >
            <canvas ref={previewRef} className="absolute inset-0 h-full w-full" />

            <div
              className="absolute"
              style={{
                left: `${(myX / g.W) * 100}%`,
                top: `${(g.by / g.H) * 100}%`,
                width: `${(L.cellW / g.W) * 100}%`,
                height: `${(g.bh / g.H) * 100}%`,
              }}
            >
              {Array.from({ length: frames }, (_, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={`${tag} #${i + 1}`}
                  onClick={() => selectSlot(i)}
                  className="absolute inset-x-0"
                  style={slotStyle(i)}
                />
              ))}

              {step === 1 && mode === "camera" && (
                <div
                  className={`pointer-events-none absolute inset-x-0 overflow-hidden bg-plum transition-[top] duration-300 ${
                    reviewing ? "invisible" : ""
                  }`}
                  style={slotStyle(active)}
                >
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    onPlaying={() => setCamState("ready")}
                    onLoadedData={() => setCamState("ready")}
                    className={`h-full w-full ${fit === "cover" ? "object-cover" : "object-contain"} ${
                      mirror ? "-scale-x-100" : ""
                    }`}
                    style={{ filter: css }}
                  />
                </div>
              )}

              {/* Friendly camera fallback, always with a one-tap upload */}
              {camProblem && (
                <div
                  className="absolute inset-x-0 z-20 flex flex-col items-center justify-center gap-1.5 bg-plum/95 p-2 text-center transition-[top] duration-300"
                  style={slotStyle(active)}
                >
                  <span className="text-2xl" aria-hidden="true">{camState === "error" ? "📷" : "⏳"}</span>
                  <p className="text-[11px] leading-snug text-cream/90">
                    {camState === "loading"
                      ? "Starting camera… tap Allow if asked."
                      : camState === "slow"
                      ? "Camera is taking a while."
                      : camError}
                  </p>
                  <button
                    type="button"
                    onClick={switchToUpload}
                    className="min-h-11 rounded-full bg-coral px-3 text-[11px] font-bold leading-tight text-plum"
                  >
                    Upload Photos Instead
                  </button>
                  {camState !== "loading" && (
                    <button type="button" onClick={retryCamera} className="text-[11px] font-bold text-frost underline">
                      Try camera again
                    </button>
                  )}
                </div>
              )}

              {step === 1 && mode === "upload" && !shots[active] && (
                <div
                  className="pointer-events-none absolute inset-x-0 z-10 grid place-items-center bg-plum/70 p-2 text-center text-[11px] font-bold text-cream transition-[top] duration-300"
                  style={slotStyle(active)}
                >
                  <span>
                    Tap to add a photo
                    <br />
                    {tag} #{active + 1}
                  </span>
                </div>
              )}

              {step === 1 && shotFlash !== null && (
                <div key={`f${shotFlash}${shots[shotFlash] ? 1 : 0}`} className="slot-flash pointer-events-none absolute inset-x-0" style={slotStyle(shotFlash)} />
              )}

              {step === 1 && (
                <div className="pointer-events-none absolute inset-x-0 transition-[top] duration-300" style={slotStyle(active)}>
                  {guideOn && <PoseOverlay pose={pose} side={side} tone={side === "left" ? "frost" : "coral"} />}
                  <span key={active} className="slot-pulse absolute inset-0" />
                  <span className="absolute left-1.5 top-1.5 rounded-full bg-plum/80 px-2 py-0.5 text-[10px] font-bold tracking-widest text-cream">
                    {tag} #{active + 1}
                  </span>
                  {count !== null && (
                    <div
                      key={count}
                      className="absolute inset-0 grid place-items-center font-display text-7xl font-extrabold text-cream drop-shadow-lg animate-fade-up"
                    >
                      {count}
                    </div>
                  )}
                </div>
              )}

              <StickerLayer stickers={stickers} onChange={setStickers} selectedId={selected} onSelect={setSelected} />
            </div>
          </div>
          <p className="mt-2 text-center text-xs text-cream/50">
            {frames} frames · tap any slot to retake · progress autosaves
          </p>
        </section>

        {/* Step panel */}
        <section className="rounded-3xl border border-cream/10 bg-plum-soft p-4 sm:p-5">
          <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={onFiles} />

          {step === 1 && (
            <div>
              <div role="tablist" aria-label="Shoot controls" className="mb-5 flex flex-wrap gap-2">
                {[["shoot", "Shoot"], ["pose", "Pose guide"], ["refs", "Pose Refs"]].map(([k, label]) => (
                  <Pill key={k} role="tab" aria-selected={shootTab === k} active={shootTab === k} onClick={() => setShootTab(k)}>
                    {label}
                  </Pill>
                ))}
              </div>

              {shootTab === "shoot" && (
                <div className="space-y-5">
                  {mode === "camera" && (camState === "error" || camState === "slow") && (
                    <div className="rounded-2xl border border-coral/40 bg-coral/10 p-4 text-sm">
                      <p className="font-bold text-coral">
                        {camState === "slow" ? "The camera is taking a while to start." : camError}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Pill active onClick={switchToUpload}>Upload Photos Instead</Pill>
                        <Pill onClick={retryCamera}>Try camera again</Pill>
                      </div>
                      <p className="mt-2 text-xs text-cream/60">On phones, the photo picker also offers “Take Photo”.</p>
                    </div>
                  )}

                  <div>
                    <Label>Source</Label>
                    <div className="flex flex-wrap gap-2">
                      <Pill active={mode === "camera"} onClick={() => setMode("camera")}>Camera</Pill>
                      <Pill active={mode === "upload"} onClick={() => setMode("upload")}>Upload</Pill>
                      {mode === "camera" && (
                        <>
                          <Pill active={mirror} onClick={() => setMirror((m) => !m)}>Mirror {mirror ? "on" : "off"}</Pill>
                          <Pill
                            onClick={() => {
                              const next = facing === "user" ? "environment" : "user";
                              setFacing(next);
                              setMirror(next === "user");
                            }}
                          >
                            Flip camera
                          </Pill>
                        </>
                      )}
                      <Pill onClick={clearSlot}>Clear {tag} #{active + 1}</Pill>
                    </div>
                  </div>

                  <div>
                    <Label>Framing</Label>
                    <div className="flex gap-2">
                      <Pill active={fit === "cover"} onClick={() => setFit("cover")}>Fill (crop)</Pill>
                      <Pill active={fit === "contain"} onClick={() => setFit("contain")}>Fit whole photo</Pill>
                    </div>
                  </div>

                  <div>
                    <Label>Frames {partner && "(locked to Partner 1)"}</Label>
                    <div className="flex gap-2">
                      {[2, 3, 4].map((n) => (
                        <Pill
                          key={n}
                          active={frames === n}
                          disabled={!!partner}
                          onClick={() => onDesign({ ...design, frames: n })}
                        >
                          {n}
                        </Pill>
                      ))}
                    </div>
                  </div>

                  <div>
                    <Label>Slots</Label>
                    <div className="flex flex-wrap items-center gap-2">
                      {Array.from({ length: frames }, (_, i) => (
                        <Pill key={i} active={i === active} onClick={() => selectSlot(i)}>
                          {shots[i] ? "✓ " : ""}{tag} #{i + 1}
                        </Pill>
                      ))}
                      <ShotBadge filled={filled} total={frames} />
                    </div>
                  </div>

                  {guideOn && <PoseTip pose={pose} side={side} />}
                </div>
              )}

              {shootTab === "pose" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    <Pill active={guideOn} onClick={() => setGuideOn((v) => !v)}>
                      {guideOn ? "Guides on" : "Guides off"}
                    </Pill>
                    {POSE_LIST.map(([key, label]) => (
                      <Pill
                        key={key}
                        active={guideOn && pose === key}
                        onClick={() => {
                          setPose(key);
                          setGuideOn(true);
                          track("pose_guide_selected", { pose: key });
                        }}
                      >
                        {label}
                      </Pill>
                    ))}
                  </div>
                  <PoseTip pose={pose} side={side} />
                </div>
              )}

              {shootTab === "refs" && <PoseRefs />}
            </div>
          )}

          {step === 2 && (
            <div>
              <div role="tablist" aria-label="Style controls" className="mb-5 flex flex-wrap gap-2">
                {[["design", "Design & patterns"], ["filter", "Filter"], ["stickers", "Stickers"]].map(([k, label]) => (
                  <Pill key={k} role="tab" aria-selected={styleTab === k} active={styleTab === k} onClick={() => setStyleTab(k)}>
                    {label}
                  </Pill>
                ))}
              </div>

              {styleTab === "design" && <StripCustomizer design={design} onChange={onDesign} lockFrames={!!partner} />}

              {styleTab === "filter" && (
                <div>
                  <Label>Photo filter</Label>
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(FILTERS).map(([key, f]) => (
                      <Pill key={key} active={filterKey === key} onClick={() => setFilterKey(key)}>
                        {f.label}
                      </Pill>
                    ))}
                  </div>
                </div>
              )}

              {styleTab === "stickers" && (
                <div>
                  <Label>Tap to add · drag to move · coral dot resizes</Label>
                  <div className="flex flex-wrap gap-2">
                    {STICKER_PALETTE.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => addSticker(emoji)}
                        className="grid h-11 w-11 place-items-center rounded-xl bg-cream/10 text-2xl transition hover:bg-cream/20 active:scale-90"
                      >
                        {emoji}
                      </button>
                    ))}
                    <Pill onClick={() => { setStickers([]); setSelected(null); }}>Clear all</Pill>
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div>
                <Label>Ready to finish?</Label>
                <ul className="space-y-1.5 text-sm text-cream/80">
                  <li className="flex items-center gap-2">
                    {filled === frames ? "✓" : "○"} <ShotBadge filled={filled} total={frames} />
                  </li>
                  {side === "right" && <li>{partner ? "✓" : "○"} Partner 1’s half {partner ? partner.id : "not loaded"}</li>}
                  <li>✓ Theme: {getTheme(design.themeId).name}</li>
                </ul>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Pill onClick={() => goStep(2)} disabled={busy}>← Back</Pill>
                <button
                  type="button"
                  onClick={finish}
                  disabled={busy || submitted}
                  className="shutter-btn min-h-11 px-8 py-3 font-bold disabled:opacity-60"
                >
                  {finishLabel}
                </button>
              </div>

              <div ref={outRef}>
                {side === "left" && saved && (
                  <div className="space-y-4 animate-fade-up">
                    <div className="space-y-3 rounded-2xl border border-frost/40 bg-plum p-4">
                      <StatusBadge done={p1Done} />
                      <div className="flex flex-wrap items-center gap-3">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-widest text-frost">Your Strip ID</p>
                          <p className="font-display text-4xl font-extrabold text-coral">{saved.id}</p>
                        </div>
                        <Pill onClick={() => copy(saved.id, "ID")}>Copy ID</Pill>
                        <Pill onClick={() => downloadHalfFile(saved.id, saved)}>Half file</Pill>
                      </div>
                      <p className="text-sm text-cream/70">
                        {p1Done ? (
                          <>Done! Open your <Link to="/vault" className="font-bold text-frost underline">Vault</Link>.</>
                        ) : (
                          <>It appears in your <Link to="/vault" className="font-bold text-frost underline">Vault</Link> as Completed once Partner 2 finishes. Unfinished halves expire after 3 days.</>
                        )}
                      </p>
                    </div>

                    <ShareCard id={saved.id} />
                  </div>
                )}

                {side === "right" && result && (
                  <div className="space-y-4 animate-fade-up">
                    <StatusBadge done />
                    <div className="grid items-start gap-4 sm:grid-cols-[1fr_auto]">
                      <div>
                        <Label>Strip</Label>
                        <img src={result.stripUrl} alt="Combined strip" className="max-h-[420px] rounded-xl shadow-2xl" />
                        <div className="mt-3 flex flex-wrap gap-2">
                          <Pill
                            active
                            onClick={() => {
                              downloadBlob(result.stripBlob, `strip-${stripId}.png`);
                              track("strip_exported", { source: "booth", method: "download" });
                            }}
                          >
                            Download strip
                          </Pill>
                          <Pill onClick={() => shareFile("strip")}>Share Image</Pill>
                        </div>
                      </div>
                      <div>
                        <Label>Story · 9:16</Label>
                        <img src={result.storyUrl} alt="Story" className="w-40 rounded-xl shadow-2xl" />
                        <div className="mt-3 flex flex-wrap gap-2">
                          <Pill
                            active
                            onClick={() => {
                              downloadBlob(result.storyBlob, `story-${stripId}.png`);
                              track("story_exported", { source: "booth", method: "download" });
                            }}
                          >
                            Download
                          </Pill>
                          <Pill onClick={() => shareFile("story")}>Share Image</Pill>
                        </div>
                      </div>
                    </div>
                    <p className="rounded-xl bg-plum p-3 text-sm text-cream/70">
                      {syncNote[result.cloudState] || syncNote.error}{" "}
                      {result.inVault ? (
                        <>
                          Saved in your <Link to="/vault" className="font-bold text-frost underline">Vault</Link> until you delete it.
                        </>
                      ) : (
                        "Not saved to the Vault. Download your files now."
                      )}
                    </p>
                  </div>
                )}

                {((side === "left" && saved) || (side === "right" && result)) && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button type="button" onClick={resetAll} className="shutter-btn min-h-11 px-6 py-2.5 font-bold">
                      ↺ Start New Strip
                    </button>
                    <Link
                      to="/vault"
                      className="inline-flex min-h-11 items-center rounded-full border border-cream/25 px-5 py-2.5 text-sm font-bold text-cream transition hover:bg-cream/10"
                    >
                      Open Vault
                    </Link>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Bottom bar (steps 1 and 2 only; step 3 has its own actions) */}
      {step !== 3 && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-cream/10 bg-plum/90 backdrop-blur-md">
          <div
            className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 pt-3 sm:px-6"
            style={{ paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom, 0px))" }}
          >
            <Pill disabled={step === 1} onClick={() => goStep(step - 1)}>← Back</Pill>

            {step === 1 &&
              (mode === "camera" && camState !== "error" ? (
                <button
                  type="button"
                  onClick={startCountdown}
                  disabled={count !== null || camState !== "ready"}
                  className="shutter-btn min-h-11 px-6 py-2.5 font-bold disabled:opacity-50"
                >
                  {camState === "ready" ? `● ${shots[active] ? "Retake" : "Snap"} ${tag} #${active + 1}` : "Camera starting…"}
                </button>
              ) : (
                <button type="button" onClick={() => fileRef.current?.click()} className="shutter-btn min-h-11 px-6 py-2.5 font-bold">
                  {mode === "camera" ? "Upload Photos Instead" : "Choose photo(s)"}
                </button>
              ))}

            <Pill active={step === 2 || filled === frames} onClick={() => goStep(step + 1)}>Next →</Pill>
          </div>
        </div>
      )}
    </main>
  );
}