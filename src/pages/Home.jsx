import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

const drops = [
  { emoji: "🧣", title: "Matching Scarf Frames", note: "Cozy knit borders for your strip" },
  { emoji: "✨", title: "Snow-Globe Filter", note: "Falling flakes over every shot" },
  { emoji: "💌", title: "Mystery Couple Prompts", note: "Surprise poses to try together" },
];

export default function Home() {
  const [stripId, setStripId] = useState("");
  const navigate = useNavigate();

  const goComplete = (e) => {
    e.preventDefault();
    const id = stripId.trim().toUpperCase();
    if (id) navigate(`/complete?id=${encodeURIComponent(id)}`);
  };

  return (
    <main className="mx-auto max-w-6xl px-6 pb-24">
      {/* Hero */}
      <section className="py-16 text-center animate-fade-up">
        <p className="text-sm font-bold uppercase tracking-[0.25em] text-frost">
          Winter Break Couples Photobooth
        </p>
        <h1 className="mx-auto mt-4 max-w-3xl font-display text-5xl font-extrabold leading-tight sm:text-6xl">
          Two halves. <span className="text-coral">One</span> strip.
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-cream/70">
          Shoot your half anywhere, send your partner a Strip ID, and let them
          finish the picture.
        </p>
      </section>

      {/* Action cards */}
      <section className="grid gap-6 md:grid-cols-2">
        {/* Partner 1 */}
        <article
          className="relative overflow-hidden rounded-3xl border border-cream/10 bg-plum-soft p-8 animate-fade-up"
          style={{ animationDelay: "0.1s" }}
        >
          <div className="relative mb-6 h-40 rounded-2xl bg-plum">
            <svg viewBox="0 0 200 160" className="pose-guide">
              <circle cx="100" cy="55" r="26" />
              <path d="M100 81 C60 90 45 120 45 150" />
              <path d="M100 81 V150" />
            </svg>
            <div className="absolute inset-y-0 right-0 w-1/2 rounded-r-2xl bg-plum/70" />
          </div>
          <span className="text-xs font-bold uppercase tracking-widest text-coral">Step 1</span>
          <h2 className="mt-1 font-display text-2xl font-extrabold">
            Start Left Half (Partner 1)
          </h2>
          <p className="mt-2 text-cream/70">
            Strike your pose on the left. You'll get a Strip ID to share.
          </p>
          <Link
            to="/start"
            className="shutter-btn mt-6 inline-flex items-center px-6 py-3 font-bold"
          >
            Start shooting →
          </Link>
        </article>

        {/* Partner 2 */}
        <article
          className="relative overflow-hidden rounded-3xl border border-cream/10 bg-plum-soft p-8 animate-fade-up"
          style={{ animationDelay: "0.2s" }}
        >
          <div className="relative mb-6 h-40 rounded-2xl bg-plum">
            <svg viewBox="0 0 200 160" className="pose-guide is-coral">
              <circle cx="100" cy="55" r="26" />
              <path d="M100 81 C140 90 155 120 155 150" />
              <path d="M100 81 V150" />
            </svg>
            <div className="absolute inset-y-0 left-0 w-1/2 rounded-l-2xl bg-plum/70" />
          </div>
          <span className="text-xs font-bold uppercase tracking-widest text-frost">Step 2</span>
          <h2 className="mt-1 font-display text-2xl font-extrabold">
            Complete Right Half with Strip ID (Partner 2)
          </h2>
          <form onSubmit={goComplete} className="mt-4 flex gap-2">
            <input
              value={stripId}
              onChange={(e) => setStripId(e.target.value)}
              placeholder="Enter Strip ID"
              aria-label="Strip ID"
              className="min-w-0 flex-1 rounded-full border border-cream/20 bg-plum px-5 py-3 uppercase tracking-widest text-cream placeholder:normal-case placeholder:tracking-normal placeholder:text-cream/40 focus:border-frost focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-full bg-frost px-5 py-3 font-bold text-plum transition hover:brightness-110 active:scale-95"
            >
              Join
            </button>
          </form>
        </article>
      </section>

      {/* Coming soon */}
      <section className="mt-20">
        <div className="mb-6 flex items-end justify-between">
          <h2 className="font-display text-3xl font-extrabold">Crazy Winter Drops</h2>
          <span className="rounded-full border border-coral/50 px-3 py-1 text-xs font-bold uppercase tracking-widest text-coral">
            Coming Soon
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {drops.map((d, i) => (
            <div
              key={d.title}
              className="photo-strip is-new relative opacity-90"
              style={{ animationDelay: `${0.3 + i * 0.15}s` }}
            >
              <div className="flex h-32 items-center justify-center rounded-md bg-plum text-5xl grayscale-[40%]">
                {d.emoji}
              </div>
              <h3 className="mt-4 font-display text-lg font-extrabold">{d.title}</h3>
              <p className="mt-1 text-sm text-plum/70">{d.note}</p>
              <span className="absolute right-4 top-4 rounded-full bg-coral px-2 py-0.5 text-[10px] font-bold uppercase text-cream">
                🔒 Soon
              </span>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}