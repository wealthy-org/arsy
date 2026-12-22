"use client";
import Link from "next/link";
import { useState } from "react";
import { LineChart } from "@/components/LineChart";
import { PoolIcons } from "@/components/PoolIcons";
import { VaultPanel } from "@/components/VaultPanel";
import { VAULT } from "@/lib/chain";
import { byId, pct } from "@/lib/format";
import { useVault } from "@/lib/useVault";
import { PageHead, ranked, WithRotation } from "./parts";
import { RotationTab, StatsTab } from "./VaultTabs";

const CHARTS = [["price", "Share price"], ["tvl", "TVL"], ["replay", "Simulation"]] as const;
const TABS = [["rotation", "Active pool and rotation log"], ["stats", "Stats and buyback"]] as const;

function Replay() {
  const [compare, setCompare] = useState(false);
  return (
    <WithRotation>
      {(data) => {
        const best = data.hold.reduce((m, h) => (h.total > m.total ? h : m));
        const worst = data.hold.reduce((m, h) => (h.total < m.total ? h : m));
        return (
          <>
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
          </>
        );
      }}
    </WithRotation>
  );
}

export function VaultView({ tab: first }: { tab: "rotation" | "stats" }) {
  const [tab, setTab] = useState(first);
  const [chart, setChart] = useState<(typeof CHARTS)[number][0]>(VAULT ? "price" : "replay");
  const vault = useVault();
  const history = vault.data?.history ?? [];

  return (
    <div className="split">
      <PageHead title="ARSY USDG vault">
        <span className="tag">{VAULT ? "Not audited" : "Preview"}</span>
      </PageHead>
      <div className="main-col">
        <WithRotation>
          {(data) => {
            const top = ranked(data)[0];
            return (
              <div className="hero-stat">
                <p>Today the rule picks <PoolIcons pool={byId(top.id)} /><Link href={`/app/pools/${top.id}`}>{byId(top.id).name}</Link></p>
                <strong>{pct(top.day)}</strong>
                <span>fee APY on the latest day, before price changes</span>
              </div>
            );
          }}
        </WithRotation>
        <section>
          <div className="seg" role="group" aria-label="Chart">
            {CHARTS.map(([id, label]) => <button key={id} aria-pressed={chart === id} onClick={() => setChart(id)}>{label}</button>)}
          </div>
          {chart === "replay" ? <Replay /> : history.length < 2 ? (
            <p className="empty">{!VAULT ? "This chart starts when the vault is live and has its first deposit." : vault.error ? "The vault could not be read." : vault.isPending ? "Reading the vault." : "This chart starts with the first deposit."}</p>
          ) : (
            <>
              <LineChart
                title={chart === "price" ? "USDG per vault share" : "Total value locked in USDG"}
                zoom={chart === "price"} digits={chart === "price" ? 6 : 2} unit="" dates={history.map((h) => h.time)}
                lines={[{ label: chart === "price" ? "USDG per share" : "USDG locked", color: "#1F7A55", values: history.map((h) => (chart === "price" ? h.price : h.tvl)) }]}
              />
              <p className="muted">Points are deposits and withdrawals, ending with the value now.</p>
            </>
          )}
        </section>
        <section>
          <div className="tabs-bar" role="tablist" aria-label="Vault details">
            {TABS.map(([id, label]) => (
              <button key={id} role="tab" id={`tab-${id}`} aria-selected={tab === id} aria-controls="tab-panel" onClick={() => { setTab(id); remember(id); }}>{label}</button>
            ))}
          </div>
          <div id="tab-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
            {tab === "rotation" ? <RotationTab /> : <StatsTab />}
          </div>
        </section>
      </div>
      <VaultPanel />
    </div>
  );
}

/** Keeps the open tab in the address, so it survives a reload and can be linked. */
const remember = (tab: string) => window.history.replaceState(null, "", tab === "stats" ? "/app?tab=stats" : "/app");
