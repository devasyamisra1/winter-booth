import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import PoseOverlay, { POSE_LIST } from "../components/PoseOverlay.jsx";
import StickerLayer, { STICKER_PALETTE } from "../components/StickerLayer.jsx";
import StripCustomizer, { Pill, Label } from "../components/StripCustomizer.jsx";
import { designFromTheme, getTheme } from "../data/stripThemes.js";
import { L, getLayout, buildHalf, renderStripCanvas, exportStripAndStory } from "../utils/renderStripCanvas.js";
import {
  CELL_W,
  CELL_H,
  loadImage,
  normalizeId,
  isValidId,
  downloadHalfFile,
  readHalfFile,
  downloadCanvas,
} from "../utils/stripExporter.js";
import { createHalf, fetchHalf } from "../utils/stripStorage.js";

const FILTERS = {
  none: { label: "Original", css: "none" },
  frost: { label: "Frost", css: "brightness(1.08) contrast(1.05) saturate(0.85) sepia(0.25) hue-rotate(150deg)" },
  rose: { label: "Rosy", css: "saturate(1.3) hue-rotate(-12deg) brightness(1.06)" },
  cocoa: { label: "Cocoa", css: "sepia(0.4) saturate(1.2) contrast(1.05)" },
  film: { label: "Film", css: "sepia(0.5) contrast(1.1) saturate(0.9) brightness(0.95)" },
  noir: { label: "Noir", css: "grayscale(1) contrast(1.15)" },
};

// Center-crop any image/video to one 4:5 cell.
function cropToCell(source, sw, sh, mirror) {
  const c = document.createElement("canvas");
  c.width = CELL_W;
  c.height = CELL_H;
  const ctx = c.getContext("2d");
  const target = CELL_W / CELL_H;
  let cw = sw;
  let ch = sw / target;
  if (ch > sh) {
    ch = sh;
    cw = sh * target;
  }
  if (mirror) {
    ctx.translate(CELL_W, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(source, (sw - cw) / 2, (sh - ch) / 2, cw, ch, 0, 0, CELL_W, CELL_H);
  return c.toDataURL("image/jpeg", 0.92);
}

export default function Booth({ side = "left" }) {
  const [params] = useSearchParams();
  const urlId = normalizeId(params.get("id") || "");

  const [mode, setMode] = useState("camera");
  const [design, setDesign] = useState(() => designFromTheme("classic-cream", 3));
  const [shots, setShots] = useState([null, null, null, null]);
  const [active, setActive] = useState(0);
  const [filterKey, setFilterKey] = useState("none");
  const [guideOn, setGuideOn] = useState(true);
  const [pose, setPose] = useState("heart");
  const [stickers, setStickers] = useState([]);
  const [selected, setSelected] = useState(null);
  const [count, setCount] = useState(null);
  const [flash, setFlash] = useState(false);
  const [camError, setCamError] = useState("");
  const [partner, setPartner] = useState(null);
  const [stripId, setStripId] = useState(side === "right" ? urlId : "");
  const [idInput, setIdInput] = useState(side === "right" ? urlId : "");
  const [saved, setSaved] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const videoRef = useRef(null);
  const fileRef = useRef(null);
  const importRef = useRef(null);
  const timerRef = useRef(null);
  const partnerRef = useRef(null);
  const previewRef = useRef(null);
  const token = useRef(0);

  const css = FILTERS[filterKey].css;
  const frames = design.frames;
  const g = getLayout(frames, getTheme(design.themeId));
  const myX = side === "left" ? g.bx : g.bx + L.cellW;

  // Camera lifecycle
  useEffect(() => {
    if (mode !== "camera") return;
    let stream;
    let cancelled = false;
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamError("Camera not available in this browser. Use Upload.");
      return;
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false })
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
  }, [mode]);

  useEffect(() => () => clearInterval(timerRef.current), []);

  const adoptPartner = (data) => {
    if (data.v !== 2) {
      setNotice("That half was saved by an older version. Ask Partner 1 to save it again.");
      return;
    }
    partnerRef.current = data;
    setPartner(data);
    setDesign((d) => ({ ...(data.design || d), frames: data.frames }));
    setActive(0);
    setResult(null);
    setNotice(`Loaded ${data.id} · ${data.frames} frames.`);
  };

  // Partner 2: load Partner 1's half by Strip ID (works across devices)
  useEffect(() => {
    if (side !== "right" || !stripId) return;
    if (partnerRef.current?.id === stripId) return;
    if (!isValidId(stripId)) {
      setPartner(null);
      partnerRef.current = null;
      setNotice("Strip IDs look like WNTR-1042.");
      return;
    }
    let cancelled = false;
    setNotice(`Loading ${stripId}…`);
    fetchHalf(stripId)
      .then((data) => {
        if (cancelled) return;
        if (!data) {
          setPartner(null);
          partnerRef.current = null;
          setNotice(`No half found for ${stripId}. Check the ID, or ask Partner 1 to save again.`);
          return;
        }
        adoptPartner(data);
      })
      .catch(() => {
        if (!cancelled) setNotice("Couldn't reach the server. Check your connection and try Load again.");
      });
    return () => {
      cancelled = true;
    };
  }, [side, stripId]);

  // Live canvas preview (my stickers are shown by the draggable DOM overlay)
  useEffect(() => {
    const mine = ++token.current;
    const t = setTimeout(async () => {
      try {
        const { canvas } = await buildHalf({ shots, frames, filterCss: css, themeId: design.themeId });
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
  }, [shots, frames, css, design, partner, stripId, side]);

  const onImport = async (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    try {
      const data = await readHalfFile(f);
      adoptPartner(data);
      setStripId(data.id);
      setIdInput(data.id);
    } catch {
      setNotice("That isn't a valid half file.");
    }
  };

  const place = (idx, url) => setShots((p) => p.map((s, i) => (i === idx ? url : s)));

  const snap = (idx) => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    place(idx, cropToCell(v, v.videoWidth, v.videoHeight, true));
    setFlash(true);
    setTimeout(() => setFlash(false), 700);
    setActive(Math.min(idx + 1, frames - 1));
  };

  const startCountdown = () => {
    if (count !== null || camError) return;
    const idx = active;
    let n = 3;
    setCount(n);
    timerRef.current = setInterval(() => {
      n -= 1;
      if (n <= 0) {
        clearInterval(timerRef.current);
        setCount(null);
        snap(idx);
      } else setCount(n);
    }, 1000);
  };

  const onFiles = async (e) => {
    const files = [...e.target.files].slice(0, frames - active);
    for (let i = 0; i < files.length; i++) {
      const url = URL.createObjectURL(files[i]);
      try {
        const img = await loadImage(url);
        place(active + i, cropToCell(img, img.naturalWidth, img.naturalHeight, false));
      } catch {
        setNotice("One file couldn't be read. Try a JPG or PNG.");
      }
      URL.revokeObjectURL(url);
    }
    setActive(Math.min(active + files.length, frames - 1));
    e.target.value = "";
  };

  const addSticker = (emoji) => {
    const id = `${Date.now()}${Math.random()}`;
    setStickers((p) => [
      ...p,
      { id, emoji, x: 0.3 + Math.random() * 0.4, y: 0.25 + Math.random() * 0.5, scale: 1 },
    ]);
    setSelected(id);
  };

  const finish = async () => {
    if (!shots.slice(0, frames).every(Boolean)) return setNotice("Fill every frame first.");
    if (side === "right" && !partner) return setNotice("Load Partner 1's Strip ID first.");
    setBusy(true);
    setSelected(null);
    try {
      const { canvas, filterSupported } = await buildHalf({
        shots,
        frames,
        filterCss: css,
        themeId: design.themeId,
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
        setStripId(data.id);
        setSaved(data);
        setNotice(
          cloud
            ? `Saved ${data.id}. Partner 2 can load it from any device.${warn}`
            : `Saved ${data.id} on this browser only (cloud not connected).${warn}`
        );
      } else {
        const { strip, story } = await exportStripAndStory({
          design,
          left: { src: partner.img, stickers: partner.stickers || [] },
          right: { src: canvas, stickers },
          id: stripId,
        });
        setResult({
          strip,
          story,
          stripUrl: strip.toDataURL("image/jpeg", 0.85),
          storyUrl: story.toDataURL("image/jpeg", 0.85),
        });
        setNotice(`Strip and Story are ready below.${warn}`);
      }
    } catch (err) {
      console.error(err);
      setNotice(err?.message || "Something went wrong while rendering. Check the console.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-6 pb-24 pt-8">
      <div className={`flash-overlay ${flash ? "is-flashing" : ""}`} />

      <header className="mb-6 flex flex-wrap items-end justify-between gap-4 animate-fade-up">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-frost">
            {side === "left" ? "Step 1 · Partner 1" : "Step 2 · Partner 2"}
          </p>
          <h1 className="font-display text-4xl font-extrabold">
            {side === "left" ? "Left half" : "Right half"}
            {stripId && <span className="ml-3 text-coral">#{stripId}</span>}
          </h1>
        </div>
        {side === "right" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const id = normalizeId(idInput);
              setIdInput(id);
              setStripId(id);
            }}
            className="flex flex-wrap gap-2"
          >
            <input
              value={idInput}
              onChange={(e) => setIdInput(e.target.value)}
              placeholder="WNTR-1042"
              aria-label="Strip ID"
              className="w-40 rounded-full border border-cream/20 bg-plum px-4 py-2 uppercase tracking-widest focus:border-frost focus:outline-none"
            />
            <Pill active type="submit">Load</Pill>
            <Pill onClick={() => importRef.current?.click()}>Import file</Pill>
            <input ref={importRef} type="file" accept=".json,application/json" hidden onChange={onImport} />
          </form>
        )}
      </header>

      <div className="grid gap-8 lg:grid-cols-2">
        {/* Capture */}
        <section>
          <div className="relative mx-auto aspect-[4/5] w-full max-w-md overflow-hidden rounded-3xl border border-cream/10 bg-plum-soft">
            {mode === "camera" ? (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="h-full w-full -scale-x-100 object-cover"
                style={{ filter: css }}
              />
            ) : (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="absolute inset-0 flex items-center justify-center text-cream/60"
              >
                {shots[active] ? (
                  <img src={shots[active]} alt="" className="h-full w-full object-cover" style={{ filter: css }} />
                ) : (
                  "Tap to upload photo(s)"
                )}
              </button>
            )}
            {guideOn && <PoseOverlay pose={pose} side={side} tone={side === "left" ? "frost" : "coral"} />}
            {camError && mode === "camera" && (
              <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-cream/70">{camError}</p>
            )}
            {count !== null && (
              <div
                key={count}
                className="absolute inset-0 grid place-items-center font-display text-9xl font-extrabold text-cream drop-shadow-lg animate-fade-up"
              >
                {count}
              </div>
            )}
          </div>

          <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={onFiles} />

          <div className="mx-auto mt-5 flex max-w-md flex-wrap items-center justify-center gap-3">
            <Pill active={mode === "camera"} onClick={() => setMode("camera")}>Camera</Pill>
            <Pill active={mode === "upload"} onClick={() => setMode("upload")}>Upload</Pill>
            {mode === "camera" ? (
              <button
                type="button"
                onClick={startCountdown}
                disabled={count !== null || !!camError}
                className="shutter-btn px-6 py-3 font-bold disabled:opacity-50"
              >
                ● Snap frame {active + 1}
              </button>
            ) : (
              <button type="button" onClick={() => fileRef.current?.click()} className="shutter-btn px-6 py-3 font-bold">
                Choose photo(s)
              </button>
            )}
            <Pill onClick={() => place(active, null)}>Clear frame</Pill>
          </div>

          <div className="mx-auto mt-4 flex max-w-md flex-wrap items-center justify-center gap-2">
            {Array.from({ length: frames }, (_, i) => (
              <Pill key={i} active={i === active} onClick={() => setActive(i)}>
                {shots[i] ? "✓ " : ""}Frame {i + 1}
              </Pill>
            ))}
          </div>
        </section>

        {/* Live canvas preview */}
        <section>
          <div
            className="relative mx-auto w-full max-w-md overflow-hidden rounded-xl shadow-2xl"
            style={{ aspectRatio: `${g.W} / ${g.H}` }}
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
              <StickerLayer stickers={stickers} onChange={setStickers} selectedId={selected} onSelect={setSelected} />
            </div>
          </div>
          <p className="mt-2 text-center text-xs text-cream/50">
            Live preview · stickers sit on your half; drag to move, coral dot to resize
          </p>
        </section>
      </div>

      <StripCustomizer design={design} onChange={setDesign} lockFrames={!!partner} />

      {/* Capture tools */}
      <section className="mt-6 grid gap-6 rounded-3xl border border-cream/10 bg-plum-soft p-6 md:grid-cols-2">
        <div className="md:col-span-2">
          <Label>Pose guide</Label>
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
        </div>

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

        <div>
          <Label>Stickers</Label>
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
            <Pill onClick={() => { setStickers([]); setSelected(null); }}>Clear</Pill>
          </div>
        </div>
      </section>

      <div className="mt-8 flex flex-wrap items-center gap-4">
        <button type="button" onClick={finish} disabled={busy} className="shutter-btn px-8 py-3 font-bold disabled:opacity-60">
          {busy ? "Rendering…" : side === "left" ? "Save half & get Strip ID" : "Build strip & Story"}
        </button>
        {notice && <p role="status" className="text-sm text-frost">{notice}</p>}
      </div>

      {side === "left" && saved && (
        <div className="mt-6 flex flex-wrap items-center gap-4 rounded-2xl border border-frost/40 bg-plum-soft p-5 animate-fade-up">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-frost">Your Strip ID</p>
            <p className="font-display text-4xl font-extrabold text-coral">{saved.id}</p>
          </div>
          <Pill onClick={() => navigator.clipboard?.writeText(saved.id)}>Copy ID</Pill>
          <Pill onClick={() => downloadHalfFile(saved.id, saved)}>Download half file</Pill>
          <p className="w-full text-sm text-cream/60">
            Send this ID to Partner 2. If the cloud isn't connected, use "Download half file" and have them "Import file".
          </p>
        </div>
      )}

      {side === "right" && result && (
        <section className="mt-10 grid items-start gap-8 md:grid-cols-[1fr_auto] animate-fade-up">
          <div>
            <Label>Strip</Label>
            <img src={result.stripUrl} alt="Combined strip" className="max-h-[560px] rounded-xl shadow-2xl" />
            <div className="mt-3">
              <Pill active onClick={() => downloadCanvas(result.strip, `strip-${stripId}.png`)}>Download strip</Pill>
            </div>
          </div>
          <div>
            <Label>Instagram Story · 9:16</Label>
            <img src={result.storyUrl} alt="Story" className="w-56 rounded-xl shadow-2xl" />
            <div className="mt-3">
              <Pill active onClick={() => downloadCanvas(result.story, `story-${stripId}.png`)}>Download Story</Pill>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}