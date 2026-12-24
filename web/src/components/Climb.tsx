"use client";
import { useEffect, useRef, useState } from "react";
import { PoolIcons } from "@/components/PoolIcons";
import type { Pool } from "@/lib/pools";

/** Pinned scroll story: today's candidates ranked by fee APY, with the marker climbing to the highest. */
export function Climb({ pools }: { pools: Pool[] }) {
  const ranked = [...pools].sort((a, b) => a.apy - b.apy);
  const last = ranked.length - 1;
  const top = ranked[last].apy;
  const ref = useRef<HTMLElement>(null);
  const [at, setAt] = useState(last);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const onScroll = () => {
      const r = ref.current!.getBoundingClientRect();
      const k = Math.max(0, Math.min(1, -r.top / Math.max(1, r.height - innerHeight)));
      setAt(Math.min(last, Math.floor(k * (last + 1.4))));
    };
    addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => removeEventListener("scroll", onScroll);
  }, [last]);

  const p = ranked[at];
  return (
    <section className="climb" ref={ref}>
      <div className="stick">
        <div className="climb-head">
          <h2>The vault looks for the better pool</h2>
          <p className="climb-now"><PoolIcons pool={p} /><span>{p.name}</span><strong>{p.apy.toFixed(2)}%</strong></p>
        </div>
        <ol style={{ "--n": ranked.length, "--at": at } as React.CSSProperties}>
          <li className="marker" aria-hidden="true"><span>USDG</span></li>
          {ranked.map((r, k) => (
            <li key={r.id} className={k === at ? "here" : k < at ? "passed" : undefined}>
              <span className="col" style={{ height: `${Math.max(6, (r.apy / top) * 100)}%` }} />
              <span className="name">{r.ticker}<small>{r.fee}%</small></span>
            </li>
          ))}
        </ol>
        <p className="muted">Today&apos;s candidates ranked by fee APY. The real rule also weighs the 7-day rate and swap costs before it moves.</p>
      </div>
    </section>
  );
}
