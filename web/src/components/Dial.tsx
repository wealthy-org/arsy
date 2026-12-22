"use client";
import { useEffect, useRef } from "react";
import type { Pool } from "@/lib/pools";

const round = (n: number) => Math.round(n * 100) / 100;

export function Dial({ pools }: { pools: Pool[] }) {
  const marker = useRef<SVGGElement>(null);
  const best = pools.reduce((m, p) => (p.apy > m.apy ? p : m));
  const turn = (pools.indexOf(best) * 360) / pools.length;

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const a = marker.current!.animate([{ transform: `rotate(${turn - 360}deg)` }, { transform: `rotate(${turn}deg)` }],
      { duration: 2200, delay: 500, easing: "cubic-bezier(.6,0,.2,1)", fill: "backwards" });
    return () => a.cancel();
  }, [turn]);

  const at = (i: number, r: number) => {
    const t = (i / pools.length) * 2 * Math.PI - Math.PI / 2;
    return [round(200 + r * Math.cos(t)), round(200 + r * Math.sin(t))];
  };
  const repeated = (t: string) => pools.filter((p) => p.ticker === t).length > 1;

  return (
    <figure className="dial">
      <div className="dial-stage">
        <svg id="dial" viewBox="-52 0 504 400" role="img" aria-label={`Candidate pools on a ring, with a marker on ${best.name}`}>
          {[92, 122, 150, 186].map((r, i) => (
            <circle key={r} cx={200} cy={200} r={r} fill="none" stroke="#224B33" strokeWidth={i === 2 ? 5 : 3} strokeDasharray="1 5" opacity={i === 2 ? 0.8 : 0.35} />
          ))}
          {pools.map((p, i) => {
            const [x, y] = at(i, 150);
            const [tx, ty] = at(i, 170);
            return (
              <g key={p.id}>
                <circle cx={x} cy={y} r={7} fill="#FCFDF9" stroke="#224B33" strokeWidth={1.5} />
                <text x={tx} y={ty + 4} textAnchor={Math.abs(tx - 200) < 100 ? "middle" : tx < 200 ? "end" : "start"} fill="#173524" fontSize={12} fontWeight={600} stroke="#FCFDF9" strokeWidth={5} paintOrder="stroke">
                  {repeated(p.ticker) ? `${p.ticker} ${p.fee}%` : p.ticker}
                </text>
              </g>
            );
          })}
          <g ref={marker} id="marker" style={{ transform: `rotate(${turn}deg)` }}>
            <rect x={189} y={39} width={22} height={22} fill="#224B33" />
          </g>
        </svg>
        <img className="dial-mark" src="/mark.svg" alt="ARSY" />
      </div>
      <figcaption>
        <span>{best.name}</span>
        <strong>{best.apy.toFixed(2)}%</strong>
        <small>Highest fee APY among the candidates. An illustration of the rule, not a vault position.</small>
      </figcaption>
    </figure>
  );
}
