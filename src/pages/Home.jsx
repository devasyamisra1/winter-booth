import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ID_RE, normalizeId, sanitizeTyping } from "../utils/stripId.js";

const drops = [
  { emoji: "🧣", title: "Matching Scarf Frames", note: "Cozy knit borders for your strip" },
  { emoji: "✨", title: "Snow-Globe Filter", note: "Falling flakes over every shot" },
  { emoji: "💌", title: "Mystery Couple Prompts", note: "Surprise poses to try together" },
];

export default function Home() {
  const [stripId, setStripId] = useState("");
  const [err, setErr] = useState("");
  const navigate = useNavigate();

  const goComplete = (e) => {
    e.preventDefault();
    const id = normalizeId(stripId);
    if (!ID_RE.test(id)) return setErr("Strip IDs look like HALF-K7M2QX");
    navigate(`/complete?join=${encodeURIComponent(id)}`);
  };

  return (
    <main className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
      <section className="py-14 text-center animate-fade-up sm:py-20">
        <span className="inline-flex items-center gap-2 rounded-full border border-frost/30 bg-frost/10 px-3 py-1 text-xs font-bold text-frost">
          <span
            aria-hidden="true"
            className="inline-block h-3.5 w-3.5 rounded-[4px] border-2 border-frost"
            style={{ background: "linear-gradient(90deg, #6CE5E8 50%, transparent 50%)" }}
          />
          Two phones · two halves · one frame
        </span>
        <p className="mt-5 text-sm font-bold uppercase tracking-[0.25em] text-cream/60">Photo Booth for Two</p>
        <h1 className="mx-auto mt-3 max-w-3xl font-display text-5xl font-extrabold leading-[1.05] sm:text-6xl">
          Your half <span className="text-coral">now</span>. Their half <span className="text-frost">later</span>.
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-lg text-cream/70">
          Shoot your half anywhere, send a link, and let your person finish the frame.
        </p>
      </section>

      <section className="grid gap-6 md:grid-cols-2">
        <article
          className="relative flex flex-col overflow-hidden rounded-3xl border border-cream/10 bg-plum-soft p-7 animate-fade-up sm:p-8"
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
          <h2 className="mt-1 font-display text-2xl font-extrabold">Start Left Half (Partner 1)</h2>
          <p className="mt-2 text-cream/70">
            Strike your pose on the left. You’ll get a Strip ID and a message ready to send Partner 2.
          </p>
          <Link to="/start" className="shutter-btn mt-6 inline-flex min-h-11 items-center self-start px-6 py-3 font-bold">
            Start shooting →
          </Link>
        </article>

        <article
          className="relative flex flex-col overflow-hidden rounded-3xl border border-cream/10 bg-plum-soft p-7 animate-fade-up sm:p-8"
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
          <p className="mt-2 text-sm text-cream/60">Got a link from Partner 1? Just open it. Or type the ID:</p>
          <form onSubmit={goComplete} className="mt-3 flex gap-2">
            <input
              value={stripId}
              onChange={(e) => {
                setStripId(sanitizeTyping(e.target.value));
                setErr("");
              }}
              placeholder="HALF-K7M2QX"
              aria-label="Strip ID"
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              className="min-h-11 min-w-0 flex-1 rounded-full border border-cream/20 bg-plum px-5 py-3 uppercase tracking-widest text-cream placeholder:normal-case placeholder:tracking-normal placeholder:text-cream/40 focus:border-frost focus:outline-none"
            />
            <button
              type="submit"
              className="min-h-11 rounded-full bg-frost px-5 py-3 font-bold text-plum transition hover:brightness-110"
            >
              Join
            </button>
          </form>
          {err && <p className="mt-2 text-sm font-bold text-coral">{err}</p>}
        </article>
      </section>

      <section className="mt-20">
        <div className="mb-6 flex items-end justify-between gap-3">
          <h2 className="font-display text-3xl font-extrabold">Presets &amp; Drops</h2>
          <Link
            to="/drops"
            className="rounded-full border border-coral/60 px-3 py-1 text-xs font-bold uppercase tracking-widest text-coral transition hover:bg-coral hover:text-plum"
          >
            See what’s next →
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Link
            to="/start?theme=winter-sweater"
            className="photo-strip is-new relative block transition hover:-translate-y-0.5"
          >
            <div className="flex h-32 items-center justify-center rounded-md bg-plum text-5xl">❄️</div>
            <h3 className="mt-4 font-display text-lg font-extrabold">Winter Sweater preset</h3>
            <p className="mt-1 text-sm text-plum/70">Cranberry, snow and Nordic trim. Ready now.</p>
            <span className="absolute right-4 top-4 rounded-full bg-frost px-2 py-0.5 text-[10px] font-bold uppercase text-plum">
              Live
            </span>
          </Link>

          {drops.map((d, i) => (
            <div
              key={d.title}
              className="photo-strip is-new relative opacity-95"
              style={{ animationDelay: `${0.3 + i * 0.15}s` }}
            >
              <div className="flex h-32 items-center justify-center rounded-md bg-plum text-5xl grayscale-[40%]">
                {d.emoji}
              </div>
              <h3 className="mt-4 font-display text-lg font-extrabold">{d.title}</h3>
              <p className="mt-1 text-sm text-plum/70">{d.note}</p>
              <span className="absolute right-4 top-4 rounded-full bg-coral px-2 py-0.5 text-[10px] font-bold uppercase text-plum">
                🔒 Soon
              </span>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}