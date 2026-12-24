import { useEffect, useRef, useState } from "react";
import { type Block, lat, lon, N, nearest, value } from "./model";

const BOUNDS = { w: -124.6, e: -114, s: 32.3, n: 42.2 };
const SQUASH = 0.8; // cos(37 degrees), so the state keeps its shape
export const RATIO = ((BOUNDS.e - BOUNDS.w) * SQUASH) / (BOUNDS.n - BOUNDS.s);
export const RAMP = ["#e9c98f", "#e5a765", "#d97f45", "#bf5530", "#93301f", "#5e1716"];
const STEPS = [100000, 150000, 200000, 275000, 375000];
const colour = (v: number) => RAMP[STEPS.findIndex((s) => v < s) === -1 ? 5 : STEPS.findIndex((s) => v < s)];

const xy = (x: number, y: number, w: number, h: number) => [((x - BOUNDS.w) / (BOUNDS.e - BOUNDS.w)) * w, ((BOUNDS.n - y) / (BOUNDS.n - BOUNDS.s)) * h];

export function PriceMap({ at, onPick }: { at: Block; onPick: (lon: number, lat: number) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState(0);

  useEffect(() => {
    const el = canvas.current!;
    const watch = new ResizeObserver(() => setSize(el.clientWidth));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    const el = canvas.current;
    if (!el || !size) return;
    const dpr = Math.min(devicePixelRatio || 1, 2), w = size, h = size / RATIO;
    el.width = w * dpr; el.height = h * dpr;
    const g = el.getContext("2d")!;
    g.scale(dpr, dpr);
    const r = Math.max(1.1, w / 420);
    const order = Array.from({ length: N }, (_, i) => i).sort((a, b) => value(a) - value(b));
    for (const i of order) {
      const [x, y] = xy(lon(i), lat(i), w, h);
      g.fillStyle = colour(value(i));
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
  }, [size]);

  const [px, py] = xy(at.lon, at.lat, 100, 100);
  return (
    <div className="relative">
      <canvas ref={canvas} tabIndex={0} role="application" className="block w-full cursor-crosshair touch-manipulation"
        style={{ aspectRatio: RATIO }}
        aria-label="Map of California block groups coloured by median house value. Click to choose a place, or use the arrow keys to move."
        onClick={(e) => {
          const b = e.currentTarget.getBoundingClientRect();
          onPick(BOUNDS.w + ((e.clientX - b.left) / b.width) * (BOUNDS.e - BOUNDS.w), BOUNDS.n - ((e.clientY - b.top) / b.height) * (BOUNDS.n - BOUNDS.s));
        }}
        onKeyDown={(e) => {
          const step = { ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, 0.15], ArrowDown: [0, -0.15] }[e.key];
          if (!step) return;
          e.preventDefault();
          // In empty country the nearest place can be the same one, so look further out.
          for (let k = 1; k <= 80; k++) {
            const x = at.lon + step[0] * k, y = at.lat + step[1] * k, i = nearest(x, y);
            if ((lon(i) - at.lon) * step[0] + (lat(i) - at.lat) * step[1] > 0) return onPick(x, y);
          }
        }} />
      <svg aria-hidden viewBox="0 0 28 28" className="pointer-events-none absolute size-7 -translate-x-1/2 -translate-y-1/2" style={{ left: `${px}%`, top: `${py}%`, transition: "left 250ms cubic-bezier(0.22,1,0.36,1), top 250ms cubic-bezier(0.22,1,0.36,1)" }}>
        <circle cx="14" cy="14" r="9" fill="none" stroke="#fff" strokeWidth="6" /><circle cx="14" cy="14" r="9" fill="none" stroke="#14242c" strokeWidth="3" />
      </svg>
    </div>
  );
}
