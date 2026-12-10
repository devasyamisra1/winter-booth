const modules = import.meta.glob("../assets/pose-refs/*.{png,jpg,jpeg,webp}", { eager: true });

const refs = Object.entries(modules)
  .map(([path, mod]) => {
    const file = path.split("/").pop().replace(/\.[^.]+$/, "");
    return { src: mod.default ?? mod, alt: file.replace(/[-_]+/g, " ") };
  })
  .sort((a, b) => a.alt.localeCompare(b.alt));

const SAMPLES = ["🐵", "🙈", "🐻", "🦊", "🐼", "🐰"];

export default function PoseRefs() {
  if (refs.length === 0) {
    return (
      <div>
        <p className="mb-3 rounded-2xl border border-dashed border-cream/20 p-4 text-sm text-cream/70">
          No reference images yet. Drop pose images into <code className="text-frost">src/assets/pose-refs/</code>{" "}
          (png, jpg, jpeg or webp) and they appear here.
        </p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {SAMPLES.map((e) => (
            <div key={e} className="grid aspect-square place-items-center rounded-2xl bg-plum text-5xl">
              {e}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {refs.map((r) => (
        <img
          key={r.src}
          src={r.src}
          alt={r.alt}
          loading="lazy"
          className="aspect-square w-full rounded-2xl bg-plum object-cover"
        />
      ))}
    </div>
  );
}