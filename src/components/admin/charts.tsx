"use client";
import { useRef, useState, type KeyboardEvent } from "react";
import { money, plural } from "@/lib/format";

const short = (n: number) => (n >= 1e7 ? `₹${+(n / 1e7).toFixed(2)}Cr` : n >= 1e5 ? `₹${+(n / 1e5).toFixed(2)}L` : n >= 1000 ? `₹${Math.round(n / 1000)}K` : `₹${n}`);
const dayLabel = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
/** Rounds the axis top to 1, 2, 2.5 or 5 times a power of ten. */
const niceMax = (n: number) => { if (n <= 0) return 1000; const p = 10 ** Math.floor(Math.log10(n)); return [1, 2, 2.5, 5, 10].map((m) => m * p).find((v) => v >= n)!; };

export function SalesChart({ data }: { data: { day: string; sales: number; orders: number }[] }) {
  const [at, setAt] = useState<number | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [W, H, L, R, T, B] = [760, 260, 52, 12, 14, 28];
  const top = niceMax(Math.max(...data.map((d) => d.sales)));
  const x = (i: number) => L + (i / Math.max(1, data.length - 1)) * (W - L - R);
  const y = (v: number) => T + (1 - v / top) * (H - T - B);
  const line = data.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d.sales).toFixed(1)}`).join("");
  const ticks = Array.from({ length: 5 }, (_, i) => Math.round((i / 4) * (data.length - 1)));
  const point = at == null ? null : data[at];
  const key = (e: KeyboardEvent) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (d) { e.preventDefault(); setAt((a) => Math.max(0, Math.min(data.length - 1, (a ?? data.length - 1) + d))); }
    if (e.key === "Escape") setAt(null);
  };
  return (
    <div>
      <div className="relative">
        <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="w-full touch-pan-y" role="img" tabIndex={0} aria-label="Daily sales. Use the left and right arrow keys to read each day, or open the table below." onKeyDown={key} onBlur={() => setAt(null)}
          onPointerMove={(e) => { const box = svg.current!.getBoundingClientRect(); const px = ((e.clientX - box.left) / box.width) * W; setAt(Math.max(0, Math.min(data.length - 1, Math.round(((px - L) / (W - L - R)) * (data.length - 1))))); }} onPointerLeave={() => setAt(null)}>
          {[0, 0.5, 1].map((f) => <g key={f}><line x1={L} x2={W - R} y1={y(top * f)} y2={y(top * f)} stroke="var(--line)" /><text x={L - 8} y={y(top * f) + 4} textAnchor="end" fontSize="12" fill="var(--ink-2)">{short(top * f)}</text></g>)}
          {ticks.map((i, n) => <text key={n} x={x(i)} y={H - 8} textAnchor={n === 0 ? "start" : n === 4 ? "end" : "middle"} fontSize="12" fill="var(--ink-2)">{dayLabel(data[i].day)}</text>)}
          <path d={`${line}L${x(data.length - 1)},${y(0)}L${x(0)},${y(0)}Z`} fill="var(--series)" opacity="0.1" />
          <path d={line} fill="none" stroke="var(--series)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          {point && at != null && <><line x1={x(at)} x2={x(at)} y1={T} y2={H - B} stroke="var(--field)" /><circle cx={x(at)} cy={y(point.sales)} r="5" fill="var(--series)" stroke="var(--panel)" strokeWidth="2" /></>}
        </svg>
        {point && at != null && (
          <div role="status" className="pointer-events-none absolute top-0 rounded-xl border border-line bg-panel px-3 py-2 text-sm whitespace-nowrap shadow-card" style={{ left: `${(x(at) / W) * 100}%`, transform: `translateX(${at > data.length / 2 ? "calc(-100% - 12px)" : "12px"})` }}>
            <strong className="block text-base tabular-nums">{money(point.sales)}</strong>{dayLabel(point.day)}, {plural(point.orders, "order")}
          </div>
        )}
      </div>
      <details className="mt-2">
        <summary className="w-fit text-sm font-semibold">View as table</summary>
        <div className="scroller mt-2 max-h-64 overflow-y-auto" tabIndex={0} role="region" aria-label="Daily sales table">
          <table className="table"><thead><tr><th>Day</th><th className="!text-right">Orders</th><th className="!text-right">Sales</th></tr></thead>
            <tbody>{data.map((d) => <tr key={d.day}><td>{dayLabel(d.day)}</td><td className="text-right tabular-nums">{d.orders}</td><td className="text-right tabular-nums">{money(d.sales)}</td></tr>)}</tbody></table>
        </div>
      </details>
    </div>
  );
}

/** Horizontal bars with the value printed at the tip, so nothing depends on hovering. */
export function Bars({ rows, unit, units = `${unit}s`, empty }: { rows: { name: string; value: number; detail?: string }[]; unit: string; units?: string; empty: string }) {
  const top = Math.max(...rows.map((r) => r.value), 1);
  if (!rows.some((r) => r.value)) return <p className="text-ink-2">{empty}</p>;
  return (
    <dl className="grid gap-3">
      {rows.map((r) => (
        <div key={r.name} title={r.detail ?? `${r.name}: ${plural(r.value, unit, units)}`}>
          <dt className="mb-1 text-sm">{r.name}</dt>
          <dd className="flex items-center gap-2"><span className="h-4 min-w-0.5 rounded-r bg-series" style={{ width: `${(r.value / top) * 82}%` }} /><span className="text-sm font-semibold tabular-nums">{r.value.toLocaleString("en-IN")}<span className="sr-only"> {units}</span></span></dd>
        </div>
      ))}
    </dl>
  );
}
