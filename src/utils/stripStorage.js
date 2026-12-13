import { createClient } from "@supabase/supabase-js";
import { generateStripId, altId } from "./stripId.js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
const TTL = 72 * 60 * 60 * 1000; // unfinished halves only

export const cloudEnabled = Boolean(url && key);
const sb = cloudEnabled ? createClient(url, key, { auth: { persistSession: false } }) : null;

const LOCAL = (id) => `strip:${id}`;

function saveLocal(data) {
  try {
    localStorage.setItem(LOCAL(data.id), JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

function loadLocal(id) {
  try {
    const raw = localStorage.getItem(LOCAL(id));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

// payload = everything except the id. Returns { data, cloud }.
export async function createHalf(payload) {
  for (let i = 0; i < 10; i++) {
    const data = { ...payload, id: generateStripId() };

    if (!cloudEnabled) {
      if (loadLocal(data.id)) continue;
      if (!saveLocal(data)) throw new Error("Browser storage is full");
      return { data, cloud: false };
    }

    const { error } = await sb.from("strips").insert({ id: data.id, data });
    if (!error) return { data, cloud: true };
    if (error.code === "23505") continue; // ID taken, try another
    console.error(error);
    throw new Error(`Cloud save failed: ${error.message}`);
  }
  throw new Error("Couldn't find a free Strip ID");
}

// -> { state: "waiting" | "completed" | "expired" | "missing", completed_at? }
export async function fetchStatus(id) {
  if (cloudEnabled) {
    const { data, error } = await sb.rpc("strip_status", { p_id: id });
    if (error) throw error;
    return data || { state: "missing" };
  }
  const local = loadLocal(id);
  if (!local) return { state: "missing" };
  if (Date.now() - (local.createdAt || 0) > TTL) return { state: "expired" };
  return { state: "waiting" };
}

async function tryOne(id) {
  const st = await fetchStatus(id);
  if (st.state !== "waiting") return { status: st.state, data: null };
  if (cloudEnabled) {
    const { data, error } = await sb.rpc("get_strip", { p_id: id });
    if (error) throw error;
    return data ? { status: "waiting", data } : { status: "missing", data: null };
  }
  const data = loadLocal(id);
  return data ? { status: "waiting", data } : { status: "missing", data: null };
}

// -> { status, data, id }  (id = the ID that actually matched, HALF- or legacy WNTR-)
export async function fetchHalf(id) {
  const first = await tryOne(id);
  if (first.status !== "missing") return { ...first, id };
  const alt = altId(id);
  if (alt) {
    const second = await tryOne(alt);
    if (second.status !== "missing") return { ...second, id: alt };
  }
  return { ...first, id };
}

// payload = { frames, themeId, strip: jpegDataUrl, story: jpegDataUrl } -> { ok, reason?, completed_at? }
export async function completeStrip(id, payload) {
  if (!cloudEnabled) return { ok: false, reason: "local" };
  const { data, error } = await sb.rpc("complete_strip", { p_id: id, p_completed: payload });
  if (error) throw error;
  return data;
}

// -> { completed: {strip, story, frames, themeId}, completed_at } | null
export async function fetchCompleted(id) {
  if (!cloudEnabled) return null;
  const { data, error } = await sb.rpc("get_completed", { p_id: id });
  if (error) throw error;
  return data || null;
}