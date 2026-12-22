"use client";
import Link from "next/link";
import { useState } from "react";
import { LineChart } from "@/components/LineChart";
import { PoolIcons } from "@/components/PoolIcons";
import { VaultPanel } from "@/components/VaultPanel";
import { VAULT } from "@/lib/chain";
import { usePools, useRotation } from "@/lib/data";
import { byId, money, pct, usd } from "@/lib/format";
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

function Summary() {
  const vault = useVault();
  const liquidity = usePools().reduce((a, p) => a + p.tvl, 0);
  const rotation = useRotation();
  const top = rotation.data && ranked(rotation.data)[0];
  const wait = rotation.error ? "Could not be read" : "Reading";
  return (
    <dl className="summary">
      <div><dt>Today the rule picks</dt><dd>{top ? <><PoolIcons pool={byId(top.id)} /><Link href={`/app/pools/${top.id}`}>{byId(top.id).name}</Link></> : wait}</dd></div>
      <div><dt>Its fee APY, latest day, before price changes</dt><dd>{top ? pct(top.day) : wait}</dd></div>
      <div><dt>Liquidity in the whitelisted pools</dt><dd>{usd(liquidity)}</dd></div>
      <div><dt>Locked in the vault</dt><dd>{vault.data ? money(vault.data.totalAssets) : !VAULT ? "After launch" : vault.error ? "Could not be read" : "Reading"}</dd></div>
    </dl>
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
        <Summary />
      </PageHead>
      <div className="main-col">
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
