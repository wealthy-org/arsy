"use client";
import { useState } from "react";

export function PayoutTabs() {
  const [stock, setStock] = useState(false);
  return (
    <aside className="payout">
      <h3>Two ways to take the yield</h3>
      <div className="tabs" role="group" aria-label="Payout mode">
        <button aria-pressed={!stock} onClick={() => setStock(false)}>Compound in USDG</button>
        <button aria-pressed={stock} onClick={() => setStock(true)}>Earn in Stock</button>
      </div>
      {stock ? (
        <p key="s" data-panel="s">Your share of the fees would be swapped into a Stock Token you pick, such as NVDA, SPY or QQQ. This mode is proposed and not yet confirmed.</p>
      ) : (
        <p key="c" data-panel="c">Fees are reinvested, so each share is worth more when the pool earns more than it loses to price moves.</p>
      )}
    </aside>
  );
}
