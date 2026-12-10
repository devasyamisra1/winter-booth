import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Pill, Label } from "../components/StripCustomizer.jsx";

const store = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* storage unavailable */
    }
  },
};

const FEATURES = [
  { id: "scarf", emoji: "🧣", title: "Matching Scarf Frames", note: "Knit borders that wrap both halves of your strip.", base: 41 },
  { id: "globe", emoji: "🔮", title: "Snow-Globe Filter", note: "Soft snowfall drifting over every shot.", base: 57 },
  { id: "prompts", emoji: "💌", title: "Mystery Couple Prompts", note: "A surprise pose for each frame.", base: 36 },
];

const SCARVES = [
  ["Cranberry", "#FF5D73", "#FBF6EE", "#234E3F"],
  ["Frost", "#6CE5E8", "#FBF6EE", "#8B1E3F"],
  ["Gold", "#E5C158", "#1B1B1E", "#FBF6EE"],
];

const PROMPTS = [
  "Share one earbud, ignore the camera",
  "Forehead touch, eyes closed",
  "Fake snowball fight",
  "Wrap one scarf around both of you",
  "Whisper a secret, the other reacts",
  "Hot cocoa cheers",
  "Back-to-back, look over your shoulder",
  "Strike the most dramatic movie-poster pose",
];

const flakes = Array.from({ length: 22 }, (_, i) => ({
  left: `${(i * 47) % 100}%`,
  size: 3 + (i % 4),
  dur: 3 + (i % 5),
  delay: -((i * 7) % 11) * 0.5,
}));

export default function Drops() {
  const [votes, setVotes] = useState(() => store.get("drops:votes", []));
  const [ideas, setIdeas] = useState(() => store.get("drops:ideas", []));
  const [idea, setIdea] = useState("");
  const [snow, setSnow] = useState(true);
  const [scarf, setScarf] = useState(0);
  const [prompt, setPrompt] = useState(null);

  useEffect(() => store.set("drops:votes", votes), [votes]);
  useEffect(() => store.set("drops:ideas", ideas), [ideas]);

  const toggleVote = (id) => setVotes((v) => (v.includes(id) ? v.filter((x) => x !== id) : [...v, id]));

  const reveal = () => {
    let next = Math.floor(Math.random() * PROMPTS.length);
    if (next === prompt) next = (next + 1) % PROMPTS.length;
    setPrompt(next);
  };

  const submitIdea = (e) => {
    e.preventDefault();
    const text = idea.trim();
    if (!text) return;
    setIdeas((list) => [{ id: Date.now(), text }, ...list].slice(0, 8));
    setIdea("");
  };

  const [, c1, c2, c3] = SCARVES[scarf];
  const scarfBg = `repeating-linear-gradient(90deg, ${c1} 0 14px, ${c2} 14px 22px, ${c3} 22px 36px, ${c2} 36px 44px)`;

  return (
    <main className="mx-auto min-h-dvh max-w-6xl px-4 pb-24 pt-10 sm:px-6">
      <section className="text-center animate-fade-up">
        <span className="rounded-full border border-coral/50 px-3 py-1 text-xs font-bold uppercase tracking-widest text-coral">
          Coming Soon
        </span>
        <h1 className="mx-auto mt-4 max-w-2xl font-display text-4xl font-extrabold leading-tight sm:text-5xl">
          Crazy Winter <span className="text-coral">Drops</span>
        </h1>
        <p className="mx-auto mt-3 max-w-lg text-cream/70">
          Three cozy upgrades are on the way. Try the previews, then vote for what ships first.
        </p>
      </section>

      <section className="mt-12 grid gap-6 md:grid-cols-3">
        {FEATURES.map((f, i) => {
          const voted = votes.includes(f.id);
          return (
            <article
              key={f.id}
              className="flex flex-col rounded-3xl border border-cream/10 bg-plum-soft p-5 animate-fade-up"
              style={{ animationDelay: `${0.1 + i * 0.12}s` }}
            >
              <div className="relative mb-4 h-44 overflow-hidden rounded-2xl bg-plum">
                {f.id === "scarf" && (
                  <div className="absolute inset-3 rounded-xl p-3" style={{ background: scarfBg }}>
                    <div className="grid h-full place-items-center rounded-md bg-plum text-xs font-bold uppercase tracking-widest text-cream/50">
                      P1 | P2
                    </div>
                  </div>
                )}
                {f.id === "globe" && (
                  <>
                    <div className="absolute inset-0 grid place-items-center text-6xl">☃️</div>
                    {snow &&
                      flakes.map((s, k) => (
                        <span
                          key={k}
                          className="snow-dot"
                          style={{
                            left: s.left,
                            width: s.size,
                            height: s.size,
                            animationDuration: `${s.dur}s`,
                            animationDelay: `${s.delay}s`,
                          }}
                        />
                      ))}
                  </>
                )}
                {f.id === "prompts" && (
                  <div className="absolute inset-0 grid place-items-center p-4 text-center">
                    {prompt === null ? (
                      <span className="text-5xl">💌</span>
                    ) : (
                      <p key={prompt} className="font-display text-lg font-extrabold animate-fade-up">
                        {PROMPTS[prompt]}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <h2 className="font-display text-xl font-extrabold">
                {f.emoji} {f.title}
              </h2>
              <p className="mt-1 text-sm text-cream/70">{f.note}</p>

              <div className="mt-4 flex flex-wrap gap-2">
                {f.id === "scarf" &&
                  SCARVES.map(([name], k) => (
                    <Pill key={name} active={scarf === k} onClick={() => setScarf(k)}>{name}</Pill>
                  ))}
                {f.id === "globe" && (
                  <Pill active={snow} onClick={() => setSnow((s) => !s)}>{snow ? "Snow on" : "Snow off"}</Pill>
                )}
                {f.id === "prompts" && <Pill active onClick={reveal}>Reveal a prompt</Pill>}
              </div>

              <button
                type="button"
                aria-pressed={voted}
                onClick={() => toggleVote(f.id)}
                className={`mt-auto min-h-11 rounded-full px-4 py-2 pt-2 text-sm font-bold transition active:scale-95 ${
                  voted ? "bg-coral text-cream" : "border border-cream/20 text-cream/80 hover:bg-cream/10"
                }`}
                style={{ marginTop: "1.25rem" }}
              >
                {voted ? "♥ You want this" : "♡ I want this"} · {f.base + (voted ? 1 : 0)}
              </button>
            </article>
          );
        })}
      </section>

      <section className="mt-12 rounded-3xl border border-cream/10 bg-plum-soft p-5 sm:p-6">
        <Label>Got a winter idea?</Label>
        <form onSubmit={submitIdea} className="flex flex-col gap-3 sm:flex-row">
          <input
            value={idea}
            onChange={(e) => setIdea(e.target.value)}
            maxLength={120}
            placeholder="Mistletoe sticker pack, hot-cocoa frame…"
            aria-label="Suggest a drop"
            className="min-h-11 flex-1 rounded-full border border-cream/20 bg-plum px-5 py-2 text-cream placeholder:text-cream/40 focus:border-frost focus:outline-none"
          />
          <Pill active type="submit">Send idea</Pill>
        </form>

        {ideas.length > 0 && (
          <ul className="mt-4 space-y-2">
            {ideas.map((i) => (
              <li
                key={i.id}
                className="flex items-center justify-between gap-3 rounded-xl bg-plum px-4 py-2 text-sm animate-fade-up"
              >
                <span>💡 {i.text}</span>
                <button
                  type="button"
                  aria-label="Remove idea"
                  onClick={() => setIdeas((list) => list.filter((x) => x.id !== i.id))}
                  className="grid min-h-11 min-w-11 place-items-center text-cream/50 hover:text-coral"
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4 text-xs text-cream/50">Votes and ideas are saved on this device for now.</p>
      </section>

      <div className="mt-10 text-center">
        <Link to="/start" className="shutter-btn inline-flex min-h-11 items-center px-8 py-3 font-bold">
          Make a strip now →
        </Link>
      </div>
    </main>
  );
}