import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Pill } from "../components/StripCustomizer.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import {
  listCompleted,
  listWaiting,
  untrackWaiting,
  removeCompleted,
  downloadBlob,
  timeLeft,
  extFor,
} from "../utils/vaultStorage.js";
import { syncWaiting } from "../utils/vaultSync.js";
import { loadSample } from "../utils/sampleStrip.js";
import { copyText, partnerLink } from "../utils/stripId.js";
import { track } from "../utils/analytics.js";
import { shareImage } from "../utils/shareImage.js";

export default function Vault() {
  const [items, setItems] = useState(null);
  const [waiting, setWaiting] = useState([]);
  const [thumbs, setThumbs] = useState({});
  const [now, setNow] = useState(Date.now());
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const say = (t) => {
    setNote(t);
    setTimeout(() => setNote(""), 2500);
  };

  const refresh = useCallback(async () => {
    try {
      await syncWaiting();
    } catch (e) {
      console.error(e);
    }
    try {
      setItems(await listCompleted());
    } catch {
      setError("Couldn’t open saved strips. Is private browsing on?");
      setItems([]);
    }
    setWaiting(listWaiting());
    setNow(Date.now());
  }, []);

  useEffect(() => {
    refresh();
    const tick = setInterval(() => setNow(Date.now()), 30000);
    const poll = setInterval(() => {
      if (listWaiting().length) refresh();
    }, 20000);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(tick);
      clearInterval(poll);
      window.removeEventListener("focus", refresh);
    };
  }, [refresh]);

  useEffect(() => {
    if (!items) return;
    const map = Object.fromEntries(items.map((i) => [i.key, URL.createObjectURL(i.thumb)]));
    setThumbs(map);
    return () => Object.values(map).forEach((u) => URL.revokeObjectURL(u));
  }, [items]);

  const done = items || [];

  const sample = async () => {
    setBusy(true);
    try {
      await loadSample();
      await refresh();
    } catch (e) {
      console.error(e);
      setError("Couldn’t build the sample strip.");
    } finally {
      setBusy(false);
    }
  };

  const copy = async (text, label) => say((await copyText(text)) ? `${label} copied` : "Couldn’t copy. Select and copy manually.");

  const share = async (id) => {
    try {
      await navigator.share({ title: "HalfFrame", text: `Shoot your half of our photo strip ${id}`, url: partnerLink(id) });
    } catch {
      /* cancelled */
    }
  };

  const roleText = (r) =>
    r === "p1" ? "Finished by Partner 2" : r === "p2" ? "You completed this" : r === "sample" ? "Sample strip" : "";

  return (
    <main className="mx-auto min-h-dvh max-w-6xl px-4 pb-16 pt-10 sm:px-6">
      <header className="mb-6 animate-fade-up">
        <p className="text-xs font-bold uppercase tracking-[0.25em] text-frost">Saved on this device</p>
        <h1 className="font-display text-4xl font-extrabold">
          Strip <span className="text-coral">Vault</span>
        </h1>
        <p className="mt-2 max-w-xl text-cream/70">
          Completed strips stay here for both partners until you delete them. Unfinished halves wait for Partner 2 for 3 days.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link to="/start" className="shutter-btn inline-flex min-h-11 items-center px-5 py-2 text-sm font-bold">
            ＋ Start New Strip
          </Link>
          <Link
            to="/complete"
            className="inline-flex min-h-11 items-center rounded-full border border-cream/25 px-5 py-2 text-sm font-bold text-cream transition hover:bg-cream/10"
          >
            Complete a friend’s strip
          </Link>
        </div>
        {note && <p role="status" className="toast mt-3 inline-block rounded-full bg-frost px-4 py-1.5 text-sm font-bold text-plum">{note}</p>}
      </header>

      <aside className="mb-8 rounded-2xl border border-frost/25 bg-plum-soft p-4 text-sm text-cream/80 animate-fade-up">
        <p className="font-bold text-frost">🔒 How your strips are stored</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Partner 1’s unfinished half is saved in a shared database so Partner 2 can open it on any device. It expires after 3 days. Anyone with the Strip ID or link can open it, so only share it with your partner.</li>
          <li>Completed strips are saved in this browser’s Vault and stay until you delete them or clear your browser data. When you’re online, a smaller copy is also stored in the shared database so Partner 1 receives it too.</li>
          <li>Deleting a strip here removes it from this device only.</li>
          <li>Analytics, if turned on, only counts button actions. Photos and Strip IDs are never sent.</li>
        </ul>
      </aside>

      {error && <p className="mb-4 rounded-xl bg-coral/10 p-3 text-sm text-coral">{error}</p>}
      {items === null && <p className="animate-pulse text-cream/60">Loading…</p>}

      {waiting.length > 0 && (
        <section className="mb-10">
          <h2 className="mb-3 font-display text-xl font-extrabold">Waiting for Partner 2</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {waiting.map((w) => (
              <article key={w.id} className="rounded-3xl border border-cream/10 bg-plum-soft p-4 animate-fade-up">
                <div className="flex gap-3">
                  <div className="grid h-24 w-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-plum text-2xl">
                    {w.thumb ? <img src={w.thumb} alt="" className="h-full w-full object-cover" /> : "⏳"}
                  </div>
                  <div className="min-w-0">
                    <StatusBadge done={false} />
                    <p className="mt-2 font-display text-xl font-extrabold text-coral">#{w.id}</p>
                    <p className="text-xs text-cream/60">
                      {w.frames} frames · {timeLeft(w.expiresAt, now)} to finish
                    </p>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Pill onClick={() => copy(w.id, "ID")}>Copy ID</Pill>
                  <Pill active onClick={() => copy(partnerLink(w.id), "Link")}>Copy link</Pill>
                  {typeof navigator !== "undefined" && navigator.share && <Pill onClick={() => share(w.id)}>Share</Pill>}
                  <Pill onClick={() => { untrackWaiting(w.id); setWaiting(listWaiting()); }}>Dismiss</Pill>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {items !== null && done.length === 0 && (
        <div className="rounded-3xl border border-dashed border-cream/20 p-10 text-center animate-fade-up">
          <p className="text-5xl">🗃️</p>
          <p className="mt-3 font-display text-xl font-extrabold">No completed strips yet</p>
          <p className="mt-1 text-sm text-cream/60">Finished strips appear here for both partners. Want to try it first?</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={sample}
              disabled={busy}
              className="shutter-btn inline-flex min-h-11 items-center px-6 py-2.5 font-bold disabled:opacity-60"
            >
              {busy ? "Building…" : "Load Sample Couple Strip"}
            </button>
            <Link
              to="/start"
              className="inline-flex min-h-11 items-center rounded-full border border-cream/25 px-6 py-2.5 font-bold text-cream transition hover:bg-cream/10"
            >
              Start a real one
            </Link>
          </div>
        </div>
      )}

      {done.length > 0 && (
        <section>
          <h2 className="mb-3 font-display text-xl font-extrabold">Completed</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {done.map((i) => (
              <article key={i.key} className="rounded-3xl border border-cream/10 bg-plum-soft p-4 animate-fade-up">
                <div className="grid h-64 place-items-center overflow-hidden rounded-2xl bg-plum">
                  {thumbs[i.key] && <img src={thumbs[i.key]} alt={`Strip ${i.id}`} className="h-full object-contain" />}
                </div>
                <div className="mt-3">
                  <p className="font-display text-xl font-extrabold text-coral">#{i.id}</p>
                  <p className="text-xs text-cream/60">
                    {i.frames} frames · {new Date(i.createdAt).toLocaleDateString()}
                    {roleText(i.role) && ` · ${roleText(i.role)}`}
                  </p>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <StatusBadge done />
                  <span className="text-xs text-cream/50">Kept until you delete it</span>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Pill
                    active
                    onClick={() => {
                      downloadBlob(i.strip, `strip-${i.id}.${extFor(i.strip)}`);
                      track("strip_exported", { source: "vault" });
                    }}
                  >
                    Strip
                  </Pill>
                  <Pill
                    active
                    onClick={() => {
                      downloadBlob(i.story, `story-${i.id}.${extFor(i.story)}`);
                      track("story_exported", { source: "vault", method: "download" });
                    }}
                  >
                    Story 9:16
                  </Pill>
                                    <Pill
                    onClick={() =>
                      shareImage(i.strip, `strip-${i.id}.${extFor(i.strip)}`, "My HalfFrame strip").then(
                        (r) => r === "shared" && track("strip_exported", { source: "vault", method: "share" })
                      )
                    }
                  >
                    Share strip
                  </Pill>
                  <Pill
                    onClick={() =>
                      shareImage(i.story, `story-${i.id}.${extFor(i.story)}`, "My HalfFrame Story").then(
                        (r) => r === "shared" && track("story_exported", { source: "vault", method: "share" })
                      )
                    }
                  >
                    Share Story
                  </Pill>
                  <Pill onClick={() => removeCompleted(i.key).then(refresh)}>Delete</Pill>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}