"use client";
import Link from "next/link";
import { PoolIcons } from "@/components/PoolIcons";
import type { Rotation } from "@/lib/data";
import { useRotation } from "@/lib/data";
import { byId, explorer, pct, week } from "@/lib/format";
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
  const list = ranked(data);
  return (
    <ul className="pools">
      <li className="cols" aria-hidden="true"><span>Pool</span><span>Latest day</span><span>7-day mean</span><span>Score</span></li>
      {list.map((s, i) => (
        <li key={s.id}>
          <Link href={`/app/pools/${s.id}`} aria-label={`${byId(s.id).name}, latest day APY ${pct(s.day)}, 7-day mean ${pct(week(data.apy[s.id]))}, score ${pct(s.score)}`}>
            <span><PoolIcons pool={byId(s.id)} /><strong>{byId(s.id).name}</strong>{i === 0 && <em>Top score</em>}</span>
            <span>{pct(s.day)}</span>
            <span>{pct(week(data.apy[s.id]))}</span>
            <span>{pct(s.score)}</span>
            <i style={{ width: `${Math.max(0, (s.score / list[0].score) * 100)}%` }} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export type VaultEvent = NonNullable<ReturnType<typeof useVault>["data"]>["events"][number];

export function EventList({ events, empty }: { events: VaultEvent[]; empty: string }) {
  if (!events.length) return <p className="empty">{empty}</p>;
  return (
    <ol className="log">
      {events.map((e) => (
        <li key={`${e.transactionHash}-${e.logIndex}`}>
          <span>Block {e.blockNumber.toString()}</span>
          <span><strong>{e.eventName}</strong></span>
          <a href={explorer("tx", e.transactionHash)} target="_blank" rel="noopener">View transaction</a>
        </li>
      ))}
    </ol>
  );
}
