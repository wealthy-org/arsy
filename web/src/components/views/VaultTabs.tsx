"use client";
import { formatUnits } from "viem";
import { PoolIcons } from "@/components/PoolIcons";
import { VAULT } from "@/lib/chain";
import { byId, explorer, money, pct, price, tickPrice } from "@/lib/format";
import { useVault } from "@/lib/useVault";
import { EventList, poolAt, PoolList, WithRotation } from "./parts";

export function RotationTab() {
  const vault = useVault();
  const v = vault.data;
  const pool = v && v.tokenId > 0n ? poolAt(v.activePool) : undefined;
  const range = pool ? [tickPrice(v!.tickLower, pool), tickPrice(v!.tickUpper, pool)].sort((a, b) => a - b) : null;
  const none = !VAULT ? "After launch" : vault.error ? "Could not be read" : !v ? "Reading" : "No position yet";
  return (
    <>
      <h2>Active pool</h2>
      <dl className="rows">
        <div><dt>Pool</dt><dd>{pool ? <><PoolIcons pool={pool} />{pool.name}</> : none}</dd></div>
        <div><dt>Price range</dt><dd>{range ? `${price(range[0])} to ${price(range[1])}` : none}</dd></div>
        <div><dt>In range</dt><dd>{pool ? (v!.inRange ? "Yes" : "No") : none}</dd></div>
      </dl>

      <History />

      <h2>Whitelisted pools</h2>
      <p className="muted">The score blends the latest day with the 7-day mean.</p>
      <WithRotation>{(data) => <PoolList data={data} />}</WithRotation>

    </>
  );
}

export function History() {
  const vault = useVault();
  return (
    <>
      <h2>Rotations, rebalances and harvests</h2>
      {vault.error && <p className="error" role="alert">The vault could not be read. <button className="text" onClick={() => vault.refetch()}>Try again</button></p>}
      <EventList events={vault.data?.events ?? []} empty="None yet. Each one is listed here with a link to its transaction." />
    </>
  );
}

export function Moves() {
  return (
    <>
      <h2>Moves in the simulation</h2>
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
    </>
  );
}

export function StatsTab() {
  const vault = useVault();
  const v = vault.data;
  const pending = !VAULT ? "After launch" : vault.error ? "Could not be read" : "Reading";

  // Fees arrive in USDG and in the pool's Stock Token, so each token is totalled on its own.
  const fees = new Map<string, { decimals: number; total: bigint; treasury: bigint }>([["USDG", { decimals: 6, total: 0n, treasury: 0n }]]);
  const add = (token: string, decimals: number, total = 0n, treasury = 0n) => {
    const row = fees.get(token) ?? { decimals, total: 0n, treasury: 0n };
    fees.set(token, { decimals, total: row.total + total, treasury: row.treasury + treasury });
  };
  for (const e of v?.events ?? []) {
    if (e.eventName !== "Harvested") continue;
    const a = e.args as { pool: `0x${string}`; usdgFees: bigint; stockFees: bigint; usdgToTreasury: bigint; stockToTreasury: bigint };
    add("USDG", 6, a.usdgFees, a.usdgToTreasury);
    add(poolAt(a.pool)?.ticker ?? "Stock Token", 18, a.stockFees, a.stockToTreasury);
  }
  const list = (pick: (r: { total: bigint; treasury: bigint }) => bigint) =>
    [...fees].map(([token, r]) => `${Number(formatUnits(pick(r), r.decimals)).toLocaleString("en-US", { maximumFractionDigits: 6 })} ${token}`).join(" + ");

  return (
    <>
      <h2>Vault</h2>
      <dl className="rows">
        <div><dt>Total value locked</dt><dd>{v ? money(v.totalAssets) : pending}</dd></div>
        <div><dt>Share price</dt><dd>{v ? money(v.sharePrice, 6) : pending}</dd></div>
        <div><dt>LP fees harvested</dt><dd>{v ? list((r) => r.total) : pending}</dd></div>
        <div><dt>Distributed to depositors</dt><dd>{v ? list((r) => r.total - r.treasury) : pending}</dd></div>
      </dl>
      {VAULT && <p className="next"><a href={explorer("address", VAULT)} target="_blank" rel="noopener">Vault contract on the explorer</a></p>}

      <Buyback />
    </>
  );
}

export function Buyback() {
  return (
    <>
      <h2>$ARSY buyback and burn</h2>
      <dl className="rows">
        <div><dt>Total $ARSY bought back</dt><dd>None yet</dd></div>
        <div><dt>Total $ARSY burned</dt><dd>None yet</dd></div>
      </dl>
      <p className="empty">No buybacks yet. The team runs them manually, and each recorded one will be listed here with its transaction.</p>
    </>
  );
}
