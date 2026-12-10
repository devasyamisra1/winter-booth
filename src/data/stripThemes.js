export const PATTERNS = [
  ["none", "None"],
  ["sprockets", "Sprockets"],
  ["checkerboard", "Checkerboard"],
  ["dots", "Dots"],
  ["airmail", "Airmail"],
  ["snowflakes", "Snowflakes"],
  ["diagonal-stripes", "Candy stripes"],
  ["hearts-mini", "Mini hearts"],
  ["stars-twinkle", "Twinkle stars"],
  ["gingham-plaid", "Gingham"],
  ["wave-zig", "Wave zig"],
  ["polaroid-grid", "Film marks"],
];

export const SEAMS = [
  ["seamless", "Seamless"],
  ["thin-line", "Thin line"],
  ["zigzag-tear", "Zigzag tear"],
];

export const THEMES = {
  "classic-cream": {
    id: "classic-cream", name: "Classic Cream",
    bg: "#FBF6EE", ink: "#19131C", border: "#FF5D73", accent2: "#19131C", photoBg: "#261C2B",
    caption: "Two halves, one winter",
    defaults: { pattern: "none", seam: "thin-line", bgMode: "original", rounded: false },
    extras: { grain: true, ticket: true, frame: "ring" },
  },
  "midnight-neon": {
    id: "midnight-neon", name: "Midnight Neon",
    bg: "#141118", ink: "#F4F0F7", border: "#6CE5E8", accent2: "#FF4D8D", photoBg: "#1F1A27",
    caption: "After dark, together",
    defaults: { pattern: "sprockets", seam: "thin-line", bgMode: "unified", rounded: false },
    extras: { neon: true, frame: "ring" },
  },
  "winter-sweater": {
    id: "winter-sweater", name: "Winter Sweater",
    bg: "#8B1E3F", ink: "#FFFDF9", border: "#FFFDF9", accent2: "#234E3F", photoBg: "#5E1429",
    caption: "Cozy season, cozy us",
    defaults: { pattern: "snowflakes", seam: "seamless", bgMode: "original", rounded: false },
    extras: { nordic: true, frame: "none" },
  },
  "y2k-check": {
    id: "y2k-check", name: "Y2K Check",
    bg: "#C9B6FF", ink: "#2A1B4D", border: "#FFE680", accent2: "#FFFFFF", photoBg: "#8F78D9",
    caption: "winter break 4ever",
    defaults: { pattern: "checkerboard", seam: "seamless", bgMode: "original", rounded: true },
    extras: { frame: "none" },
  },
  "airmail-post": {
    id: "airmail-post", name: "Airmail Post",
    bg: "#EFE3CE", ink: "#2A2623", border: "#D9434E", accent2: "#2B59C3", photoBg: "#D8C9AC",
    caption: "Wish you were here",
    defaults: { pattern: "airmail", seam: "zigzag-tear", bgMode: "original", rounded: false },
    extras: { grain: true, postmark: true, frame: "none" },
  },
  "matte-noir": {
    id: "matte-noir", name: "Matte Noir",
    bg: "#1B1B1E", ink: "#E9E4D8", border: "#E5C158", accent2: "#E5C158", photoBg: "#26262A",
    caption: "Us, in black & gold",
    defaults: { pattern: "none", seam: "thin-line", bgMode: "unified", rounded: false },
    extras: { frame: "hairline" },
  },
};

export const THEME_LIST = Object.values(THEMES);
export const getTheme = (id) => THEMES[id] || THEMES["classic-cream"];

export const designFromTheme = (id = "classic-cream", frames = 3) => {
  const t = getTheme(id);
  return {
    themeId: t.id,
    frames,
    borderColor: t.border,
    pattern: t.defaults.pattern,
    seam: t.defaults.seam,
    bgMode: t.defaults.bgMode,
    rounded: t.defaults.rounded,
    caption: t.caption,
    city1: "",
    city2: "",
    showDate: true,
  };
};