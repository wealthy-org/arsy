"use client";
import Link from "next/link";
import { useState } from "react";
import { LineChart } from "@/components/LineChart";
import { PoolIcons } from "@/components/PoolIcons";
import { VaultPanel } from "@/components/VaultPanel";
import { VAULT } from "@/lib/chain";
import { byId, pct } from "@/lib/format";
import { PageHead, ranked, WithRotation } from "./parts";

export function VaultView() {
  const [compare, setCompare] = useState(false);
  return (
    <div className="split">
      <PageHead title="ARSY USDG vault">
        <span className="tag">{VAULT ? "Not audited" : "Preview"}</span>
      </PageHead>
      <div className="main-col">
        <WithRotation>
          {(data) => {
            const top = ranked(data)[0];
            const best = data.hold.reduce((m, h) => (h.total > m.total ? h : m));
            const worst = data.hold.reduce((m, h) => (h.total < m.total ? h : m));
            return (
              <>
                <div className="hero-stat">
                  <p>Today the rule picks <PoolIcons pool={byId(top.id)} /><Link href={`/app/pools/${top.id}`}>{byId(top.id).name}</Link></p>
                  <strong>{pct(top.day)}</strong>
                  <span>fee APY on the latest day, before price changes</span>
                </div>
                <section>
                  <h2>{pct(data.total)} earned in a {data.days}-day replay</h2>
                  <LineChart
                    title="Cumulative fee yield in the replay"
                    dates={data.dates} unit="%"
                    lines={[
                      { label: "With rotation", color: "#1F7A55", values: data.curves.rotation },
                      ...(compare ? [
                        { label: `Hold ${byId(best.id).name}`, color: "#4C6FB0", values: data.curves.best },
                        { label: `Hold ${byId(worst.id).name}`, color: "#C0651C", values: data.curves.worst },
                      ] : []),
                    ]}
                  />
                  <label className="check"><input type="checkbox" checked={compare} onChange={(e) => setCompare(e.target.checked)} /> Compare with staying in one pool</label>
                  <p className="muted">Simulated fees only, without price loss or gas. Staying in the best pool, known only afterwards, earned {pct(best.total)}.</p>
                </section>
                <p className="next"><Link href="/app/pools">Compare all pools</Link></p>
              </>
            );
          }}
        </WithRotation>
      </div>
      <VaultPanel />
    </div>
  );
}
