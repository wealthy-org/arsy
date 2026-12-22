"use client";
import { useQuery } from "@tanstack/react-query";
import { POOLS, type Pool } from "./pools";

export type Rotation = {
  dates: string[]; total: number; days: number;
  apy: Record<string, number[]>;
  curves: { rotation: number[]; best: number[]; worst: number[] };
  config: { horizonDays: number; marginPct: number; cooldownDays: number };
  scores: { id: string; day: number; score: number }[];
  hold: { id: string; total: number }[];
  moves: { date: string; from: string; to: string; cost: number }[];
};
export type Chain = { spot: number; twap: number; oracle: number; deviationPct: number; oracleAgeMin: number };

async function json<T>(url: string): Promise<T> {
  const res = await fetch(url);
  const body = await res.json();
  if (!res.ok) throw new Error(body.error);
  return body;
}

export function useRotation() {
  return useQuery({ queryKey: ["rotation"], queryFn: () => json<Rotation>("/api/rotation") });
}

/** Live pool figures, falling back to the dated snapshot until they arrive. */
export function usePools(): Pool[] {
  const live = useQuery({ queryKey: ["pools"], queryFn: () => json<{ pools: Pool[] }>("/api/pools") });
  return live.data?.pools ?? POOLS;
}

export function usePrices(id: string) {
  return useQuery({ queryKey: ["onchain", id], queryFn: () => json<Chain>(`/api/onchain?pool=${id}`), refetchInterval: 30_000 });
}
