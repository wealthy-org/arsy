"use client";
import Link from "next/link";
import { isAddressEqual } from "viem";
import { LineChart } from "@/components/LineChart";
import { PoolIcons } from "@/components/PoolIcons";
import { usePools, usePrices } from "@/lib/data";
import { byId, explorer, pct, price, tickPrice, usd, week } from "@/lib/format";
import { useVault } from "@/lib/useVault";
import { PageHead, ranked, WithRotation } from "./parts";

export function PoolView({ id }: { id: string }) {
  const pool = usePools().find((p) => p.id === id) ?? byId(id);
  const chain = usePrices(id);
  const v = useVault().data;
  const held = !!v && v.tokenId > 0n && isAddressEqual(v.activePool, pool.address);
  const range = held ? [tickPrice(v.tickLower, pool), tickPrice(v.tickUpper, pool)].sort((a, b) => a - b) : null;

  return (
    <>
      <PageHead title={<><PoolIcons pool={pool} />{pool.name}</>}>
        <p><Link href="/app/pools">All pools</Link> · <a href={explorer("address", pool.address)} target="_blank" rel="noopener">Pool contract on the explorer</a></p>
      </PageHead>
      <WithRotation>
        {(data) => {
          const list = ranked(data);
          const at = list.findIndex((s) => s.id === id);
          return (
            <>
              <dl className="headline">
                <div><dt>Rank by score</dt><dd>{at + 1} of {list.length}</dd></div>
                <div><dt>Latest day fee APY</dt><dd>{pct(list[at].day)}</dd></div>
                <div><dt>Pool TVL</dt><dd>{usd(pool.tvl)}</dd></div>
              </dl>
              <div className="two">
                <section>
                  <h2>Fee rates</h2>
                  <dl className="rows">
                    <div><dt>7-day mean APY</dt><dd>{pct(week(data.apy[id]))}</dd></div>
                    <div><dt>30-day mean APY</dt><dd>{pct(pool.mean30d)}</dd></div>
                    <div><dt>Rotation score</dt><dd>{pct(list[at].score)}</dd></div>
                    <div><dt>Swap fee tier</dt><dd>{pool.fee}%</dd></div>
                  </dl>
                  <h2>Vault position</h2>
                  <dl className="rows">
                    <div><dt>Price range</dt><dd>{range ? `${price(range[0])} to ${price(range[1])}` : "No position here"}</dd></div>
                    <div><dt>In range</dt><dd>{held ? (v.inRange ? "Yes" : "No") : "No position here"}</dd></div>
                  </dl>
                </section>
                <section>
                  <h2>Price check, read from the chain</h2>
                  {chain.isPending ? <p role="status" className="skeleton">Reading the pool and the price feed.</p> : chain.error ? (
                    <p role="alert" className="error">{chain.error.message} <button className="text" onClick={() => chain.refetch()}>Try again</button></p>
                  ) : (
                    <>
                      <dl className="rows">
                        <div><dt>Pool price</dt><dd>{price(chain.data.spot)}</dd></div>
                        <div><dt>30-minute average</dt><dd>{price(chain.data.twap)}</dd></div>
                        <div><dt>Chainlink price</dt><dd>{price(chain.data.oracle)}</dd></div>
                        <div><dt>Pool vs Chainlink</dt><dd>{pct(chain.data.deviationPct)}</dd></div>
                      </dl>
                      <p className="muted">Chainlink updated {chain.data.oracleAgeMin} minutes ago. The vault contract refuses to trade when these prices drift far apart.</p>
                    </>
                  )}
                </section>
              </div>
              <section>
                <h2>Daily fee APY</h2>
                <LineChart title={`Daily fee APY of ${pool.name}`} dates={data.dates} unit="%" lines={[{ label: "Fee APY", color: "#1F7A55", values: data.apy[id] }]} />
              </section>
            </>
          );
        }}
      </WithRotation>
    </>
  );
}
