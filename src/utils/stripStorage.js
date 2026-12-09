import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const cloudEnabled = Boolean(url && key);
const sb = cloudEnabled ? createClient(url, key, { auth: { persistSession: false } }) : null;

const LOCAL = (id) => `strip:${id}`;
const randomId = () => `WNTR-${Math.floor(1000 + Math.random() * 9000)}`;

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
    const data = { ...payload, id: randomId() };

    if (!cloudEnabled) {
      if (loadLocal(data.id)) continue;
      if (!saveLocal(data)) throw new Error("Browser storage is full");
      return { data, cloud: false };
    }

    const { error } = await sb.from("strips").insert({ id: data.id, data });
    if (!error) {
      saveLocal(data); // best-effort local copy
      return { data, cloud: true };
    }
    if (error.code === "23505") continue; // ID already taken, try another

    console.error(error);
    if (!saveLocal(data)) throw new Error("Couldn't save online or locally");
    return { data, cloud: false };
  }
  throw new Error("Couldn't find a free Strip ID");
}

// Returns the saved half, or null if the ID doesn't exist.
export async function fetchHalf(id) {
  if (cloudEnabled) {
    const { data, error } = await sb.rpc("get_strip", { p_id: id });
    if (error) {
      const local = loadLocal(id);
      if (local) return local;
      throw error;
    }
    if (data) return data;
  }
  return loadLocal(id);
}