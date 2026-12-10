import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Pill } from "../components/StripCustomizer.jsx";
import { listCompleted, removeCompleted, downloadBlob, timeLeft } from "../utils/vaultStorage.js";

export default function Vault() {
  const [items, setItems] = useState(null);
  const [thumbs, setThumbs] = useState({});
  const [now, setNow] = useState(Date.now());
  const [error, setError] = useState("");

  const load = () =>
    listCompleted()
      .then(setItems)
      .catch(() => {
        setError("Couldn't open saved strips. Is private browsing on?");
        setItems([]);
      });

  useEffect(() => {
    load();
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!items) return;
    const map = Object.fromEntries(items.map((i) => [i.key, URL.createObjectURL(i.thumb)]));
    setThumbs(map);
    return () => Object.values(map).forEach((u) => URL.revokeObjectURL(u));
  }, [items]);

  const live = (items || []).filter((i) => i.expiresAt > now);

  return (
    <main className="mx-auto min-h-dvh max-w-6xl px-4 pb-24 pt-10 sm:px-6">
      <header className="mb-8 animate-fade-up">
        <p className="text-xs font-bold uppercase tracking-[0.25em] text-frost">Saved on this device</p>
        <h1 className="font-display text-4xl font-extrabold">
          Strip <span className="text-coral">Vault</span>
        </h1>
        <p className="mt-2 max-w-xl text-cream/70">
          Finished strips stay here for 3 days, then disappear. Download anything you want to keep.
        </p>
      </header>

      {error && <p className="mb-4 rounded-xl bg-coral/10 p-3 text-sm text-coral">{error}</p>}
      {items === null && <p className="animate-pulse text-cream/60">Loading…</p>}

      {items !== null && live.length === 0 && (
        <div className="rounded-3xl border border-dashed border-cream/20 p-10 text-center animate-fade-up">
          <p className="text-5xl">🗃️</p>
          <p className="mt-3 font-display text-xl font-extrabold">Nothing saved yet</p>
          <p className="mt-1 text-sm text-cream/60">Completed strips from Partner 2 show up here.</p>
          <Link to="/complete" className="shutter-btn mt-6 inline-flex min-h-11 items-center px-6 py-2.5 font-bold">
            Complete a strip →
          </Link>
        </div>
      )}

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {live.map((i) => (
          <article key={i.key} className="rounded-3xl border border-cream/10 bg-plum-soft p-4 animate-fade-up">
            <div className="grid h-64 place-items-center overflow-hidden rounded-2xl bg-plum">
              {thumbs[i.key] && <img src={thumbs[i.key]} alt={`Strip ${i.id}`} className="h-full object-contain" />}
            </div>
            <div className="mt-3 flex items-center justify-between gap-2">
              <div>
                <p className="font-display text-xl font-extrabold text-coral">#{i.id}</p>
                <p className="text-xs text-cream/60">
                  {i.frames} frames · {new Date(i.createdAt).toLocaleDateString()}
                </p>
              </div>
              <span
                className={`rounded-full border px-3 py-1 text-xs font-bold ${
                  i.expiresAt - now < 6 * 3600 * 1000 ? "border-coral text-coral" : "border-frost/50 text-frost"
                }`}
              >
                {timeLeft(i.expiresAt, now)}
              </span>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Pill active onClick={() => downloadBlob(i.strip, `strip-${i.id}.png`)}>Strip</Pill>
              <Pill active onClick={() => downloadBlob(i.story, `story-${i.id}.png`)}>Story 9:16</Pill>
              <Pill onClick={() => removeCompleted(i.key).then(load)}>Delete</Pill>
            </div>
          </article>
        ))}
      </div>
    </main>
  );
}