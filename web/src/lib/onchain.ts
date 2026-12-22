import { createPublicClient, formatUnits, http, parseAbi } from "viem";
import { robinhood, USDG } from "./chain";
import type { Pool } from "./pools";

const client = createPublicClient({ chain: robinhood, transport: http(undefined, { timeout: 15_000 }) });

const poolAbi = parseAbi([
  "function slot0() view returns (uint160,int24,uint16,uint16,uint16,uint8,bool)",
  "function token0() view returns (address)",
  "function observe(uint32[]) view returns (int56[],uint160[])",
]);
const feedAbi = parseAbi([
  "function decimals() view returns (uint8)",
  "function latestRoundData() view returns (uint80,int256,uint256,uint256,uint80)",
]);

// Chainlink proxies from the Robinhood Chain feed directory.
const FEEDS: Record<string, `0x${string}`> = {
  ANT: "0x2CE18e8D24018b6d25FD8d920FB4A9915f3a233f",
  CRCL: "0x6652eDf64bA3731C4F2D3ce821A0Fb1f1f6b482a",
  MU: "0x425EEFdCf05ed6526C3cE61Af99429A228a6d596",
  SPCX: "0xB265810950ba6c5C0Ff821c9963014a56fD8Bffb",
  NVDA: "0x379EC4f7C378F34a1B47E4F3cbeBCbAC3E8E9F15",
};

export async function poolState(pool: Pool) {
  const address = pool.address;
  const feed = FEEDS[pool.ticker];
  const [slot0, token0, observed, decimals, round] = await Promise.all([
    client.readContract({ address, abi: poolAbi, functionName: "slot0" }),
    client.readContract({ address, abi: poolAbi, functionName: "token0" }),
    client.readContract({ address, abi: poolAbi, functionName: "observe", args: [[1800, 0]] }),
    client.readContract({ address: feed, abi: feedAbi, functionName: "decimals" }),
    client.readContract({ address: feed, abi: feedAbi, functionName: "latestRoundData" }),
  ]);
  // USDG has 6 decimals and every Stock Token has 18.
  const price = (tick: number) => (token0.toLowerCase() === USDG.toLowerCase() ? 1e12 / 1.0001 ** tick : 1.0001 ** tick * 1e12);
  const spot = price(slot0[1]);
  const oracle = Number(formatUnits(round[1], decimals));
  return {
    spot,
    twap: price(Number(observed[0][1] - observed[0][0]) / 1800),
    oracle,
    deviationPct: ((spot - oracle) / oracle) * 100,
    oracleAgeMin: Math.round((Date.now() / 1000 - Number(round[3])) / 60),
  };
}
