"use client";
import { usePools } from "@/lib/data";
import { usd } from "@/lib/format";
import { PageHead, PoolList, WithRotation } from "./parts";

export function PoolsView() {
  const pools = usePools();
  return (
    <>
      <PageHead title="Pools">
        <p>The {pools.length} pools the vault may hold, {usd(pools.reduce((a, p) => a + p.tvl, 0))} of liquidity in total. The score blends the latest day with the 7-day mean.</p>
      </PageHead>
      <WithRotation>{(data) => <PoolList data={data} />}</WithRotation>
    </>
  );
}
