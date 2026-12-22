"use client";
import Link from "next/link";
import { isAddressEqual, type Address } from "viem";
import { PoolIcons } from "@/components/PoolIcons";
import type { Rotation } from "@/lib/data";
import { usePools, useRotation } from "@/lib/data";
import { byId, explorer, pct, usd, week } from "@/lib/format";
import { POOLS } from "@/lib/pools";
import type { useVault } from "@/lib/useVault";

export function PageHead({ title, children }: { title: React.ReactNode; children?: React.ReactNode }) {
  return <div className="page-head"><h1>{title}</h1>{children}</div>;
}

/** Loading and error states shared by every view that needs pool history. */
export function WithRotation({ children }: { children: (data: Rotation) => React.ReactNode }) {
  const q = useRotation();
  if (q.isPending) return <p role="status" className="skeleton">Loading pool history from DefiLlama.</p>;
  if (q.error) return <p role="alert" className="error">{q.error.message} <button className="text" onClick={() => q.refetch()}>Try again</button></p>;
  return <>{children(q.data)}</>;
}

export const ranked = (data: Rotation) => [...data.scores].sort((a, b) => b.score - a.score);

export function PoolList({ data }: { data: Rotation }) {
  const live = usePools();
  const list = ranked(data);
  return (
    <ul className="pools">
      <li className="cols" aria-hidden="true"><span>Pool</span><span>Latest day</span><span>7-day mean</span><span>Pool size</span><span>Score</span></li>
      {list.map((s, i) => (
        <li key={s.id}>
          <Link href={`/app/pools/${s.id}`} aria-label={`${byId(s.id).name}, latest day APY ${pct(s.day)}, 7-day mean ${pct(week(data.apy[s.id]))}, score ${pct(s.score)}`}>
            <span><PoolIcons pool={byId(s.id)} /><strong>{byId(s.id).name}</strong>{i === 0 && <em>Top score</em>}</span>
            <span>{pct(s.day)}</span>
            <span>{pct(week(data.apy[s.id]))}</span>
            <span>{usd((live.find((p) => p.id === s.id) ?? byId(s.id)).tvl)}</span>
            <span>{pct(s.score)}</span>
            <i style={{ width: `${Math.max(0, (s.score / list[0].score) * 100)}%` }} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

type VaultData = NonNullable<ReturnType<typeof useVault>["data"]>;
export type VaultEvent = VaultData["events"][number] | VaultData["mine"][number];

export const poolAt = (address?: Address) => POOLS.find((p) => !!address && isAddressEqual(p.address, address));

function PoolName({ at }: { at?: Address }) {
  const pool = poolAt(at);
  return pool ? <><PoolIcons pool={pool} />{pool.name}</> : <>unknown pool</>;
}

export function EventList({ events, empty }: { events: VaultEvent[]; empty: string }) {
  if (!events.length) return <p className="empty">{empty}</p>;
  return (
    <ol className="log">
      {events.map((e) => {
        const args = e.args as { fromPool?: Address; toPool?: Address; pool?: Address };
        return (
          <li key={`${e.transactionHash}-${e.logIndex}`}>
            <span>{e.time ?? `Block ${e.blockNumber}`}</span>
            <span>
              <strong>{e.eventName}</strong>{" "}
              {e.eventName === "Rotated" ? <>from <PoolName at={args.fromPool} /> to <PoolName at={args.toPool} /></>
                : args.pool ? <>in <PoolName at={args.pool} /></> : null}
            </span>
            <a href={explorer("tx", e.transactionHash)} target="_blank" rel="noopener">View transaction</a>
          </li>
        );
      })}
    </ol>
  );
}
