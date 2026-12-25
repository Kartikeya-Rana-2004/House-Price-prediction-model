import { useState } from "react";
import { EvilBarChart } from "@/components/evilcharts/charts/recharts-bar-chart";
import { EvilLineChart } from "@/components/evilcharts/charts/recharts-line-chart";
import { facts, histogram } from "./model-extra";
import { Bars, file, flat, Head, int, Key, near, pct, Read, Section, thou, tip, usd } from "./ui/kit";

const BLUE = "#3f62c4", ORANGE = "#d2691e";
const COAST: Record<string, string> = { "<1H OCEAN": "Within an hour of the ocean", INLAND: "Inland", ISLAND: "On an island", "NEAR BAY": "Near San Francisco Bay", "NEAR OCEAN": "Near the ocean" };
const INPUT: Record<string, string> = { latitude: "How far north", longitude: "How far east", median_income: "Household income", people_per_household: "People per household", rooms_per_household: "Rooms per household", housing_median_age: "Age of the housing" };
type Band = [string, number, number, number, number];

export function Income() {
  const bands = facts.income as Band[], [pick, setPick] = useState(3), b = bands[pick];
  const rows = bands.map(([name, , coast, , inland]) => ({ name, coast, inland }));
  const places = [...facts.byProximity].sort((a, c) => c.median - a.median).map((p) => ({ name: COAST[p.name], note: `(${int(p.n)})`, value: p.median, color: p.name === "INLAND" ? BLUE : ORANGE }));
  return (
    <Section id="income" title="The same income bought more house inland" lead="People with the same pay lived among very different prices, depending on how far they were from the water. This compares neighborhoods with similar household incomes.">
      <div className="grid gap-x-16 gap-y-16 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div>
          <Head title="Middle home value by household income" note="Household income in 1990 dollars." />
          <Key items={[["Closer to the coast", ORANGE], ["Inland", BLUE]]} />
          <EvilLineChart data={rows} config={{ coast: { label: "Closer to the coast", colors: flat(ORANGE) }, inland: { label: "Inland", colors: flat(BLUE) } }} className="mt-5 h-80 w-full" animationType="none" chartProps={{ margin: { left: 0, right: 24, top: 8 }, onMouseMove: (s) => s.activeTooltipIndex != null && setPick(Number(s.activeTooltipIndex)) }}>
            <EvilLineChart.Grid strokeDasharray="0" /><EvilLineChart.XAxis dataKey="name" minTickGap={14} fontSize={15} /><EvilLineChart.YAxis width={58} domain={[0, 500000]} ticks={[0, 100000, 200000, 300000, 400000, 500000]} tickFormatter={thou} fontSize={15} />
            {tip((r) => r.name, usd, { coast: "Closer to the coast", inland: "Inland" })}
            <EvilLineChart.Line dataKey="coast" strokeWidth={2.5}><EvilLineChart.Dot /></EvilLineChart.Line><EvilLineChart.Line dataKey="inland" strokeWidth={2.5}><EvilLineChart.Dot /></EvilLineChart.Line>
          </EvilLineChart>
          <Read>For incomes of <b>{b[0].replace(/^[OU]/, (c) => c.toLowerCase())}</b>, the middle value was <b>{near(b[2])}</b> closer to the coast and <b>{near(b[4])}</b> inland. {b[0] === "Over $80K" && "The coastal figure is at the census limit, so the real one was higher. "}Point at the chart to compare other incomes.</Read>
        </div>
        <div><Head title="Middle value by distance to water" note="The number of neighborhoods is in brackets." /><Bars rows={places} format={usd} />
          <Read>The islands have only five neighborhoods, so one or two unusual ones could move that bar a lot.</Read></div>
      </div>
      <div className="mt-20 grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
        <div><Head title="What the model leans on" note="I scrambled one detail at a time and measured how much worse the guesses became. A longer bar means the model needs that detail more." />
          <Read>The two map positions matter most and income comes next. The age of the housing makes little difference once the model knows the rest.</Read></div>
        <Bars rows={facts.importance.map((d) => ({ name: INPUT[d.feature], value: d.rmseIncrease }))} color={BLUE} format={(n) => `+${usd(n)}`} />
      </div>
    </Section>
  );
}

export function Limits() {
  const rows = histogram.map((h) => ({ from: h.from, n: h.from < 500 ? h.n : 0, cap: h.from < 500 ? 0 : h.n, name: h.from >= 500 ? "$500K or more" : `$${h.from}K to $${h.from + 25}K` }));
  return (
    <Section id="limits" title="The census stopped counting at $500,000" lead={`${int(facts.capped)} neighborhoods were recorded at the limit, so nobody can tell from this file how expensive they really were.`}>
      <div className="grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div><Head title="Neighborhoods at each price" note="The orange bar holds everything at $500,000 or above." />
          <EvilBarChart data={rows} config={{ n: { label: "Neighborhoods", colors: flat(BLUE) }, cap: { label: "At the limit", colors: flat(ORANGE) } }} stackType="stacked" barRadius={3} barCategoryGap={3} className="h-80 w-full" animationType="none" chartProps={{ margin: { left: 0, right: 20, top: 8 } }}>
            <EvilBarChart.Grid strokeDasharray="0" /><EvilBarChart.XAxis dataKey="from" interval={3} tickFormatter={(v) => `$${v}K`} fontSize={15} /><EvilBarChart.YAxis width={54} tickFormatter={int} fontSize={15} />
            {tip((r) => r.name, int, { n: "Neighborhoods", cap: "At the limit" })}
            <EvilBarChart.Bar dataKey="n" /><EvilBarChart.Bar dataKey="cap" />
          </EvilBarChart></div>
        <ul className="m-0 grid list-none content-start gap-7 p-0">
          {([["The prices are from 1990", "Nothing here says what a home costs today."],
            ["Each dot is a whole neighborhood", "The census groups roughly 600 to 3,000 people into one area. The model estimates the middle value of an area and knows nothing about a single house."],
            ["The usual test is the easy one", `The ${near(facts.page.mae)} average miss comes from testing on neighborhoods scattered among ones it knew. For a town the model has never seen, expect something closer to ${near(facts.hidden[3].average_miss)}.`],
            [`${facts.missingBedrooms} areas have no bedroom count`, "The larger models fill the gap with a typical number. The one on this page doesn't use bedrooms."]] as const).map(([t, d]) => <li key={t}><h3 className="m-0">{t}</h3><p className="mt-1 mb-0 text-(--soft)">{d}</p></li>)}
        </ul>
      </div>
    </Section>
  );
}

const STEPS = [
  ["Read the census file", <>20,640 neighborhoods with location, income, housing age, rooms, people and value, in <a className="link" href={file("housing.csv")}>one spreadsheet</a>.</>],
  ["Look for patterns", <>I charted the data and tried simple models first, in a <a className="link" href={file("california_housing_analysis.ipynb")}>notebook</a> you can read from top to bottom.</>],
  ["Train on 80%, test on the rest", <>Three methods learned from the same {int(facts.trainRows)} neighborhoods and were scored on the {int(facts.testRows)} they never saw. <a className="link" href={file("scripts/export_site_model.py")}>Training code</a>.</>],
  ["Try to break it", <>Hiding whole squares of the map and checking the range are in <a className="link" href={file("scripts/deep_checks.py")}>one script</a>, with the <a className="link" href={file("evidence/deep-checks.json")}>saved results</a>.</>],
  ["Run it in your browser", <>The trained model is part of this page. Each time it loads, it checks its own answers against the original on eight neighborhoods.</>],
] as const;
export function Method() {
  return (
    <Section title="How I built it">
      <ol className="steps">{STEPS.map(([t, d]) => <li key={t}><h3 className="m-0">{t}</h3><p className="m-0 text-(--soft)">{d}</p></li>)}</ol>
      <Read>The model is a set of 160 small decision trees. Each asks a few yes or no questions, such as whether income is above a certain level, and corrects the mistakes left by the ones before it. It explains {pct(facts.page.r2)} of the difference in values between test neighborhoods.</Read>
    </Section>
  );
}
