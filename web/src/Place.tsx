import { useDeferredValue, useMemo, useState } from "react";
import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, XAxis, YAxis } from "recharts";
import { SegmentedControl } from "@/components/affectui/segmented-control";
import { ChartContainer } from "@/components/evilcharts/ui/recharts-chart";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { LIGHTS } from "./Dusk";
import { type Block, block, estimate, nearest } from "./model";
import { cities, facts, inputs, reasons } from "./model-extra";
import { PriceMap } from "./PriceMap";
import { flat, Head, int, near, Read, Slider, thou, tip, usd } from "./ui/kit";

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const tidy = (b: Block): Block => ({ ...b, income: clamp(b.income, 0.5, 15), rooms: clamp(b.rooms, 1, 12), people: clamp(b.people, 1, 8) });
const income = (v: number) => usd(Math.round(v * 100) * 100);
const DIALS = {
  income: { label: "Median household income", short: "Income", min: 0.5, max: 15, step: 0.1, format: income },
  age: { label: "Age of the housing", short: "Age", min: 1, max: 52, step: 1, format: (v: number) => (v >= 52 ? "52+ years" : `${Math.round(v)} years`) },
  rooms: { label: "Rooms per household", short: "Rooms", min: 1, max: 12, step: 0.1, format: (v: number) => v.toFixed(1) },
  people: { label: "People per household", short: "People", min: 1, max: 8, step: 0.1, format: (v: number) => v.toFixed(1) },
} as const;
type Dial = keyof typeof DIALS;
const dials = Object.keys(DIALS) as Dial[];
const at = (v: number) => `${clamp(v / 550000, 0, 1) * 100}%`;

export function Place() {
  const [place, setPlace] = useState("San Francisco");
  const [actual, setActual] = useState(() => tidy(block(nearest(cities[1].x, cities[1].y))));
  const [home, setHome] = useState(actual), [dial, setDial] = useState<Dial>("income");
  const slow = useDeferredValue(home);
  const guess = useMemo(() => estimate(inputs(home)), [home]);
  const why = useMemo(() => reasons(inputs(slow)), [slow]);
  const edited = dials.some((d) => home[d] !== actual[d]), d = DIALS[dial];
  const curve = useMemo(() => Array.from({ length: 61 }, (_, i) => {
    const x = d.min + ((d.max - d.min) * i) / 60, e = estimate(inputs({ ...slow, [dial]: x }));
    return { x, mid: e.mid, band: [e.lo, e.hi] };
  }), [slow, dial, d]);
  const pick = (x: number, y: number, name = "") => { const b = tidy(block(nearest(x, y))); setPlace(name); setActual(b); setHome(b); };
  const most = Math.max(...why.map((r) => Math.abs(r.by)), 1), top = [...why].sort((a, b) => Math.abs(b.by) - Math.abs(a.by))[0];

  return (
    <section id="place" className="night pt-24 pb-24 sm:pt-32">
      <div className="wrap">
        <h2 tabIndex={-1} className="m-0 max-w-[22ch] outline-none">Pick a place and the model prices it</h2>
        <p className="mt-5 mb-0 max-w-[60ch] text-[1.125rem] text-(--soft)">Click the map. The model studied {int(facts.trainRows)} neighborhoods to learn what homes were worth where, then works out a typical value here from six details.</p>
        <div className="mt-12 grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div>
            <PriceMap at={actual} onPick={pick} />
            <div className="num mt-4 flex items-center gap-3 text-(--soft)"><span>Under $100K</span><span className="flex h-2.5 flex-1 overflow-hidden rounded-full">{LIGHTS.map((c) => <span key={c} className="flex-1" style={{ background: c }} />)}</span><span>Over $375K</span></div>
          </div>
          <div>
            <div className="chips">{cities.map((c) => <button key={c.name} type="button" aria-pressed={place === c.name} onClick={() => pick(c.x, c.y, c.name)}>{c.name}</button>)}</div>
            <div aria-live="polite" className="mt-8">
              <div className="big text-(--accent)"><AnimatedNumber value={guess.mid} format={near} duration={0.5} startOnView={false} /></div>
              <div className="range" aria-hidden>
                <i style={{ left: at(guess.lo), width: `calc(${at(guess.hi)} - ${at(guess.lo)})` }} /><b style={{ left: at(guess.mid) }} />{!edited && <u style={{ left: at(actual.value) }} />}
                <span style={{ left: 0 }}>$0</span><span style={{ left: at(250000) }}>$250K</span><span style={{ left: at(500000) }}>$500K</span>
              </div>
              <p className="num mt-9 mb-0 text-(--soft)">Likely between <b className="text-(--ink)">{near(guess.lo)}</b> and <b className="text-(--ink)">{near(guess.hi)}</b>. {edited ? "You changed the neighborhood, so there is no census figure to compare." : <>The census recorded <b className="text-(--ink)">{actual.value >= 500000 ? "$500,000 or more" : usd(actual.value)}</b>, shown by the white line.</>}</p>
            </div>
            <div className="mt-9 grid gap-x-10 gap-y-5 sm:grid-cols-2">
              {dials.map((n) => <Slider key={n} {...DIALS[n]} value={home[n]} onChange={(v) => { setDial(n); setHome((h) => ({ ...h, [n]: v })); }} />)}
            </div>
            <button type="button" className="btn mt-6" disabled={!edited} onClick={() => setHome(actual)}>Restore census values</button>
          </div>
        </div>

        <div className="mt-20 grid gap-x-16 gap-y-16 lg:grid-cols-2">
          <div>
            <Head title="What moves this estimate" note="Each bar swaps one detail for the same detail from 100 other neighborhoods, and shows how much the estimate owes to the real one." />
            <ul className="why num">
              {why.map((r) => (
                <li key={r.name}><span>{r.name}</span><span className="why-bar"><i style={{ width: `${(Math.abs(r.by) / most) * 50}%`, [r.by < 0 ? "right" : "left"]: "50%", background: r.by < 0 ? "var(--low)" : "var(--high)", borderRadius: r.by < 0 ? "4px 0 0 4px" : "0 4px 4px 0" }} /></span><span>{r.by < 0 ? "−" : "+"}{thou(Math.abs(r.by))}</span></li>
              ))}
            </ul>
            <Read><b>{top.name}</b> matters most here. It {top.by < 0 ? "lowers" : "raises"} the estimate by about {near(Math.abs(top.by))}.</Read>
          </div>
          <div>
            <Head title={`If only ${d.label.replace("Median h", "h").toLowerCase()} changed`} note="The line is the estimate and the shaded band is the likely range." />
            <SegmentedControl variant="tray" aria-label="Detail to change" options={dials.map((n) => ({ value: n, label: DIALS[n].short }))} value={dial} onChange={(v) => setDial(v as Dial)} />
            <ChartContainer config={{ mid: { label: "Estimate", colors: flat("var(--lamp)") }, band: { label: "Likely range", colors: flat("var(--lamp)") } }} className="mt-5 h-72 w-full">
              <ComposedChart data={curve} margin={{ left: 0, right: 14, top: 8 }}>
                <CartesianGrid vertical={false} stroke="var(--line)" />
                <XAxis dataKey="x" type="number" domain={[d.min, d.max]} tickFormatter={(v) => (dial === "income" ? thou(v * 10000) : String(Math.round(v)))} fontSize={15} tickLine={false} axisLine={false} tickMargin={8} />
                <YAxis width={62} domain={[0, 600000]} ticks={[0, 200000, 400000, 600000]} tickFormatter={thou} fontSize={15} tickLine={false} axisLine={false} />
                {tip((r) => d.format(r.x), (v) => (Array.isArray(v) ? `${thou(v[0])} to ${thou(v[1])}` : near(v)), { mid: "Estimate", band: "Likely range" })}
                <Area dataKey="band" stroke="none" fill="var(--lamp)" fillOpacity={0.18} isAnimationActive={false} activeDot={false} />
                <Line dataKey="mid" stroke="var(--lamp)" strokeWidth={2.5} dot={false} isAnimationActive={false} />
                <ReferenceLine x={slow[dial]} stroke="var(--ink)" strokeWidth={1.5} strokeDasharray="3 3" />
              </ComposedChart>
            </ChartContainer>
            <Read>The dashed line marks {edited ? "your setting" : "this neighborhood"}. The curve moves in steps because the model sorts neighborhoods into groups.</Read>
          </div>
        </div>
      </div>
    </section>
  );
}
