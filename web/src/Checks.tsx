import { token } from "./ui/token";
import { useEffect, useMemo, useRef, useState } from "react";
import { SegmentedControl } from "@/components/affectui/segmented-control";
import { WaffleChart } from "@/components/arc/waffle-chart/waffle-chart";
import { EvilLineChart } from "@/components/evilcharts/charts/recharts-line-chart";
import { lat, lon } from "./model";
import { all, facts, missByPrice, sameGuess, test } from "./model-extra";
import { BOUNDS, RATIO, xy } from "./PriceMap";
import { Bars, flat, Head, int, Key, near, pct, Read, Section, thou, tip, usd } from "./ui/kit";

const BLUE = "#3f62c4", ORANGE = "#d2691e", GRAY = "#aeb7c9";

/** Canvas sized to its box and redrawn when anything it depends on changes. */
function usePaint(paint: (g: CanvasRenderingContext2D, w: number, h: number) => void, deps: unknown[]) {
  const ref = useRef<HTMLCanvasElement>(null), last = useRef(paint);
  last.current = paint;
  const run = () => {
    const el = ref.current, w = el?.clientWidth, h = el?.clientHeight;
    if (!el || !w || !h) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    el.width = w * dpr; el.height = h * dpr;
    const g = el.getContext("2d")!;
    g.scale(dpr, dpr); last.current(g, w, h);
  };
  useEffect(() => { const o = new ResizeObserver(run); o.observe(ref.current!); return () => o.disconnect(); }, []);
  useEffect(run, deps);
  return ref;
}

const TOP = 550000, LIMITS = [10, 25, 50, 100] as const, PAD = { l: 58, r: 10, t: 10, b: 34 };
export function Accuracy() {
  const [limit, setLimit] = useState(50), [over, setOver] = useState<(typeof test)[number] | null>(null);
  const share = facts.within[String(limit) as "10"];
  const pos = (r: { real: number; guess: number }, w: number, h: number) => [PAD.l + (r.real / TOP) * (w - PAD.l - PAD.r), h - PAD.b - (Math.min(TOP, r.guess) / TOP) * (h - PAD.t - PAD.b)];
  const canvas = usePaint((g, w, h) => {
    g.font = '500 15px "Hanken Grotesk", sans-serif'; g.fillStyle = token("--soft"); g.strokeStyle = token("--line");
    for (const v of [0, 100000, 200000, 300000, 400000, 500000]) {
      const [x, y] = pos({ real: v, guess: v }, w, h);
      g.textAlign = "right"; g.fillText(thou(v), PAD.l - 9, y + 5);
      g.beginPath(); g.moveTo(PAD.l, y); g.lineTo(w - PAD.r, y); g.stroke();
      if (w > 480 || v % 200000 === 0) { g.textAlign = "center"; g.fillText(thou(v), x, h - 10); }
    }
    for (const inside of [false, true]) {
      g.fillStyle = inside ? BLUE : ORANGE; g.globalAlpha = 0.42; g.beginPath();
      for (const r of test) if (Math.abs(r.real - r.guess) <= limit * 1000 === inside) { const [x, y] = pos(r, w, h); g.moveTo(x + 2, y); g.arc(x, y, 2, 0, 7); }
      g.fill();
    }
    g.globalAlpha = 1; g.strokeStyle = token("--ink"); g.lineWidth = 1.5; g.beginPath();
    g.moveTo(...(pos({ real: 0, guess: 0 }, w, h) as [number, number])); g.lineTo(...(pos({ real: TOP, guess: TOP }, w, h) as [number, number])); g.stroke();
    if (over) { const [x, y] = pos(over, w, h); g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, 7, 0, 7); g.stroke(); }
  }, [limit, over]);
  const find = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const b = e.currentTarget.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    let best = null, d = 400;
    for (const r of test) { const [a, c] = pos(r, b.width, b.height), q = (a - x) ** 2 + (c - y) ** 2; if (q < d) { d = q; best = r; } }
    setOver(best);
  };
  const models = [
    { name: "Same guess for everywhere", value: sameGuess, color: GRAY },
    ...[...facts.bench].sort((a, b) => b.mae - a.mae).map((b) => ({ name: b.model.replace(", 100 trees", ""), value: b.mae })),
    { name: "This page", value: facts.page.mae, color: ORANGE },
  ].sort((a, b) => b.value - a.value);
  return (
    <Section id="accuracy" title={`Half of the guesses land within ${near(facts.medianMiss)}`} lead={`I kept ${int(facts.testRows)} neighborhoods away from the model while it was learning, then asked it to price them. Each dot is one of those.`}>
      <div className="grid gap-x-16 gap-y-14 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <SegmentedControl variant="tray" aria-label="How close counts" options={LIMITS.map((v) => ({ value: String(v), label: `$${v}K` }))} value={String(limit)} onChange={(v) => setLimit(Number(v))} />
            <p className="num m-0" aria-live="polite"><b className="text-[1.5rem]">{pct(share)}</b> were within {usd(limit * 1000)}</p>
          </div>
          <canvas ref={canvas} role="img" aria-label={`Census value against the model's estimate for ${int(facts.testRows)} neighborhoods. ${pct(share)} are within ${usd(limit * 1000)}.`} className="mt-5 block aspect-[1/1] w-full sm:aspect-[5/4]" onPointerMove={find} onPointerDown={find} onPointerLeave={() => setOver(null)} />
          <p className="num mt-2 mb-0 min-h-[3.2em] text-(--soft)">{over ? `This one was worth ${over.real >= 500000 ? "$500,000 or more" : usd(over.real)} and the model said ${near(over.guess)}.` : "Left to right is the census value, bottom to top is the estimate. A perfect guess would sit on the line."}</p>
          <Key items={[[`Within ${usd(limit * 1000)}`, BLUE], ["Further off", ORANGE]]} />
        </div>
        <div className="grid content-start gap-14">
          <div><Head title="Average miss, by method" note="Lower is better. The gray bar is what you get by guessing the state's middle value every time." /><Bars rows={models} color={BLUE} format={usd} />
            <Read>I tried three methods with every column in the census file. The page runs a lighter version that uses only the six details you can change, and it loses about {usd(Math.round((facts.page.mae - Math.min(...facts.bench.map((b) => b.mae))) / 100) * 100)} of accuracy.</Read></div>
        </div>
      </div>
      <div className="mt-20 grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
        <div><Head title="Expensive places are harder" note="Average miss, grouped by what the census recorded." />
          <Read>Neighborhoods over $400,000 were guessed too low {pct(1 - missByPrice[5].over)} of the time. There are fewer of them to learn from, and the census stopped counting at $500,000.</Read></div>
        <Bars rows={missByPrice.map((m) => ({ name: m.name, value: m.miss, note: `(${int(m.n)} areas)` }))} color={BLUE} format={usd} />
      </div>
    </Section>
  );
}

const SQUARES = facts.hidden.map((h) => ({ ...h, name: h.square_degrees === null ? "Scattered" : `${Math.round((h.square_degrees * 69) / 1)} miles` }));
export function Somewhere() {
  const [pick, setPick] = useState(3), sq = SQUARES[pick], size = sq.square_degrees;
  // One example round out of five, so a fifth of the squares are hidden.
  const hidden = useMemo(() => all.map((i) => {
    const a = size ? Math.floor(lon(i) / size) : i, b = size ? Math.floor(lat(i) / size) : 7;
    let h = Math.imul(a ^ 0x5bd1, 374761393) + Math.imul(b ^ 0x1f3, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) % 5 === 0;
  }), [size]);
  const canvas = usePaint((g, w, h) => {
    if (size) {
      g.strokeStyle = token("--line"); g.beginPath();
      for (let x = Math.ceil(BOUNDS.w / size) * size; x < BOUNDS.e; x += size) { const [p] = xy(x, 40, w, h); g.moveTo(p, 0); g.lineTo(p, h); }
      for (let y = Math.ceil(BOUNDS.s / size) * size; y < BOUNDS.n; y += size) { const [, p] = xy(-120, y, w, h); g.moveTo(0, p); g.lineTo(w, p); }
      g.stroke();
    }
    for (const off of [false, true]) { g.fillStyle = off ? ORANGE : BLUE; g.globalAlpha = 0.55; g.beginPath(); for (const i of all) if (hidden[i] === off) { const [x, y] = xy(lon(i), lat(i), w, h); g.rect(x - 1, y - 1, 2, 2); } g.fill(); }
  }, [hidden]);
  const rows = SQUARES.map((s) => ({ name: s.name, with: s.average_miss, without: s.average_miss_without_location }));
  return (
    <Section id="new" title="It does worse in a place it has never seen" lead="In a random test, a hidden neighborhood usually has neighbors the model already knows, so it can lean on the house next door. I hid whole squares of the map to see what happens without that help.">
      <div className="grid gap-x-16 gap-y-14 lg:grid-cols-2">
        <div>
          <SegmentedControl variant="tray" aria-label="Height of the hidden squares" options={SQUARES.map((s, i) => ({ value: String(i), label: s.name.replace(" miles", " mi") }))} value={String(pick)} onChange={(v) => setPick(Number(v))} />
          <canvas ref={canvas} role="img" aria-label={`Map of California with one fifth of the ${size ? "squares" : "areas"} hidden`} className="mt-5 block w-full max-w-[30rem]" style={{ aspectRatio: RATIO }} />
          <div className="mt-4"><Key items={[["Shown to the model", BLUE], ["Hidden, then priced", ORANGE]]} /></div>
        </div>
        <div>
          <p className="num m-0" aria-live="polite"><span className="big block">{usd(sq.average_miss)}</span><span className="mt-2 block text-(--soft)">average miss {size ? `when squares about ${sq.name} tall are hidden` : "when scattered neighborhoods are hidden"}</span></p>
          <EvilLineChart data={rows} config={{ with: { label: "Knows the location", colors: flat(BLUE) }, without: { label: "Location left out", colors: flat(ORANGE) } }} className="mt-8 h-72 w-full" animationType="none" chartProps={{ margin: { left: 0, right: 34, top: 8 } }}>
            <EvilLineChart.Grid strokeDasharray="0" /><EvilLineChart.XAxis dataKey="name" interval={0} tickFormatter={(v) => v.replace(" miles", " mi")} fontSize={15} /><EvilLineChart.YAxis width={58} domain={[0, 60000]} ticks={[0, 20000, 40000, 60000]} tickFormatter={thou} fontSize={15} />
            {tip((r) => (r.name === "Scattered" ? "Scattered neighborhoods" : `Squares ${r.name} tall`), usd, { with: "Knows the location", without: "Location left out" })}
            <EvilLineChart.Line dataKey="without" strokeWidth={2.5}><EvilLineChart.Dot /></EvilLineChart.Line><EvilLineChart.Line dataKey="with" strokeWidth={2.5}><EvilLineChart.Dot /></EvilLineChart.Line>
          </EvilLineChart>
          <div className="mt-3"><Key items={[["Knows the location", BLUE], ["Location left out", ORANGE]]} /></div>
          <Read>The two lines meet once the squares are about 70 miles tall. Past that size, knowing where a place is no longer helps, because the model has seen nothing near it. Each figure averages five rounds. The map shows an example round.</Read>
        </div>
      </div>
    </Section>
  );
}

const cells = (share: number, color: string) => [{ key: "in", label: "True value inside the range", value: Math.round(share * 1000) / 10, color }, { key: "out", label: "Outside", value: Math.round((1 - share) * 1000) / 10, color: ORANGE }];
export function Range() {
  const r = facts.range;
  return (
    <Section title="A 90% range should be right 90% of the time" lead="Next to each estimate the page gives a likely range. The first version was too sure of itself, so I measured by how much and widened it.">
      <div className="grid gap-x-16 gap-y-14 sm:grid-cols-2">
        {([["Before", r.before, "var(--line-strong)", r.average_width_before], ["After", r.after, BLUE, r.average_width_after]] as const).map(([name, share, color, width]) => (
          <div key={name}><Head title={`${name}: ${pct(share, 1)} held the true value`} note={`Ranges were ${usd(width)} wide on average.`} />
            <WaffleChart label={`${name}: test neighborhoods whose value fell inside the range`} data={cells(share, color)} decimals={1} rows={10} columns={10} formatValue={(v) => `${v}%`} /></div>
        ))}
      </div>
      <Read>Each square is one in every hundred test neighborhoods. To find the gap, I set aside a quarter of the training neighborhoods and checked how often the range missed them. Adding {usd(r.widened_by)} to both ends closed it.</Read>
    </Section>
  );
}
