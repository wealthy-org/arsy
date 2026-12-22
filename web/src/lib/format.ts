import { formatUnits } from "viem";
import { POOLS, type Pool } from "./pools";

export const byId = (id: string) => POOLS.find((p) => p.id === id)!;
export const pct = (n: number) => `${n.toFixed(2)}%`;
export const usd = (n: number) => (n >= 1e6 ? `$${(n / 1e6).toFixed(2)}M` : `$${Math.round(n / 1e3)}K`);
export const price = (n: number) => `$${n.toFixed(2)}`;
export const amount = (v: bigint, decimals: number, digits = 2) =>
  Number(formatUnits(v, decimals)).toLocaleString("en-US", { maximumFractionDigits: digits });
export const money = (v: bigint, digits = 2) => `${amount(v, 6, digits)} USDG`;
export const week = (s: number[]) => s.slice(-7).reduce((a, v) => a + v, 0) / Math.min(s.length, 7);
/** USDG per whole Stock Token at a tick. The stock is token0 unless the pool is listed USDG first. */
export const tickPrice = (tick: number, pool: Pool) => (pool.symbol.startsWith("USDG") ? 1e12 / 1.0001 ** tick : 1.0001 ** tick * 1e12);
export const explorer = (kind: "address" | "tx", id: string) => `https://robinhoodchain.blockscout.com/${kind}/${id}`;
