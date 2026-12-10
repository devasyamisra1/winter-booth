/*
 * SETUP (all optional, the app works with none of them):
 *  - GA4:     paste Google's gtag snippet in index.html (see the commented block there).
 *  - PostHog: paste the snippet from PostHog > Project settings in index.html.
 *  - Vercel:  enable Web Analytics in the Vercel dashboard, then uncomment the Vercel block
 *             in index.html. Custom events may need a paid Vercel plan.
 *  - Custom:  call onAnalyticsEvent((name, props) => ...) once, e.g. in main.jsx.
 *  - Debug:   events print in the console during `npm run dev`, or in production when
 *             VITE_ANALYTICS_DEBUG=true.
 * Strip IDs, photos and URLs are never sent.
 */

export const EVENTS = [
  "partner1_strip_created",
  "partner2_strip_loaded",
  "partner2_strip_completed",
  "photo_snapped",
  "photo_uploaded",
  "pose_guide_selected",
  "pattern_selected",
  "strip_exported",
  "story_exported",
  "strip_reset",
];

const BLOCKED = new Set(["id", "stripid", "strip_id", "img", "image", "url", "email"]);
const hooks = new Set();

export function onAnalyticsEvent(fn) {
  hooks.add(fn);
  return () => hooks.delete(fn);
}

function clean(props) {
  const out = {};
  for (const [k, v] of Object.entries(props || {})) {
    if (BLOCKED.has(k.toLowerCase())) continue;
    if (typeof v === "number" || typeof v === "boolean") out[k] = v;
    else if (typeof v === "string") out[k] = v.slice(0, 80);
  }
  return out;
}

export function track(name, props) {
  if (typeof window === "undefined") return;
  const payload = clean(props);

  try {
    if (typeof window.gtag === "function") window.gtag("event", name, payload);
  } catch {
    /* analytics must never break the app */
  }
  try {
    if (window.posthog && typeof window.posthog.capture === "function") window.posthog.capture(name, payload);
  } catch {
    /* ignore */
  }
  try {
    if (typeof window.va === "function") window.va("event", { name, data: payload });
  } catch {
    /* ignore */
  }
  for (const fn of hooks) {
    try {
      fn(name, payload);
    } catch {
      /* ignore */
    }
  }
  if (import.meta.env.DEV || import.meta.env.VITE_ANALYTICS_DEBUG === "true") {
    console.debug("[analytics]", name, payload);
  }
}