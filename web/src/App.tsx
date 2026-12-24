import { useMemo, useState } from "react";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { SegmentedControl } from "@/components/affectui/segmented-control";
import { EvilBarChart } from "@/components/evilcharts/charts/recharts-bar-chart";
import { compactUsd, Footer, Header, int, pct, repo, Section, Slider, usd } from "@/ui/kit";
import facts from "./data/facts.json";
import { type Block, block, estimate, nearest } from "./model";
import { PriceMap, RAMP } from "./PriceMap";

const { Bar, Grid, Tooltip, XAxis, YAxis } = EvilBarChart;
const REPO = "House-Price-prediction-model";
const PLACES: Record<string, [number, number]> = {
  "San Francisco": [-122.43, 37.77], Sacramento: [-121.48, 38.57], Fresno: [-119.79, 36.75], "Los Angeles": [-118.3, 34.06], "San Diego": [-117.15, 32.74],
};
const NAMES: Record<string, string> = {
  latitude: "Latitude", longitude: "Longitude", median_income: "Household income", people_per_household: "People per household", rooms_per_household: "Rooms per household", housing_median_age: "Age of housing",
};
const PROXIMITY: Record<string, string> = { "<1H OCEAN": "Under 1 hour to ocean", INLAND: "Inland", ISLAND: "Island", "NEAR BAY": "Near the Bay", "NEAR OCEAN": "Near ocean" };
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const tidy = (b: Block): Block => ({ ...b, income: clamp(b.income, 0.5, 15), rooms: clamp(b.rooms, 1, 12), people: clamp(b.people, 1, 8) });
const MAX = 550000;

export default function App() {
  const [place, setPlace] = useState("San Francisco");
  const [actual, setActual] = useState(() => tidy(block(nearest(...PLACES["San Francisco"]))));
  const [home, setHome] = useState(actual);
  const guess = useMemo(() => estimate([home.lon, home.lat, home.age, home.income, home.rooms, home.people]), [home]);
  const edited = (["income", "age", "rooms", "people"] as const).some((k) => home[k] !== actual[k]);

  const pick = (x: number, y: number, name = "") => {
    const b = tidy(block(nearest(x, y)));
    setPlace(name); setActual(b); setHome(b);
  };
  const set = (k: keyof Block) => (v: number) => setHome((h) => ({ ...h, [k]: v }));
  const at = (v: number) => `${clamp(v / MAX, 0, 1) * 100}%`;

  const bench = [...facts.bench].sort((a, b) => a.rmse - b.rmse);
  const drivers = facts.importance.map((d) => ({ name: NAMES[d.feature], increase: d.rmseIncrease }));
  const coast = [...facts.byProximity].sort((a, b) => b.median - a.median);

  return (
    <div id="top">
      <Header title="California house prices, 1990" source={repo(REPO)} />
      <main>
        <div className="wrap grid grid-cols-1 gap-x-14 gap-y-8 pt-4 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
          <div className="lg:order-2 lg:pt-2">
            <h1 className="m-0 max-w-[13ch] text-[clamp(2.3rem,5vw,3.75rem)] leading-[1.03] font-extrabold tracking-[-0.03em]">What was a home here worth in 1990?</h1>
            <p className="mt-4 mb-0 max-w-[46ch] text-(--soft)">Click the map. A model trained on {int(facts.trainRows)} census block groups estimates the median house value.</p>

            <div className="mt-7" aria-live="polite">
              <div className="text-[clamp(3rem,7vw,4.5rem)] leading-none font-extrabold tracking-[-0.03em] text-(--accent)"><AnimatedNumber value={guess.mid} format={(n) => usd(Math.round(n / 1000) * 1000)} duration={0.5} startOnView={false} /></div>
              <div className="relative mt-6 h-3 rounded-sm bg-(--wash)">
                <div className="absolute inset-y-0 rounded-sm bg-(--accent) opacity-35" style={{ left: at(guess.lo), width: `calc(${at(guess.hi)} - ${at(guess.lo)})`, transition: "left 300ms, width 300ms" }} />
                <div className="absolute -inset-y-1 w-1 -translate-x-1/2 rounded-sm bg-(--accent)" style={{ left: at(guess.mid), transition: "left 300ms" }} />
                {!edited && <div className="absolute -inset-y-1 w-1 -translate-x-1/2 rounded-sm bg-(--ink)" style={{ left: at(actual.value), transition: "left 300ms" }} />}
              </div>
              <p className="num mt-3 mb-0">Likely range {compactUsd(guess.lo)} to {compactUsd(guess.hi)}. {edited ? "You’ve changed this neighborhood, so there’s no census figure to compare." : <>The census recorded <strong>{actual.value >= 500 * 1000 ? "$500K or more" : usd(actual.value)}</strong>.</>}</p>
            </div>

            <div className="mt-7 grid gap-x-8 gap-y-4 sm:grid-cols-2">
              <Slider label="Median household income" value={home.income} onChange={set("income")} min={0.5} max={15} step={0.1} format={(v) => usd(Math.round(v * 100) * 100)} />
              <Slider label="Age of housing" value={home.age} onChange={set("age")} min={1} max={52} step={1} format={(v) => (v >= 52 ? "52+ years" : `${v} years`)} />
              <Slider label="Rooms per household" value={home.rooms} onChange={set("rooms")} min={1} max={12} step={0.1} format={(v) => v.toFixed(1)} />
              <Slider label="People per household" value={home.people} onChange={set("people")} min={1} max={8} step={0.1} format={(v) => v.toFixed(1)} />
            </div>
            <button type="button" className="btn mt-5" disabled={!edited} onClick={() => setHome(actual)}>Restore census values</button>
          </div>

          <div className="lg:order-1">
            <SegmentedControl aria-label="Jump to a city" options={Object.keys(PLACES).map((p) => ({ value: p, label: p }))} value={place} onChange={(p) => pick(...PLACES[p], p)} size="lg" />
            <div className="mt-3 overflow-hidden rounded-[10px] bg-(--water) p-3 sm:p-5"><PriceMap at={actual} onPick={pick} /></div>
            <div className="num mt-3 flex items-center gap-3 text-base text-(--soft)"><span>Under $100K</span><span className="flex h-3 flex-1 overflow-hidden rounded-sm">{RAMP.map((c) => <span key={c} className="flex-1" style={{ background: c }} />)}</span><span>Over $375K</span></div>
          </div>
        </div>

        <Section title={`The estimate is off by ${usd(Math.round(facts.page.mae / 1000) * 1000)} on average`} lead={`Measured on ${int(facts.testRows)} block groups the models never saw. This page uses a smaller model with six inputs, and it does about as well as the best full one.`}>
          <div className="overflow-x-auto"><table className="num w-full border-collapse text-left">
            <thead><tr className="border-b-2 border-(--ink)"><th className="py-3 pr-4">Model</th><th className="py-3 pr-4 text-right">Average error</th><th className="py-3 pr-4 text-right max-sm:hidden">RMSE</th><th className="py-3 text-right">R²</th></tr></thead>
            <tbody>
              {bench.map((b) => <tr key={b.model} className="border-b"><td className="py-3 pr-4">{b.model}</td><td className="py-3 pr-4 text-right">{usd(b.mae)}</td><td className="py-3 pr-4 text-right max-sm:hidden">{usd(b.rmse)}</td><td className="py-3 text-right">{b.r2.toFixed(3)}</td></tr>)}
              <tr className="font-bold"><td className="py-3 pr-4">This page, six inputs</td><td className="py-3 pr-4 text-right">{usd(facts.page.mae)}</td><td className="py-3 pr-4 text-right max-sm:hidden">{usd(facts.page.rmse)}</td><td className="py-3 text-right">{facts.page.r2.toFixed(3)}</td></tr>
            </tbody></table></div>
          <p className="mt-5 max-w-[62ch] text-(--soft)">The likely range aims to hold the true value 90% of the time. On the test data it held {pct(facts.page.coverage90)}, so treat it as slightly too narrow.</p>
        </Section>

        <Section title="Location matters more than income" lead="Each bar shows how much worse the estimate gets when that input is scrambled. A longer bar means the model leans on it more.">
          <EvilBarChart data={drivers} config={{ increase: { label: "Added error", colors: { light: ["#a63a1e"] } } }} layout="horizontal" barRadius={3} className="h-80 w-full" barCategoryGap={10}>
            <Grid horizontal={false} vertical />
            <XAxis type="number" tickFormatter={compactUsd} fontSize={14} />
            <YAxis type="category" dataKey="name" width={150} fontSize={15} />
            <Tooltip />
            <Bar dataKey="increase" />
          </EvilBarChart>
        </Section>

        <Section title="Homes near water cost about twice as much as inland" lead="Median house value by distance to the ocean. The island group has only five block groups, so read it with care.">
          <ul className="m-0 grid list-none gap-3 p-0">
            {coast.map((c) => (
              <li key={c.name} className="grid grid-cols-[1fr_auto] items-center gap-x-4 sm:grid-cols-[13rem_1fr_6rem]">
                <span>{PROXIMITY[c.name]} <span className="num text-(--soft)">({int(c.n)})</span></span>
                <span className="order-3 col-span-2 h-6 rounded-r-sm bg-[#bf5530] sm:order-none sm:col-span-1" style={{ width: `${(c.median / coast[0].median) * 100}%` }} />
                <span className="num text-right font-semibold">{usd(c.median)}</span>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="What this data can’t tell you">
          <ul className="m-0 grid max-w-[66ch] list-disc gap-4 pl-5">
            <li>Values are in 1990 dollars. Don’t use them for a home today.</li>
            <li>The census capped house values just above $500,000. {int(facts.capped)} block groups sit at that cap, so the model can’t learn how expensive they were.</li>
            <li>Every row is a neighborhood of roughly 600 to 3,000 people. The model estimates its median, never one house.</li>
            <li>{facts.missingBedrooms} rows had no bedroom count. The full models fill the gap with the training median, and this page’s model doesn’t use bedrooms.</li>
          </ul>
          <p className="mt-6"><a className="link" href={repo(REPO, "california_housing_analysis.ipynb")}>Read the analysis notebook</a> or <a className="link" href={repo(REPO, "scripts/export_site_model.py")}>see how the model was trained</a>.</p>
        </Section>
      </main>
      <Footer />
    </div>
  );
}
