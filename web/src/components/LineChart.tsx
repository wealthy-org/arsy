"use client";
import { useEffect, useRef, useState } from "react";

export type Line = { label: string; color: string; values: number[] };

const H = 280, L = 48, R = 16, T = 12, B = 30;

/** `zoom` fits the axis to the data instead of starting at zero, for values that move in small steps. */
export function LineChart({ dates, lines, unit, title, zoom, digits = 2 }: { dates: string[]; lines: Line[]; unit: string; title: string; zoom?: boolean; digits?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  // The viewBox follows the rendered width so axis text stays 12px on every screen.
  const svg = useRef<SVGSVGElement>(null);
  const [W, setW] = useState(720);
  useEffect(() => {
    const watch = new ResizeObserver(([e]) => e.contentRect.width && setW(e.contentRect.width));
    watch.observe(svg.current!);
    return () => watch.disconnect();
  }, []);
  const all = lines.flatMap((l) => l.values);
  const min = zoom ? Math.min(...all) * 0.998 : 0;
  const max = (zoom ? Math.max(...all) * 1.002 : Math.max(...all) * 1.08) || 1;
  const x = (i: number) => L + (i / Math.max(dates.length - 1, 1)) * (W - L - R);
  const y = (v: number) => T + (1 - (v - min) / (max - min)) * (H - T - B);
  const i = hover ?? dates.length - 1;

  return (
    <figure className="chart">
      <svg
        ref={svg}
        viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title} tabIndex={0}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const k = Math.round(((((e.clientX - r.left) / r.width) * W - L) / (W - L - R)) * (dates.length - 1));
          setHover(Math.max(0, Math.min(dates.length - 1, k)));
        }}
        onPointerLeave={() => setHover(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") { e.preventDefault(); setHover(Math.max(0, i - 1)); }
          if (e.key === "ArrowRight") { e.preventDefault(); setHover(Math.min(dates.length - 1, i + 1)); }
        }}
      >
        {[0, 0.5, 1].map((k) => (
          <g key={k}>
            <line x1={L} x2={W - R} y1={y(min + (max - min) * k)} y2={y(min + (max - min) * k)} stroke="#C8D3C6" />
            <text x={L - 8} y={y(min + (max - min) * k) + 4} textAnchor="end">{(min + (max - min) * k).toFixed(zoom ? 3 : max < 10 ? 1 : 0)}{unit}</text>
          </g>
        ))}
        <text x={L} y={H - 8}>{dates[0]}</text>
        <text x={W - R} y={H - 8} textAnchor="end">{dates.at(-1)}</text>
        <line x1={x(i)} x2={x(i)} y1={T} y2={H - B} stroke="#4A6153" strokeDasharray="3 4" />
        {lines.map((l) => (
          <g key={l.label}>
            <path className="draw" pathLength={1} d={l.values.map((v, k) => `${k ? "L" : "M"}${x(k).toFixed(1)} ${y(v).toFixed(1)}`).join("")} fill="none" stroke={l.color} strokeWidth={2} />
            <circle cx={x(i)} cy={y(l.values[i])} r={4.5} fill={l.color} stroke="#FCFDF9" strokeWidth={2} />
          </g>
        ))}
      </svg>
      <figcaption aria-live="polite">
        <span>{dates[i]}</span>
        {lines.map((l) => <span key={l.label}><i style={{ background: l.color }} />{l.label}: <strong>{l.values[i].toFixed(digits)}{unit}</strong></span>)}
      </figcaption>
    </figure>
  );
}
