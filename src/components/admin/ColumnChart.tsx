"use client";

import { useEffect, useRef, useState } from "react";
import { formatMoney } from "@/lib/format";

export interface Column { key: string; label: string; value: number; detail?: string }

const H = 220, TOP = 14, BOTTOM = 26, LEFT = 52;

/** Clean tick step: 1, 2 or 5 times a power of ten. */
function niceMax(max: number) {
  if (max <= 0) return { top: 4, step: 1 };
  const raw = max / 4, pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map(m => m * pow).find(s => s >= raw)!;
  return { top: Math.ceil(max / step) * step, step };
}
const compact = (n: number) => (n >= 10_000 ? `${Math.round(n / 1000)}K` : n.toLocaleString("en-US"));

/**
 * One series of columns (one colour, so no legend: the heading names it).
 * Hover or focus a column for its value; every value is also in the table below.
 */
export default function ColumnChart({ data, unit, caption, tickEvery = 1 }: {
  data: Column[]; unit: "money" | "pairs"; caption: string; tickEvery?: number;
}) {
  const format = (n: number) => (unit === "money" ? formatMoney(n) : `${n.toLocaleString("en-US")} ${n === 1 ? "pair" : "pairs"}`);
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { top, step } = niceMax(Math.max(0, ...data.map(d => d.value)));
  const plotW = width - LEFT - 8, plotH = H - TOP - BOTTOM;
  const band = plotW / Math.max(1, data.length);
  const barW = Math.max(2, Math.min(24, band - 2));
  const y = (v: number) => TOP + plotH - (v / top) * plotH;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const labelEvery = Math.max(tickEvery, Math.ceil(data.length / Math.max(1, Math.floor(plotW / 44))));
  const h = hover !== null ? data[hover] : null;

  return (
    <figure className="col-chart">
      <div className="col-chart-plot" ref={wrap} onPointerLeave={() => setHover(null)}>
        <svg width={width} height={H} role="img" aria-label={caption}>
          {ticks.map(t => (
            <g key={t}>
              <line x1={LEFT} x2={width - 8} y1={y(t)} y2={y(t)} className="col-grid" />
              <text x={LEFT - 8} y={y(t)} dy="0.32em" textAnchor="end" className="col-axis">{compact(t)}</text>
            </g>
          ))}
          {data.map((d, i) => {
            const x = LEFT + i * band + (band - barW) / 2;
            const hgt = Math.max(0, y(0) - y(d.value));
            const r = Math.min(4, barW / 2, hgt);
            return (
              <g key={d.key}>
                {hgt > 0 && (
                  <path className={`col-bar${hover === i ? " on" : ""}`}
                    d={`M${x},${y(0)} V${y(d.value) + r} Q${x},${y(d.value)} ${x + r},${y(d.value)} H${x + barW - r} Q${x + barW},${y(d.value)} ${x + barW},${y(d.value) + r} V${y(0)} Z`} />
                )}
                {i % labelEvery === 0 && <text x={x + barW / 2} y={H - 8} textAnchor="middle" className="col-axis">{d.label}</text>}
                <rect x={LEFT + i * band} y={TOP} width={band} height={plotH} fill="transparent"
                  tabIndex={0} aria-label={`${d.detail ?? d.label}: ${format(d.value)}`}
                  onPointerEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} />
              </g>
            );
          })}
        </svg>
        {h && hover !== null && (
          <div className="col-tip" role="status"
            style={{ left: Math.min(width - 150, Math.max(0, LEFT + hover * band + band / 2 - 75)) }}>
            <strong>{format(h.value)}</strong><span>{h.detail ?? h.label}</span>
          </div>
        )}
      </div>
      <details className="col-table">
        <summary>Show as a table</summary>
        <table>
          <tbody>{data.map(d => <tr key={d.key}><th scope="row">{d.detail ?? d.label}</th><td>{format(d.value)}</td></tr>)}</tbody>
        </table>
      </details>
    </figure>
  );
}
