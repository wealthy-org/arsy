import { POOLS, type Pool } from "./pools.ts";

const TTL = 10 * 60_000;
const cache = new Map<string, { at: number; value: unknown }>();

// DefiLlama's pool list is larger than Next's fetch cache limit, so responses are cached in memory here.
async function get<T>(url: string): Promise<{ data: T; at: number }> {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < TTL) return { data: hit.value as T, at: hit.at };
  const request = () => fetch(url, { cache: "no-store", signal: AbortSignal.timeout(25_000) });
  // DefiLlama connections time out now and then, so try three times before giving up.
  const res = await request().catch(request).catch(request).catch((e) => {
    if (hit) return null;
    throw e;
  });
  if (!res) return { data: hit!.value as T, at: hit!.at };
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  const { data } = (await res.json()) as { data: T };
  const at = Date.now();
  cache.set(url, { at, value: data });
  return { data, at };
}

type LlamaPool = { pool: string; apy: number; apyMean30d: number | null; tvlUsd: number };

export async function livePools(): Promise<{ pools: Pool[]; updatedAt: number | null }> {
  try {
    const { data, at } = await get<LlamaPool[]>("https://yields.llama.fi/pools");
    const byId = new Map(data.map((p) => [p.pool, p]));
    const pools = POOLS.map((p) => {
      const m = byId.get(p.llama);
      if (!m) throw new Error(`${p.name} is missing from DefiLlama`);
      return { ...p, apy: m.apy, mean30d: m.apyMean30d ?? m.apy, tvl: m.tvlUsd };
    });
    return { pools, updatedAt: at };
  } catch (e) {
    console.error(e);
    return { pools: POOLS, updatedAt: null };
  }
}

/** Daily APY per pool, restricted to the dates that every pool has. */
export async function history() {
  const all = await Promise.all(
    POOLS.map(async (p) => {
      const { data } = await get<{ timestamp: string; apy: number }[]>(`https://yields.llama.fi/chart/${p.llama}`);
      return new Map(data.map((d) => [d.timestamp.slice(0, 10), d.apy]));
    }),
  );
  const dates = [...all[0].keys()].filter((d) => all.every((m) => m.has(d))).sort();
  return { dates, series: POOLS.map((p, i) => ({ id: p.id, fee: p.fee, history: dates.map((d) => all[i].get(d)!) })) };
}
