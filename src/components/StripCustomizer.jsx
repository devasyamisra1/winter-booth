import { THEME_LIST, PATTERNS, SEAMS, getTheme } from "../data/stripThemes.js";

export const Pill = ({ active, ...props }) => (
  <button
    type="button"
    {...props}
    className={`rounded-full px-4 py-1.5 text-sm font-medium transition disabled:opacity-40 ${
      active ? "bg-coral text-cream" : "bg-cream/10 text-cream/80 hover:bg-cream/20"
    }`}
  />
);

export const Label = ({ children }) => (
  <h3 className="mb-2 text-xs font-bold uppercase tracking-widest text-frost">{children}</h3>
);

const input =
  "w-full rounded-xl border border-cream/20 bg-plum px-4 py-2 text-cream placeholder:text-cream/40 focus:border-frost focus:outline-none";

export default function StripCustomizer({ design, onChange, lockFrames = false }) {
  const set = (patch) => onChange({ ...design, ...patch });

  const pickTheme = (id) => {
    const old = getTheme(design.themeId);
    const t = getTheme(id);
    onChange({
      ...design,
      themeId: id,
      borderColor: t.border,
      pattern: t.defaults.pattern,
      seam: t.defaults.seam,
      bgMode: t.defaults.bgMode,
      rounded: t.defaults.rounded,
      caption: design.caption === old.caption ? t.caption : design.caption,
    });
  };

  return (
    <section className="mt-10 rounded-3xl border border-cream/10 bg-plum-soft p-6">
      <h2 className="mb-5 font-display text-2xl font-extrabold">Strip designer</h2>

      <Label>Theme</Label>
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {THEME_LIST.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => pickTheme(t.id)}
            className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition ${
              design.themeId === t.id ? "border-coral bg-coral/10" : "border-cream/10 hover:border-cream/30"
            }`}
          >
            <span className="flex shrink-0 -space-x-2">
              {[t.bg, t.border, t.accent2].map((col, i) => (
                <span key={i} className="h-6 w-6 rounded-full border-2 border-plum-soft" style={{ background: col }} />
              ))}
            </span>
            <span className="text-sm font-bold">{t.name}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div>
          <Label>Frames {lockFrames && "(locked to Partner 1)"}</Label>
          <div className="flex gap-2">
            {[2, 3, 4].map((n) => (
              <Pill key={n} active={design.frames === n} disabled={lockFrames} onClick={() => set({ frames: n })}>
                {n}
              </Pill>
            ))}
          </div>
        </div>

        <div>
          <Label>Border color</Label>
          <div className="flex items-center gap-3">
            <input
              type="color"
              value={design.borderColor}
              onChange={(e) => set({ borderColor: e.target.value })}
              aria-label="Border color"
              className="h-10 w-14 cursor-pointer rounded-lg border border-cream/20 bg-transparent"
            />
            <span className="text-sm uppercase tracking-widest text-cream/60">{design.borderColor}</span>
            <Pill onClick={() => set({ borderColor: getTheme(design.themeId).border })}>Reset</Pill>
          </div>
        </div>

        <div className="md:col-span-2">
          <Label>Pattern overlay</Label>
          <div className="flex flex-wrap gap-2">
            {PATTERNS.map(([key, label]) => (
              <Pill key={key} active={design.pattern === key} onClick={() => set({ pattern: key })}>
                {label}
              </Pill>
            ))}
          </div>
        </div>

        <div>
          <Label>Center seam</Label>
          <div className="flex flex-wrap gap-2">
            {SEAMS.map(([key, label]) => (
              <Pill key={key} active={design.seam === key} onClick={() => set({ seam: key })}>
                {label}
              </Pill>
            ))}
          </div>
        </div>

        <div>
          <Label>Background</Label>
          <div className="flex flex-wrap gap-2">
            <Pill active={design.bgMode === "original"} onClick={() => set({ bgMode: "original" })}>
              Original
            </Pill>
            <Pill active={design.bgMode === "unified"} onClick={() => set({ bgMode: "unified" })}>
              Unified tint
            </Pill>
          </div>
        </div>

        <div className="md:col-span-2">
          <Label>Footer caption</Label>
          <input
            className={input}
            value={design.caption}
            maxLength={40}
            onChange={(e) => set({ caption: e.target.value })}
            placeholder="Two halves, one winter"
          />
        </div>

        <div className="md:col-span-2">
          <Label>Cities</Label>
          <div className="flex items-center gap-3">
            <input
              className={input}
              value={design.city1}
              maxLength={18}
              onChange={(e) => set({ city1: e.target.value })}
              placeholder="City 1"
            />
            <span className="text-xl text-frost">↔</span>
            <input
              className={input}
              value={design.city2}
              maxLength={18}
              onChange={(e) => set({ city2: e.target.value })}
              placeholder="City 2"
            />
          </div>
        </div>

        <div>
          <Label>Date stamp</Label>
          <Pill active={design.showDate} onClick={() => set({ showDate: !design.showDate })}>
            {design.showDate ? "Date on" : "Date off"}
          </Pill>
        </div>

        <div>
          <Label>Photo corners</Label>
          <div className="flex gap-2">
            <Pill active={!design.rounded} onClick={() => set({ rounded: false })}>Sharp</Pill>
            <Pill active={design.rounded} onClick={() => set({ rounded: true })}>Rounded</Pill>
          </div>
        </div>
      </div>
    </section>
  );
}