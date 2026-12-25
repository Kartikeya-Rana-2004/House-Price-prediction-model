import type { ReactNode } from "react";
import { ChartTooltip, ChartTooltipContent } from "@/components/evilcharts/ui/recharts-tooltip";
import { RangeSlider } from "@/components/motion/range-slider";

export const PORTFOLIO = "https://kartikeya-rana.kartikeya-rana-portfolio.workers.dev/";
export const REPO = "https://github.com/Kartikeya-Rana-2004/House-Price-prediction-model";
export const file = (path: string) => `${REPO}/blob/main/${path}`;
export const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
export const near = (n: number) => usd(Math.round(n / 1000) * 1000);
export const thou = (n: number) => n === 0 ? "$0" : `${n < 0 ? "-" : ""}$${Math.round(Math.abs(n) / 1000)}K`;
export const int = (n: number) => Math.round(n).toLocaleString("en-US");
export const pct = (n: number, d = 0) => `${(n * 100).toFixed(d)}%`;
export const flat = (c: string) => ({ light: [c] });

export function Section({ title, lead, children, id }: { title: ReactNode; lead?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <section id={id} className="wrap scroll-mt-0 pt-28 sm:pt-40">
      <h2 tabIndex={-1} className="m-0 max-w-[22ch] outline-none">{title}</h2>
      {lead && <p className="mt-5 mb-0 max-w-[60ch] text-[1.125rem] text-(--soft)">{lead}</p>}
      <div className="mt-12">{children}</div>
    </section>
  );
}

export const Head = ({ title, note }: { title: string; note?: ReactNode }) => (
  <div className="mb-5"><h3 className="m-0">{title}</h3>{note && <p className="mt-1 mb-0 max-w-[56ch] text-(--soft)">{note}</p>}</div>
);
export const Read = ({ children }: { children: ReactNode }) => <p className="mt-5 mb-0 max-w-[60ch] text-(--soft) [&_b]:font-semibold [&_b]:text-(--ink)">{children}</p>;
export const Key = ({ items }: { items: [string, string][] }) => (
  <ul className="m-0 flex list-none flex-wrap gap-x-5 gap-y-1 p-0">{items.map(([n, c]) => <li key={n} className="flex items-center gap-2"><i aria-hidden className="size-3 rounded-full" style={{ background: c }} />{n}</li>)}</ul>
);

/** One bar per row, name on the left and figure on the right. */
export function Bars({ rows, color = "var(--low)", format }: { rows: { name: string; value: number; color?: string; note?: string }[]; color?: string; format: (n: number) => string }) {
  const max = Math.max(...rows.map((r) => r.value));
  return (
    <ul className="m-0 grid list-none gap-4 p-0">
      {rows.map((r) => (
        <li key={r.name}>
          <div className="flex items-baseline justify-between gap-4"><span>{r.name}{r.note && <span className="text-(--soft)"> {r.note}</span>}</span><span className="num font-semibold">{format(r.value)}</span></div>
          <div className="mt-1 h-3 rounded-r-[4px]" style={{ width: `${(r.value / max) * 100}%`, background: r.color ?? color }} />
        </li>
      ))}
    </ul>
  );
}

export function Slider({ label, value, onChange, min, max, step, format }: { label: string; value: number; onChange: (v: number) => void; min: number; max: number; step: number; format: (v: number) => string }) {
  return (
    <div>
      <div className="flex justify-between gap-4"><span>{label}</span><span className="num font-semibold">{format(value)}</span></div>
      <RangeSlider value={value} onValueChange={onChange} min={min} max={max} step={step} showTicks={false} aria-label={label} formatValueText={format} />
    </div>
  );
}

export const tip = (label: (r: any) => string, f: (v: any) => string, names: Record<string, string>) => (
  <ChartTooltip cursor={{ stroke: "var(--line-strong)" }} content={<ChartTooltipContent labelFormatter={(_, p) => p?.[0] && label(p[0].payload)}
    formatter={(v, n) => <span className="num flex w-full justify-between gap-5"><span className="text-(--soft)">{names[String(n)] ?? String(n)}</span><span>{f(v)}</span></span>} />} />
);
