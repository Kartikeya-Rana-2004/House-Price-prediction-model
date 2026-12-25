import facts from "./data/facts.json";
import testRows from "./data/test.json";
import { type Block, block, estimate, lat, lon, N, value } from "./model";

export { facts };
export const all = Array.from({ length: N }, (_, i) => i);
export const inputs = (b: Block) => [b.lon, b.lat, b.age, b.income, b.rooms, b.people];
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
export const median = (v: number[]) => {
  const s = [...v].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** The middle census area within 10 miles of each city centre. */
const PLACES: [string, number, number][] = [["Sacramento", -121.49, 38.58], ["San Francisco", -122.43, 37.77], ["San Jose", -121.89, 37.33], ["Fresno", -119.79, 36.75], ["Los Angeles", -118.27, 34.05], ["San Diego", -117.15, 32.74]];
export const cities = PLACES.map(([name, x, y]) => {
  const close = all.filter((i) => Math.hypot((lon(i) - x) * 69.17 * Math.cos((y * Math.PI) / 180), (lat(i) - y) * 69) <= 10);
  return { name, x, y, n: close.length, value: median(close.map(value)) };
});

/** How far each detail moves the estimate, against the same detail from 100 other areas. */
const others = Array.from({ length: 100 }, (_, i) => inputs(block(Math.floor((i + 0.5) * (N / 100)))));
const DETAILS: [string, number[]][] = [["Where it is", [0, 1]], ["Household income", [3]], ["People per household", [5]], ["Rooms per household", [4]], ["Age of the housing", [2]]];
export function reasons(x: number[]) {
  const now = estimate(x).mid;
  return DETAILS.map(([name, swap]) => ({
    name,
    by: now - mean(others.map((o) => estimate(x.map((v, c) => (swap.includes(c) ? o[c] : v))).mid)),
  }));
}

/** The areas kept out of training, with the page model's guess for each. */
const t = new Int16Array(Uint8Array.from(atob(testRows.b64), (c) => c.charCodeAt(0)).buffer);
export const test = Array.from({ length: testRows.n }, (_, i) => ({ i: t[i], real: value(t[i]), guess: t[testRows.n + i] * 100 }));
export const sameGuess = mean(test.map((r) => Math.abs(r.real - facts.median)));
const BANDS: [string, number, number][] = [["Under $100K", 0, 100000], ["$100K to $150K", 100000, 150000], ["$150K to $200K", 150000, 200000], ["$200K to $300K", 200000, 300000], ["$300K to $400K", 300000, 400000], ["Over $400K", 400000, 1e9]];
export const missByPrice = BANDS.map(([name, a, b]) => {
  const g = test.filter((r) => r.real >= a && r.real < b);
  return { name, n: g.length, miss: mean(g.map((r) => Math.abs(r.real - r.guess))), over: g.filter((r) => r.guess > r.real).length / g.length };
});

export const histogram = Array.from({ length: 21 }, (_, b) => ({ from: b * 25, n: 0 }));
for (const i of all) histogram[Math.min(20, Math.floor(value(i) / 25000))].n++;
