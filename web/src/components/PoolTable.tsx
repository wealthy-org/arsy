import type { Pool } from "@/lib/pools";
import { PoolIcons } from "@/components/PoolIcons";

const usd = (n: number) => (n >= 1e6 ? `$${(n / 1e6).toFixed(2)}M` : `$${Math.round(n / 1e3)}K`);

export function PoolTable({ pools }: { pools: Pool[] }) {
  const top = Math.max(...pools.map((p) => p.apy));
  return (
    <table>
      <thead>
        <tr><th scope="col">Pool on Uniswap V3</th><th scope="col">Fee APY</th><th scope="col">30-day mean</th><th scope="col">TVL</th><th scope="col">Contract</th></tr>
      </thead>
      <tbody>
        {pools.map((p, i) => (
          <tr key={p.id} className={p.apy === top ? "lead-row" : undefined} style={{ "--i": i } as React.CSSProperties}>
            <td data-l="Pool"><PoolIcons pool={p} />{p.name}</td>
            <td data-l="Fee APY" style={{ "--bar": `${(p.apy / top) * 100}%` } as React.CSSProperties}>{p.apy.toFixed(2)}%</td>
            <td data-l="30-day mean">{p.mean30d.toFixed(2)}%</td>
            <td data-l="TVL">{usd(p.tvl)}</td>
            <td data-l="Contract">
              <a href={`https://robinhoodchain.blockscout.com/address/${p.address}`} target="_blank" rel="noopener" aria-label={`${p.name} contract on the block explorer`}>
                {p.address.slice(0, 6)}…{p.address.slice(-4)}
              </a>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
