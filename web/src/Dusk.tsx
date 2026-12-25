import { animate, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { lat, lon, N, value } from "./model";
import { all, cities, facts } from "./model-extra";
import { near, REPO } from "./ui/kit";
import { Swap } from "./ui/swap";

type Cam = { x: number; z: number; far: number; high: number; lit: number };
// Seen from above the Pacific, facing north-east, so the coast runs across the picture.
const across = (x: number, y: number) => (x + 119.6) * 0.8 * 0.527 - (y - 37) * 0.85;
const inland = (x: number, y: number) => (x + 119.6) * 0.8 * 0.85 + (y - 37) * 0.527;
export const LIGHTS = ["#8a4a2a", "#b5632f", "#d98236", "#eea653", "#f6c987", "#fff0d2"];
const STEPS = [100000, 150000, 200000, 275000, 375000];
export const shade = (v: number) => { const s = STEPS.findIndex((e) => v < e); return s < 0 ? 5 : s; };
const groups = LIGHTS.map((_, g) => all.filter((i) => shade(value(i)) === g));
const X = new Float32Array(N), Z = new Float32Array(N), H = new Float32Array(N);
for (const i of all) { X[i] = across(lon(i), lat(i)); Z[i] = inland(lon(i), lat(i)); H[i] = 0.05 + (value(i) / 500000) ** 1.4 * 0.42; }

const stops = [{ name: "All of California", value: facts.median, note: "the middle of all 20,640 areas" }, ...cities.map((c) => ({ ...c, note: "the middle area within 10 miles" }))];

export function Dusk() {
  const canvas = useRef<HTMLCanvasElement>(null), cam = useRef<Cam | null>(null), size = useRef([0, 0]), still = useReducedMotion();
  const [stop, setStop] = useState(0), at = useRef(0);

  const draw = () => {
    const el = canvas.current, c = cam.current, [w, h] = size.current;
    if (!el || !c || !w) return;
    const g = el.getContext("2d")!, dpr = el.width / w;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const f = w < 700 ? w * 0.95 : w * 0.62, sky = h * (w < 700 ? 0.5 : 0.52);
    groups.forEach((group, s) => {
      const on = Math.min(1, Math.max(0, c.lit * 8 - s)); // cheaper areas light up first
      if (!on) return;
      const stems = new Path2D(), dots = new Path2D();
      for (const i of group) {
        const d = Z[i] - c.z + c.far;
        if (d < 0.35) continue;
        const k = f / d, x = w / 2 + (X[i] - c.x) * k;
        if (x < -20 || x > w + 20) continue;
        const foot = sky + c.high * k, top = foot - H[i] * k * on, r = Math.min(3.4, Math.max(0.8, k * 0.0052));
        stems.moveTo(x, foot); stems.lineTo(x, top);
        dots.rect(x - r, top - r, r * 2, r * 2);
      }
      g.strokeStyle = g.fillStyle = LIGHTS[s];
      g.globalAlpha = on * 0.13; g.stroke(stems);
      g.globalAlpha = on * (0.55 + s * 0.09); g.fill(dots);
    });
    g.globalAlpha = Math.min(1, Math.max(0, c.lit * 4 - 3));
    g.font = `500 ${w < 700 ? 14 : 16}px "Hanken Grotesk", sans-serif`; g.textAlign = "center"; g.fillStyle = "#fff";
    for (const p of cities) {
      if (at.current ? stops[at.current].name !== p.name : w < 700 ? !["San Francisco", "Los Angeles"].includes(p.name) : ["San Jose", "Sacramento"].includes(p.name)) continue;
      const d = inland(p.x, p.y) - c.z + c.far, k = f / d, x = w / 2 + (across(p.x, p.y) - c.x) * k, foot = sky + c.high * k + 14, end = foot + 26;
      g.fillRect(x - 0.5, foot, 1, end - foot); g.fillText(p.name, Math.min(w - 54, Math.max(54, x)), end + 19);
    }
  };

  const view = (n: number): Omit<Cam, "lit"> => {
    const phone = size.current[0] < 700, p = stops[n] as (typeof cities)[number];
    if (n === 0) return phone ? { x: 0.6, z: 0, far: 7.8, high: 3.1 } : { x: -0.1, z: 0, far: 7.1, high: 1.35 };
    return { x: across(p.x, p.y), z: inland(p.x, p.y), far: 2.1, high: phone ? 0.85 : 0.62 };
  };

  useEffect(() => {
    const el = canvas.current!;
    const fit = new ResizeObserver(() => {
      const w = el.clientWidth, h = el.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
      size.current = [w, h]; el.width = w * dpr; el.height = h * dpr;
      cam.current = { ...view(at.current), lit: cam.current?.lit ?? (still ? 1 : 0) };
      draw();
    });
    fit.observe(el);
    document.fonts.ready.then(draw);
    const run = still ? null : animate(0, 1, { duration: 3.6, delay: 0.3, ease: "easeInOut", onUpdate: (v) => { if (cam.current) { cam.current.lit = v; draw(); } } });
    return () => { fit.disconnect(); run?.stop(); };
  }, [still]);

  const flight = useRef<{ stop: () => void } | null>(null);
  const fly = (n: number) => {
    const next = (n + stops.length) % stops.length;
    setStop(next); at.current = next; flight.current?.stop();
    const from = { ...cam.current! }, to = view(next), lift = next && from.far < 4 ? 1.6 : 0; // rise a little between two cities
    const put = (t: number) => {
      const mix = (a: number, b: number) => a + (b - a) * t, up = Math.sin(t * Math.PI) * lift;
      cam.current = { x: mix(from.x, to.x), z: mix(from.z, to.z), far: mix(from.far, to.far) + up, high: mix(from.high, to.high) + up * 0.4, lit: Math.max(cam.current!.lit, still ? 1 : 0) };
      draw();
    };
    if (still) put(1); else flight.current = animate(0, 1, { duration: 1.6, ease: [0.65, 0, 0.2, 1], onUpdate: put });
  };
  const now = stops[stop];

  return (
    <section id="top" className="dusk night">
      <div className="dusk-late" aria-hidden />
      <canvas ref={canvas} role="img" aria-label="California seen from above the Pacific at dusk. Each of 20,640 census areas is a light, taller and paler where homes were worth more. The tallest clusters are around San Francisco Bay and along the coast from Los Angeles to San Diego." />
      <div className="dusk-bar"><span>House price model</span><a href={REPO}>Code</a></div>
      <div className="dusk-text">
        <h1 tabIndex={-1}>California homes, 1990</h1>
        <p>Every light is a neighborhood from that year&rsquo;s census. The taller and paler it is, the more its homes were worth. I trained a model to estimate the price anywhere on this map.</p>
      </div>
      <div className="dusk-pick">
        <button type="button" aria-label="Previous place" onClick={() => fly(stop - 1)}><svg viewBox="0 0 20 20" aria-hidden><path d="M12 5l-5 5 5 5" /></svg></button>
        <p aria-live="polite"><strong><Swap>{`${now.name}: ${near(now.value)}`}</Swap></strong><span><Swap>{now.note}</Swap></span></p>
        <button type="button" aria-label="Next place" onClick={() => fly(stop + 1)}><svg viewBox="0 0 20 20" aria-hidden><path d="M8 5l5 5-5 5" /></svg></button>
      </div>
    </section>
  );
}
