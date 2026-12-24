import model from "./data/model.json";
import points from "./data/points.json";

type Forest = { base: number; trees: number[][][] };

function run({ base, trees }: Forest, x: number[]) {
  let sum = base;
  for (const t of trees) {
    let node = t[0];
    while (node.length > 1) node = t[x[node[0]] <= node[1] ? node[2] : node[3]];
    sum += node[0];
  }
  return sum;
}

/** Inputs in training order: longitude, latitude, age, income, rooms, people. */
export function estimate(x: number[]) {
  const mid = run(model.mid as Forest, x);
  return { lo: Math.min(run(model.lo as Forest, x), mid), mid, hi: Math.max(run(model.hi as Forest, x), mid) };
}

// scikit-learn's own predictions travel with the model. If the browser port
// ever disagrees with them, fail loudly instead of showing a wrong estimate.
for (const { x, y } of model.check) {
  const got = [run(model.lo as Forest, x), run(model.mid as Forest, x), run(model.hi as Forest, x)];
  got.forEach((v, i) => { if (Math.abs(v - y[i]) > 50) throw new Error(`Model check failed: ${v} should be ${y[i]}`); });
}

const bytes = Uint8Array.from(atob(points.b64), (c) => c.charCodeAt(0));
const cols = new Int16Array(bytes.buffer);
export const N = points.n;
const at = (col: number, i: number) => cols[col * N + i] / points.scale[col];
export type Block = { lon: number; lat: number; value: number; income: number; age: number; rooms: number; people: number };
export const block = (i: number): Block => ({ lon: at(0, i), lat: at(1, i), value: at(2, i), income: at(3, i), age: at(4, i), rooms: at(5, i), people: at(6, i) });
export const lon = (i: number) => at(0, i);
export const lat = (i: number) => at(1, i);
export const value = (i: number) => at(2, i);

export function nearest(x: number, y: number) {
  let best = 0, dist = Infinity;
  for (let i = 0; i < N; i++) {
    const d = ((lon(i) - x) * 0.8) ** 2 + (lat(i) - y) ** 2;
    if (d < dist) { dist = d; best = i; }
  }
  return best;
}
