"use client";
import { LineChart } from "@/components/LineChart";
import { PoolIcons } from "@/components/PoolIcons";
import { VAULT } from "@/lib/chain";
import { byId, explorer, money, pct } from "@/lib/format";
import { useVault } from "@/lib/useVault";
import { EventList, PageHead, WithRotation } from "./parts";

export function ActivityView() {
  const vault = useVault();
  const v = vault.data;
  const sum = (k: "usdgFees" | "usdgToTreasury") =>
    v?.events.reduce((a, e) => a + (e.eventName === "Harvested" ? (e.args[k] ?? 0n) : 0n), 0n) ?? 0n;
  const pending = !VAULT ? "After launch" : vault.error ? "Could not be read" : "Reading";
  return (
    <>
      <PageHead title="Activity"><p>Vault figures, buybacks and every move.</p></PageHead>
      <section>
        <h2>Vault</h2>
        <dl className="rows">
          <div><dt>Total value locked</dt><dd>{v ? money(v.totalAssets) : pending}</dd></div>
          <div><dt>Share price</dt><dd>{v ? money(v.sharePrice, 6) : pending}</dd></div>
          <div><dt>LP fees harvested, USDG side</dt><dd>{v ? money(sum("usdgFees"), 6) : pending}</dd></div>
          <div><dt>Kept for depositors, USDG side</dt><dd>{v ? money(sum("usdgFees") - sum("usdgToTreasury"), 6) : pending}</dd></div>
        </dl>
        <h3>Share price at each deposit</h3>
        {!v || v.prices.length < 2 ? <p className="empty">{VAULT ? "The chart starts after the second deposit." : "The chart starts once the vault is live and has two deposits."}</p> : (
          <LineChart title="USDG paid per vault share at each deposit" zoom digits={6} unit="" dates={v.prices.map((p) => p.time)}
            lines={[{ label: "USDG per share", color: "#1F7A55", values: v.prices.map((p) => p.price) }]} />
        )}
        {VAULT && <p className="next"><a href={explorer("address", VAULT)} target="_blank" rel="noopener">Vault contract on the explorer</a></p>}
      </section>
      <section>
        <h2>Onchain history</h2>
        {vault.error && <p className="error" role="alert">The vault could not be read. <button className="text" onClick={() => vault.refetch()}>Try again</button></p>}
        <EventList events={vault.data?.events ?? []} empty="No rotations, rebalances or harvests yet. Each one is listed here with a link to its transaction." />
      </section>
      <section>
        <h2>Moves in the replay</h2>
        <WithRotation>
          {(data) => (
            <>
              <p className="muted">Simulated. The rule moves when the gain over {data.config.horizonDays} days beats the swap cost by {data.config.marginPct}%, at most once every {data.config.cooldownDays} days.</p>
              {data.moves.length === 0 ? <p className="empty">No pool cleared the threshold in this window.</p> : (
                <ol className="log">
                  {[...data.moves].reverse().map((m) => (
                    <li key={m.date}>
                      <time dateTime={m.date}>{m.date}</time>
                      <span><PoolIcons pool={byId(m.from)} />{byId(m.from).name} to <PoolIcons pool={byId(m.to)} /><strong>{byId(m.to).name}</strong></span>
                      <span>Swap cost {pct(m.cost)}</span>
                    </li>
                  ))}
                </ol>
              )}
            </>
          )}
        </WithRotation>
      </section>
      <section>
        <h2>$ARSY buyback and burn</h2>
        <dl className="rows">
          <div><dt>Total $ARSY bought back</dt><dd>None yet</dd></div>
          <div><dt>Total $ARSY burned</dt><dd>None yet</dd></div>
        </dl>
        <p className="empty">No buybacks yet. The team runs them manually, and each recorded one will be listed here.</p>
      </section>
    </>
  );
}
