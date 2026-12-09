import { useRef } from "react";

export const STICKER_SIZE = 0.3; // fraction of strip width at scale 1
export const STICKER_PALETTE = ["❄️", "☃️", "🎄", "❤️", "💌", "🧣", "🧤", "⭐", "🎁", "☕", "🦌", "✨"];

const clamp = (v, lo = 0.04, hi = 0.96) => Math.min(hi, Math.max(lo, v));

// Drag to move; drag the coral dot to scale; tap ✕ to delete.
export default function StickerLayer({ stickers, onChange, selectedId, onSelect }) {
  const layerRef = useRef(null);
  const drag = useRef(null);

  const update = (id, patch) =>
    onChange(stickers.map((s) => (s.id === id ? { ...s, ...patch } : s)));

  const point = (e) => {
    const r = layerRef.current.getBoundingClientRect();
    return { r, px: (e.clientX - r.left) / r.width, py: (e.clientY - r.top) / r.height };
  };

  const startMove = (e, s) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const { px, py } = point(e);
    drag.current = { type: "move", id: s.id, dx: s.x - px, dy: s.y - py };
    onSelect(s.id);
  };

  const startScale = (e, s) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { type: "scale", id: s.id };
  };

  const onMove = (e) => {
    const d = drag.current;
    if (!d) return;
    const { r, px, py } = point(e);
    if (d.type === "move") {
      update(d.id, { x: clamp(px + d.dx), y: clamp(py + d.dy) });
    } else {
      const s = stickers.find((i) => i.id === d.id);
      if (!s) return;
      const cx = r.left + s.x * r.width;
      const cy = r.top + s.y * r.height;
      const dist = Math.hypot(e.clientX - cx, e.clientY - cy);
      update(d.id, { scale: clamp(dist / (0.7 * STICKER_SIZE * r.width), 0.4, 4) });
    }
  };

  const end = () => {
    drag.current = null;
  };

  return (
    <div
      ref={layerRef}
      className="absolute inset-0 z-10 overflow-hidden"
      style={{ containerType: "inline-size", pointerEvents: "none" }}
    >
      {stickers.map((s) => {
        const sel = s.id === selectedId;
        return (
          <div
            key={s.id}
            onPointerDown={(e) => startMove(e, s)}
            onPointerMove={onMove}
            onPointerUp={end}
            onPointerCancel={end}
            className="absolute cursor-grab touch-none select-none leading-none"
            style={{
              left: `${s.x * 100}%`,
              top: `${s.y * 100}%`,
              transform: "translate(-50%, -50%)",
              fontSize: `${STICKER_SIZE * s.scale * 100}cqw`,
              pointerEvents: "auto",
              outline: sel ? "2px dashed #6CE5E8" : "none",
              outlineOffset: 2,
            }}
          >
            {s.emoji}
            {sel && (
              <>
                <span
                  onPointerDown={(e) => startScale(e, s)}
                  className="absolute -bottom-3 -right-3 h-6 w-6 cursor-nwse-resize rounded-full border-2 border-cream bg-coral"
                  style={{ fontSize: 12 }}
                />
                <button
                  type="button"
                  aria-label="Delete sticker"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onChange(stickers.filter((i) => i.id !== s.id));
                    onSelect(null);
                  }}
                  className="absolute -left-3 -top-3 grid h-6 w-6 place-items-center rounded-full bg-plum font-bold text-cream"
                  style={{ fontSize: 12, lineHeight: 1 }}
                >
                  ✕
                </button>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}