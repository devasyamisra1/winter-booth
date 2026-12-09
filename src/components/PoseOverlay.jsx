// Shapes are written for the LEFT cell (seam at x=100). The right cell mirrors them.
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

const SHOULDERS = (cx) => [
  ["M", cx - 44, 125],
  ["C", cx - 40, 100, cx - 24, 92, cx, 92],
  ["C", cx + 24, 92, cx + 40, 100, cx + 44, 125],
];

export const POSES = {
  heart: [
    { p: halfHeart(56, 13, 22) },
    { p: [["M", 100, 80], ["L", 96, 98]] },
    { p: [["M", 93, 84], ["L", 87, 100]] },
  ],
  hearts: [
    { p: halfHeart(50, 20, 34) },
    { p: [["M", 84, 74], ["C", 72, 80, 66, 94, 64, 112]] },
    { p: [["M", 100, 88], ["C", 97, 100, 95, 112, 95, 125]] },
  ],
  peace: [
    { p: [["M", 72, 78], ["L", 62, 38]] },
    { p: [["M", 86, 78], ["L", 90, 34]] },
    { e: [78, 98, 15, 13] },
  ],
  highfive: [
    { e: [100, 68, 15, 20] },
    { p: [["M", 92, 50], ["L", 90, 28]] },
    { p: [["M", 100, 48], ["L", 100, 24]] },
  ],
  lean: [
    { e: [76, 58, 22, 28] },
    { p: [["M", 24, 125], ["C", 28, 102, 50, 94, 76, 94], ["C", 90, 94, 100, 98, 100, 108]] },
  ],
  kiss: [
    { e: [70, 62, 22, 28] },
    { p: SHOULDERS(70) },
    { p: halfHeart(22, 8, 14) },
  ],
  hug: [
    { e: [60, 52, 20, 26] },
    { p: [["M", 8, 125], ["C", 12, 100, 36, 92, 60, 92], ["C", 84, 92, 100, 96, 100, 104]] },
  ],
  face: [{ e: [58, 46, 20, 26] }, { p: SHOULDERS(58) }],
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
  ["peace", "Peace ✌️"],
  ["highfive", "High five"],
  ["lean", "Heads together"],
  ["kiss", "Cheek kiss"],
  ["hug", "Hug"],
  ["face", "Face + shoulders"],
  ["thirds", "Thirds"],
];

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
      preserveAspectRatio="xMidYMid slice"
      className={`pose-guide ${tone === "coral" ? "is-coral" : ""}`}
      aria-hidden="true"
    >
      {shape.map((s, i) =>
        s.e ? (
          <ellipse key={i} cx={mir(s.e[0], left)} cy={s.e[1]} rx={s.e[2]} ry={s.e[3]} />
        ) : (
          <path key={i} d={toD(s.p, left)} />
        )
      )}
    </svg>
  );
}