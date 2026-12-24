"use client";
import { useState } from "react";
import { PoolIcons } from "@/components/PoolIcons";
import type { Pool } from "@/lib/pools";

const i = (n: number) => ({ "--i": n }) as React.CSSProperties;

/** Candidate pools on a band that slides as the page scrolls. The pool table below carries the same data. */
export function Band({ pools }: { pools: Pool[] }) {
  return (
    <div className="band" aria-hidden="true">
      <ul>
        {[...pools, ...pools].map((p, n) => (
          <li key={n}><PoolIcons pool={p} /><span>{p.name}</span><strong>{p.apy.toFixed(2)}%</strong></li>
        ))}
      </ul>
    </div>
  );
}

const LOW = 0.9, HIGH = 1.1;

/** Token mix of one concentrated position, from the Uniswap V3 amount formulas. */
function mix(price: number) {
  const s = Math.sqrt(Math.min(HIGH, Math.max(LOW, price)));
  const usdg = s - Math.sqrt(LOW);
  const stock = (1 / s - 1 / Math.sqrt(HIGH)) * price;
  return (usdg / (usdg + stock)) * 100;
}

export function RangePlay() {
  const [move, setMove] = useState(0);
  const price = 1 + move / 100;
  const inside = price >= LOW && price <= HIGH;
  const usdg = Math.round(mix(price));
  const x = ((move + 25) / 50) * 100;
  return (
    <section className="range">
      <div>
        <h2>Move the price and watch the position</h2>
        <p>Liquidity earns fees only while the price sits inside its range. Drag past the edge to see what the keeper has to fix.</p>
        <p className="muted">Illustration with a range of 10% either side. The live range is a contract setting.</p>
      </div>
      <div className="play">
        <p className={inside ? "state" : "state out"} role="status">{inside ? "In range, earning fees" : "Out of range, earning nothing until a rebalance"}</p>
        <div className="track" aria-hidden="true">
          <span className="zone" />
          <span className={inside ? "pin" : "pin out"} style={{ left: `${x}%` }} />
        </div>
        <label>
          Stock Token price move: <b>{move > 0 ? "+" : ""}{move}%</b>
          <input type="range" min={-25} max={25} value={move} onChange={(e) => setMove(Number(e.target.value))} />
        </label>
        <div className="mix" aria-hidden="true"><span style={{ width: `${usdg}%` }} /></div>
        <p className="mix-key"><span>USDG <b>{usdg}%</b></span><span>Stock Token <b>{100 - usdg}%</b></span></p>
      </div>
    </section>
  );
}

export function FeeFlow() {
  return (
    <section className="flow">
      <h2>Where 100 USDG of harvested fees goes</h2>
      <p className="source">100 USDG</p>
      <div className="split-bar">
        <div className="keep"><strong>90</strong><p>Stays in the vault for depositors and goes back into the position.</p></div>
        <div className="cut"><strong>10</strong><p>Goes to the ARSY treasury.</p></div>
      </div>
      <p className="muted">The contract fixes the 10% at deployment. No one can raise it afterwards.</p>
    </section>
  );
}

const RULES = [
  ["1 hour", "Shortest gap the contract allows between two rotations."],
  ["3%", "Highest swap slippage the owner can set."],
  ["5%", "Largest gap from the reference price feed the owner can allow."],
  ["10%", "Share of fees taken, fixed at deployment."],
  ["0", "Pause switches that block your withdrawal. Redeeming still works while deposits are paused."],
];

export function Guards() {
  return (
    <section className="guards">
      <h2>Limits written into the contract</h2>
      <ul>
        {RULES.map(([n, t], k) => <li key={t} style={i(k)}><strong>{n}</strong><p>{t}</p></li>)}
      </ul>
      <p className="muted">These are rules in the code, not an audit. The contract is not audited or deployed.</p>
    </section>
  );
}
