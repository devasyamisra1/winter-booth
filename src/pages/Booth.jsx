import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import PoseOverlay, { POSE_LIST, poseInfo } from "../components/PoseOverlay.jsx";
import PoseRefs from "../components/PoseRefs.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import StickerLayer, { STICKER_PALETTE } from "../components/StickerLayer.jsx";
import StripCustomizer, { Pill, Label } from "../components/StripCustomizer.jsx";
import { designFromTheme, getTheme } from "../data/stripThemes.js";
import { L, getLayout, buildHalf, renderStripCanvas, exportStripAndStory } from "../utils/renderStripCanvas.js";
import { CELL_W, CELL_H, loadImage, downloadHalfFile, readHalfFile } from "../utils/stripExporter.js";
import { ID_RE, normalizeId, sanitizeTyping, partnerLink, copyText } from "../utils/stripId.js";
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
  timeLeft,
} from "../utils/vaultStorage.js";
import { syncWaiting } from "../utils/vaultSync.js";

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

// Crop (cover) or letterbox (contain) any image/video into one 4:5 cell.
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
  return c.toDataURL("image/jpeg", 0.92);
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

export default function Booth({ side = "left" }) {
  const [params] = useSearchParams();
  const urlId = normalizeId(params.get("id") || params.get("join") || "");
  const tag = side === "left" ? "P1" : "P2";

  const [step, setStep] = useState(1);
  const [shootTab, setShootTab] = useState("shoot");
  const [styleTab, setStyleTab] = useState("design");
  const [mode, setMode] = useState("camera");
  const [facing, setFacing] = useState("user");
  const [mirror, setMirror] = useState(true);
  const [fit, setFit] = useState("cover");
  const [reviewing, setReviewing] = useState(false);
  const [design, setDesign] = useState(() => designFromTheme("classic-cream", 3));
  const [shots, setShots] = useState([null, null, null, null]);
  const [active, setActive] = useState(0);
  const [shotFlash, setShotFlash] = useState(null);
  const [filterKey, setFilterKey] = useState("none");
  const [guideOn, setGuideOn] = useState(false);
  const [pose, setPose] = useState("heart");
  const [stickers, setStickers] = useState([]);
  const [selected, setSelected] = useState(null);
  const [count, setCount] = useState(null);
  const [flash, setFlash] = useState(false);
  const [camError, setCamError] = useState("");
  const [partner, setPartner] = useState(null);
  const [stripId, setStripId] = useState(side === "right" ? urlId : "");
  const [idInput, setIdInput] = useState(side === "right" ? urlId : "");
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
  const canShare = typeof navigator !== "undefined" && !!navigator.share;

  const say = (msg, kind = "info") => setToast({ id: Date.now() + Math.random(), msg, kind });
  const setLoad = (status, text) => setLoadState({ status, text });

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    setActive((a) => Math.min(a, frames - 1));
  }, [frames]);

  // Frames stay locked to Partner 1's strip once it's loaded
  const onDesign = (next) => {
    const f = partner ? partner.frames : next.frames;
    setDesign({ ...next, frames: f });
    setActive((a) => Math.min(a, f - 1));
  };

  // Camera runs only while shooting
  useEffect(() => {
    if (mode !== "camera" || step !== 1) return;
    let stream;
    let cancelled = false;
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamError("Camera not available in this browser. Use Upload.");
      return;
    }
    navigator.mediaDevices
      .getUserMedia({
        video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 1280 } },
        audio: false,
      })
      .then((s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        if (videoRef.current) videoRef.current.srcObject = s;
        setCamError("");
      })
      .catch(() => setCamError("Camera blocked. Allow access in your browser, or use Upload."));
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [mode, facing, step]);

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

  const adoptPartner = (data) => {
    if (data.v !== 2) {
      setLoad("error", "That half is from an older version");
      say("That half was saved by an older version. Ask Partner 1 to save again.", "error");
      return;
    }
    partnerRef.current = data;
    setPartner(data);
    setDesign((d) => ({ ...(data.design || d), frames: data.frames }));
    setActive(0);
    setReviewing(false);
    setResult(null);
    setLoad("ok", `Loaded ${data.id} · ${data.frames} frames`);
    say(`Loaded Partner 1's half (${data.id})`, "ok");
  };

  const clearPartner = () => {
    setPartner(null);
    partnerRef.current = null;
  };

  // Partner 2: auto-load Partner 1's half from the link or the typed ID
  useEffect(() => {
    if (side !== "right" || !stripId) return;
    if (partnerRef.current?.id === stripId) return;
    if (!ID_RE.test(stripId)) {
      clearPartner();
      setLoad("error", "Strip IDs look like WNTR-K7M2QX");
      return;
    }
    let cancelled = false;
    setLoad("loading", `Loading ${stripId}…`);
    fetchHalf(stripId)
      .then(({ status, data }) => {
        if (cancelled) return;
        if (status === "waiting" && data) return adoptPartner(data);
        clearPartner();
        const msg =
          status === "expired"
            ? `${stripId} has expired (strips last 3 days). Ask Partner 1 to save a new one.`
            : status === "completed"
            ? `${stripId} is already completed. Find it in your Vault.`
            : `No strip found for ${stripId}. Check the ID or link.`;
        setLoad("error", msg);
        say(msg, "error");
      })
      .catch(() => {
        if (cancelled) return;
        setLoad("error", "Couldn't reach the server");
        say("Couldn't reach the server. Check your connection and press Load.", "error");
      });
    return () => {
      cancelled = true;
    };
  }, [side, stripId, tries]);

  // Live canvas preview (my stickers are shown by the draggable overlay)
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
      adoptPartner(data);
      setStripId(data.id);
      setIdInput(data.id);
    } catch {
      setLoad("error", "Not a valid half file");
      say("That isn't a valid half file.", "error");
    }
  };

  const goStep = (n) => {
    if (n > 1 && filled < frames) say(`${filled}/${frames} frames shot so far.`);
    setStep(n);
    setSelected(null);
  };

  const selectSlot = (i) => {
    if (step !== 1) setStep(1);
    else if (i === active && mode === "upload") fileRef.current?.click();
    setActive(i);
    setReviewing(false);
  };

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
      say("All frames shot. Tap Next to style your strip.", "ok");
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
    goNext(idx, arr);
  };
  snapRef.current = snap;

  const startCountdown = () => {
    if (count !== null || camError) return;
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

  const onFiles = async (e) => {
    const files = [...e.target.files].slice(0, frames - active);
    e.target.value = "";
    const arr = [...shots];
    let i = active;
    let ok = 0;
    for (const f of files) {
      const url = URL.createObjectURL(f);
      try {
        const img = await loadImage(url);
        arr[i] = cropToCell(img, img.naturalWidth, img.naturalHeight, false, fit);
        i++;
        ok++;
      } catch {
        say("One file couldn't be read. Try a JPG or PNG.", "error");
      }
      URL.revokeObjectURL(url);
    }
    if (!ok) return;
    setShots(arr);
    setShotFlash(active);
    setTimeout(() => setShotFlash(null), 600);
    say(`${ok} photo${ok > 1 ? "s" : ""} added`, "ok");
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

  const copy = async (text, label) =>
    say((await copyText(text)) ? `${label} copied` : "Couldn't copy. Select and copy manually.", (await 0, "ok"));

  const shareLink = async (id) => {
    try {
      await navigator.share({ title: "Finish our winter strip", text: `Join my photo strip ${id}`, url: partnerLink(id) });
    } catch {
      /* cancelled */
    }
  };

  const finish = async () => {
    if (filled < frames) return say(`Fill every frame first (${filled}/${frames}).`, "error");
    if (side === "right" && !partner) return say("Load Partner 1's Strip ID first.", "error");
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
          img: canvas.toDataURL("image/jpeg", 0.85),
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
        say(
          cloud
            ? `Saved ${data.id}. Send Partner 2 the link below.${warn}`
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

        let rec = null;
        try {
          rec = await saveCompleted({ id: stripId, frames, themeId: design.themeId, stripBlob, storyBlob, thumbBlob, role: "p2" });
        } catch (err) {
          console.error(err);
          say("Couldn't save to the Vault (storage blocked). Download your files now.", "error");
        }

        setResult({
          stripBlob,
          storyBlob,
          stripUrl: URL.createObjectURL(stripBlob),
          storyUrl: URL.createObjectURL(storyBlob),
          expiresAt: rec?.expiresAt || null,
          cloudState,
        });
        say(cloudState === "shared" ? "Strip saved for both of you." : "Strip ready.", "ok");
      }
    } catch (err) {
      console.error(err);
      say(err?.message || "Something went wrong while rendering.", "error");
    } finally {
      setBusy(false);
    }
  };

  const shareStory = async () => {
    const file = new File([result.storyBlob], `story-${stripId}.png`, { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: "Our winter strip" });
      } catch {
        /* cancelled */
      }
    } else say("Sharing isn't supported here. Use Download.");
  };

  const finishLabel = busy ? "Rendering…" : side === "left" ? "Save half & get Strip ID" : "Build strip & Story";

  const syncNote = {
    shared: "Saved for both partners. Partner 1 will see it in their Vault.",
    local: "Saved on this device only (cloud not connected). Send Partner 1 the downloads.",
    already: "This strip was already completed elsewhere. A copy is saved here.",
    expired: "Partner 1's half expired online. Saved here only. Send Partner 1 the downloads.",
    missing: "No online copy of Partner 1's half. Saved here only. Send Partner 1 the downloads.",
    error: "Couldn't sync to Partner 1. Saved here. Send them the downloads.",
    toolarge: "Too large to sync to Partner 1. Saved here. Send them the downloads.",
  };

  return (
    <main className={`mx-auto min-h-dvh max-w-7xl px-4 pt-6 sm:px-6 ${step === 3 ? "pb-12" : "pb-32"}`}>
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
                if (!ID_RE.test(id)) return setLoad("error", "Strip IDs look like WNTR-K7M2QX");
                if (id === partnerRef.current?.id) return say(`${id} is already loaded`);
                setStripId(id);
                setTries((t) => t + 1);
              }}
              className="flex flex-wrap gap-2"
            >
              <input
                value={idInput}
                onChange={(e) => setIdInput(sanitizeTyping(e.target.value))}
                placeholder="WNTR-K7M2QX"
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
      <ol aria-label="Steps" className="mb-5 flex gap-2 overflow-x-auto pb-1">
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
      </ol>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        {/* Live strip: camera feed sits inside the active slot */}
        <section>
          <div
            className="relative mx-auto overflow-hidden rounded-xl shadow-2xl"
            style={{
              aspectRatio: `${g.W} / ${g.H}`,
              width: `min(100%, 26rem, max(16rem, calc((100dvh - 9rem) * ${g.W / g.H})))`,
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
                    className={`h-full w-full ${fit === "cover" ? "object-cover" : "object-contain"} ${
                      mirror ? "-scale-x-100" : ""
                    }`}
                    style={{ filter: css }}
                  />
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
            {frames} frames · tap any slot to retake · {filled}/{frames} shot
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
                    {camError && mode === "camera" && (
                      <p className="mt-3 rounded-xl bg-coral/10 p-3 text-sm text-coral">{camError}</p>
                    )}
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
                    <div className="flex flex-wrap gap-2">
                      {Array.from({ length: frames }, (_, i) => (
                        <Pill key={i} active={i === active} onClick={() => selectSlot(i)}>
                          {shots[i] ? "✓ " : ""}{tag} #{i + 1}
                        </Pill>
                      ))}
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
                      <Pill key={key} active={guideOn && pose === key} onClick={() => { setPose(key); setGuideOn(true); }}>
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
                {[["design", "Design"], ["filter", "Filter"], ["stickers", "Stickers"]].map(([k, label]) => (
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
                  <li>{filled === frames ? "✓" : "○"} {filled}/{frames} frames shot</li>
                  {side === "right" && <li>{partner ? "✓" : "○"} Partner 1's half {partner ? partner.id : "not loaded"}</li>}
                  <li>✓ Theme: {getTheme(design.themeId).name}</li>
                </ul>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Pill onClick={() => goStep(2)}>← Back</Pill>
                <button type="button" onClick={finish} disabled={busy} className="shutter-btn min-h-11 px-8 py-3 font-bold disabled:opacity-60">
                  {finishLabel}
                </button>
              </div>

              <div ref={outRef}>
                {side === "left" && saved && (
                  <div className="space-y-3 rounded-2xl border border-frost/40 bg-plum p-4 animate-fade-up">
                    <StatusBadge done={p1Done} />
                    <div className="flex flex-wrap items-center gap-3">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-widest text-frost">Your Strip ID</p>
                        <p className="font-display text-4xl font-extrabold text-coral">{saved.id}</p>
                      </div>
                      <Pill onClick={() => copy(saved.id, "ID")}>Copy ID</Pill>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Pill active onClick={() => copy(partnerLink(saved.id), "Partner 2 link")}>Copy Partner 2 Link</Pill>
                      {canShare && <Pill onClick={() => shareLink(saved.id)}>Share…</Pill>}
                      <Pill onClick={() => downloadHalfFile(saved.id, saved)}>Half file</Pill>
                    </div>
                    <p className="break-all text-xs text-cream/60">{partnerLink(saved.id)}</p>
                    <p className="text-sm text-cream/70">
                      {p1Done ? (
                        <>Done! Open your <Link to="/vault" className="font-bold text-frost underline">Vault</Link>.</>
                      ) : (
                        <>Partner 2 opens the link and the strip loads automatically. It appears in your <Link to="/vault" className="font-bold text-frost underline">Vault</Link> once they finish.</>
                      )}
                    </p>
                  </div>
                )}

                {side === "right" && result && (
                  <div className="space-y-4 animate-fade-up">
                    <StatusBadge done />
                    <div className="grid items-start gap-4 sm:grid-cols-[1fr_auto]">
                      <div>
                        <Label>Strip</Label>
                        <img src={result.stripUrl} alt="Combined strip" className="max-h-[420px] rounded-xl shadow-2xl" />
                        <div className="mt-3">
                          <Pill active onClick={() => downloadBlob(result.stripBlob, `strip-${stripId}.png`)}>Download strip</Pill>
                        </div>
                      </div>
                      <div>
                        <Label>Story · 9:16</Label>
                        <img src={result.storyUrl} alt="Story" className="w-40 rounded-xl shadow-2xl" />
                        <div className="mt-3 flex flex-wrap gap-2">
                          <Pill active onClick={() => downloadBlob(result.storyBlob, `story-${stripId}.png`)}>Download</Pill>
                          <Pill onClick={shareStory}>Share</Pill>
                        </div>
                      </div>
                    </div>
                    <p className="rounded-xl bg-plum p-3 text-sm text-cream/70">
                      {syncNote[result.cloudState] || syncNote.error}{" "}
                      {result.expiresAt ? (
                        <>
                          In your <Link to="/vault" className="font-bold text-frost underline">Vault</Link> · {timeLeft(result.expiresAt)}.
                        </>
                      ) : (
                        "Not saved to the Vault. Download your files now."
                      )}
                    </p>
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
              (mode === "camera" ? (
                <button
                  type="button"
                  onClick={startCountdown}
                  disabled={count !== null || !!camError}
                  className="shutter-btn min-h-11 px-6 py-2.5 font-bold disabled:opacity-50"
                >
                  ● {shots[active] ? "Retake" : "Snap"} {tag} #{active + 1}
                </button>
              ) : (
                <button type="button" onClick={() => fileRef.current?.click()} className="shutter-btn min-h-11 px-6 py-2.5 font-bold">
                  Choose photo(s)
                </button>
              ))}

            <Pill active={step === 2 || filled === frames} onClick={() => goStep(step + 1)}>Next →</Pill>
          </div>
        </div>
      )}
    </main>
  );
}