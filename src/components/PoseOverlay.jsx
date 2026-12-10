// Each guide lives in a 100x125 box (one 4:5 cell). Shapes are drawn for the LEFT cell,
// with the seam at x=100; the right cell mirrors them. Head ≈ 34x44 (a third of the frame),
// neck ≈ half the head width, shoulders ≈ 2.5 head widths, hand ≈ 0.8 face height.

const halfHeart = (top, hw, h) => {
  const X = (v) => 100 + (v / 13) * hw;
  const Y = (v) => top + (v / 22) * h;
  return [
    ["M", X(0), Y(7)],
    ["C", X(-1), Y(2), X(-4), Y(0), X(-7), Y(0)],
    ["C", X(-11), Y(0), X(-13), Y(3), X(-13), Y(7)],
    ["C", X(-13), Y(13), X(-5), Y(18), X(0), Y(22)],
  ];
};

const person = (cx, dy = 0, { left = true, right = true } = {}) => {
  const out = [
    { e: [cx, 48 + dy, 17, 22, 0] },
    { p: [["M", cx - 8, 67 + dy], ["L", cx - 8, 86 + dy]] },
    { p: [["M", cx + 8, 67 + dy], ["L", cx + 8, 86 + dy]] },
  ];
  if (left)
    out.push({
      p: [["M", cx - 8, 86 + dy], ["C", cx - 24, 88 + dy, cx - 38, 92 + dy, cx - 43, 104 + dy], ["L", cx - 45, 130 + dy]],
    });
  if (right)
    out.push({
      p: [["M", cx + 8, 86 + dy], ["C", cx + 24, 88 + dy, cx + 38, 92 + dy, cx + 43, 104 + dy], ["L", cx + 45, 130 + dy]],
    });
  return out;
};

export const POSES = {
  heart: [
    ...person(54, 0, { right: false }),
    { p: halfHeart(64, 8, 15) },
    { p: [["M", 92, 72], ["C", 90, 86, 88, 98, 86, 112]] },
    { p: [["M", 100, 79], ["C", 99, 92, 97, 102, 96, 114]] },
  ],
  hearts: [
    ...person(50, -2, { right: false }),
    { p: halfHeart(72, 19, 32) },
    { p: [["M", 100, 104], ["C", 99, 114, 98, 121, 97, 128]] },
    { p: [["M", 84, 92], ["C", 78, 102, 72, 114, 68, 128]] },
  ],
  lean: [{ e: [82, 46, 17, 22, 8] }, ...person(72, 6).slice(1)],
  kiss: [{ e: [78, 54, 17, 22, 14] }, ...person(68, 8).slice(1), { p: halfHeart(54, 5, 9) }],
  peace: [
    ...person(62, 0, { left: false }),
    { e: [28, 76, 8, 9, 0] },
    { p: [["M", 25, 67], ["L", 18, 47]] },
    { p: [["M", 31, 67], ["L", 36, 48]] },
    { p: [["M", 21, 77], ["L", 14, 71]] },
    { p: [["M", 22, 84], ["C", 21, 96, 20, 106, 19, 120]] },
    { p: [["M", 34, 84], ["C", 35, 96, 36, 106, 37, 120]] },
  ],
  highfive: [
    ...person(48, 4, { right: false }),
    { e: [100, 70, 10, 9, 0] },
    { p: [["M", 91, 62], ["L", 89, 42]] },
    { p: [["M", 95, 61], ["L", 95, 38]] },
    { p: [["M", 99, 61], ["L", 100, 36]] },
    { p: [["M", 90, 71], ["L", 81, 60]] },
    { p: [["M", 92, 78], ["L", 91, 102]] },
  ],
  hug: [
    ...person(56, 4),
    { p: [["M", 100, 108], ["C", 86, 108, 72, 102, 66, 94]] },
    { p: [["M", 100, 122], ["C", 82, 122, 66, 112, 58, 100]] },
    { e: [63, 92, 6, 5, -25] },
  ],
  face: person(58, 0),
  thirds: [
    { p: [["M", 33.3, 0], ["L", 33.3, 125]] },
    { p: [["M", 66.6, 0], ["L", 66.6, 125]] },
    { p: [["M", 0, 41.6], ["L", 100, 41.6]] },
    { p: [["M", 0, 83.3], ["L", 100, 83.3]] },
  ],
};

export const POSE_LIST = [
  ["heart", "Finger heart"],
  ["hearts", "Heart hands 🫶"],
  ["lean", "Heads together"],
  ["kiss", "Cheek kiss"],
  ["peace", "Peace ✌️"],
  ["highfive", "High five"],
  ["hug", "Hug"],
  ["face", "Face + shoulders"],
  ["thirds", "Thirds"],
];

// Plain-language instructions; "edge" is the side of the frame that touches the seam.
export function poseInfo(key, side = "left") {
  const edge = side === "left" ? "right" : "left";
  const outer = side === "left" ? "left" : "right";
  const label = (POSE_LIST.find(([k]) => k === key) || [key, key])[1];
  const T = {
    heart: {
      head: "Tilt slightly toward the seam, eyes on the upper-third line.",
      hands: `Raise one hand beside your cheek on the ${edge} side. Cross thumb and index into a small half-heart whose curve touches the ${edge} edge.`,
      distance: "Head about 50 cm from the lens (fills a third of the frame). Hand about 30 cm out, just below chin level.",
    },
    hearts: {
      head: "Keep your head upright and slightly toward the seam.",
      hands: `Shape half of a big heart 🫶 with your hands at chest level, fingertips reaching the ${edge} edge.`,
      distance: "Head about 50 cm from the lens. Hands about 35 cm out, below your chin.",
    },
    lean: {
      head: `Tilt about 10° toward the seam until your temple touches the ${edge} edge.`,
      hands: "Hands down and relaxed. Let your shoulder slope toward the seam.",
      distance: `About 50 cm from the lens. Sit nearer the ${edge} side of the frame.`,
    },
    kiss: {
      head: `Tilt about 15° toward the seam and drop your chin a little. Your cheek meets the ${edge} edge.`,
      hands: "Optional: rest a hand under your chin. Aim the kiss at the small heart mark.",
      distance: "About 40 cm from the lens. Closer than usual so the cheek fills the seam.",
    },
    peace: {
      head: "Face the camera, head straight, small smile.",
      hands: `Make a V with index and middle finger beside your ${outer} cheek, palm facing the lens.`,
      distance: "Head about 50 cm from the lens. Hand about 35 cm out, level with your cheek.",
    },
    highfive: {
      head: "Look at the camera, slightly toward the seam.",
      hands: `Raise an open palm at the ${edge} edge, fingers up and spread, as if touching your partner's hand.`,
      distance: "Palm about 35 cm from the lens with your wrist at chin height.",
    },
    hug: {
      head: "Lean toward the seam and tuck your cheek in slightly.",
      hands: `Your partner's arm wraps in from the ${edge} edge and rests on your shoulder. Relax that shoulder.`,
      distance: "About 50 cm from the lens. Shoulders should fill the bottom of the frame.",
    },
    face: {
      head: "Center your face in the oval, eyes on the upper-third line.",
      hands: "Hands out of frame.",
      distance: "About arm's length (50 cm). Shoulders follow the bottom curve.",
    },
    thirds: {
      head: "Put your eyes on the top horizontal line.",
      hands: "Anywhere on the grid.",
      distance: "About 50 cm from the lens.",
    },
  };
  return { label, ...(T[key] || T.face) };
}

const mir = (x, left) => (left ? x : 100 - x);
const toD = (cmds, left) =>
  cmds
    .map(([c, ...n]) => c + n.map((v, i) => (i % 2 === 0 ? +mir(v, left).toFixed(2) : +v.toFixed(2))).join(" "))
    .join("");

export default function PoseOverlay({ pose = "heart", side = "left", tone = "frost" }) {
  const shape = POSES[pose];
  if (!shape) return null;
  const left = side === "left";
  return (
    <svg
      viewBox="0 0 100 125"
      preserveAspectRatio="xMidYMid meet"
      className={`pose-guide ${tone === "coral" ? "is-coral" : ""}`}
      aria-hidden="true"
    >
      {shape.map((s, i) => {
        if (s.e) {
          const [cx, cy, rx, ry, rot = 0] = s.e;
          const x = mir(cx, left);
          const r = left ? rot : -rot;
          return (
            <ellipse
              key={i}
              cx={x}
              cy={cy}
              rx={rx}
              ry={ry}
              transform={r ? `rotate(${r} ${x} ${cy})` : undefined}
            />
          );
        }
        return <path key={i} d={toD(s.p, left)} />;
      })}
    </svg>
  );
}