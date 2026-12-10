import { designFromTheme } from "../data/stripThemes.js";
import { L, buildHalf, renderStripCanvas, renderStory } from "./renderStripCanvas.js";
import { canvasToBlob, makeThumb, saveCompleted } from "./vaultStorage.js";

const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';

function cell(i, who) {
  const c = document.createElement("canvas");
  c.width = L.cellW;
  c.height = L.cellH;
  const x = c.getContext("2d");
  const g = x.createLinearGradient(0, 0, L.cellW, L.cellH);
  g.addColorStop(0, who === "P1" ? "#6CE5E8" : "#FF5D73");
  g.addColorStop(1, "#2B1D33");
  x.fillStyle = g;
  x.fillRect(0, 0, L.cellW, L.cellH);
  x.fillStyle = "rgba(251,246,238,0.75)";
  for (let k = 0; k < 28; k++) {
    x.beginPath();
    x.arc(((k * 97 + i * 41) % L.cellW), ((k * 61 + i * 83) % L.cellH), 2 + (k % 4), 0, Math.PI * 2);
    x.fill();
  }
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.font = `${L.cellW * 0.46}px ${EMOJI_FONT}`;
  const set = who === "P1" ? ["🧣", "☃️", "🧤"] : ["🎄", "☕", "🦌"];
  x.fillText(set[i % 3], L.cellW / 2, L.cellH / 2);
  return c.toDataURL("image/jpeg", 0.9);
}

export async function loadSample() {
  const design = {
    ...designFromTheme("winter-sweater", 3),
    city1: "Delhi",
    city2: "Boston",
    caption: "Sample strip",
  };
  const mk = async (who) =>
    (await buildHalf({ shots: [0, 1, 2].map((i) => cell(i, who)), frames: 3, filterCss: "none", themeId: design.themeId, tag: who }))
      .canvas;
  const [a, b] = await Promise.all([mk("P1"), mk("P2")]);
  const strip = await renderStripCanvas({ design, left: { src: a }, right: { src: b }, id: "SAMPLE", scale: 1 });
  const story = await renderStory({ strip, design, id: "SAMPLE" });
  const [stripBlob, storyBlob, thumbBlob] = await Promise.all([
    canvasToBlob(strip),
    canvasToBlob(story),
    makeThumb(strip),
  ]);
  return saveCompleted({
    id: "SAMPLE",
    frames: 3,
    themeId: design.themeId,
    stripBlob,
    storyBlob,
    thumbBlob,
    role: "sample",
  });
}