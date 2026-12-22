"use client";
import { useQuery } from "@tanstack/react-query";
import { useConnection, usePublicClient } from "wagmi";
import { robinhood, VAULT, VAULT_BLOCK } from "./chain";
import { vaultAbi } from "./vaultAbi";

export const ONE_SHARE = 10n ** 12n; // 6 USDG decimals plus the vault's offset of 6

const stamps = new Map<bigint, string>();
const stamp = (seconds: number) => new Date(seconds * 1000).toISOString().slice(0, 16).replace("T", " ");

/** Everything the app shows about a deployed vault, refreshed every 15 seconds. */
export function useVault() {
  const { address } = useConnection();
  const client = usePublicClient({ chainId: robinhood.id });
  return useQuery({
    queryKey: ["vault", address ?? null],
    enabled: !!VAULT && !!client,
    refetchInterval: 15_000,
    queryFn: async () => {
      const vault = { address: VAULT!, abi: vaultAbi } as const;
      const [totalAssets, sharePrice, activePool, tokenId, tickLower, tickUpper, inRange, logs] = await Promise.all([
        client!.readContract({ ...vault, functionName: "totalAssets" }),
        client!.readContract({ ...vault, functionName: "convertToAssets", args: [ONE_SHARE] }),
        client!.readContract({ ...vault, functionName: "activePool" }),
        client!.readContract({ ...vault, functionName: "tokenId" }),
        client!.readContract({ ...vault, functionName: "tickLower" }),
        client!.readContract({ ...vault, functionName: "tickUpper" }),
        client!.readContract({ ...vault, functionName: "inRange" }),
        client!.getContractEvents({ ...vault, fromBlock: VAULT_BLOCK }),
      ]);
      const shares = address ? await client!.readContract({ ...vault, functionName: "balanceOf", args: [address] }) : 0n;
      const value = shares ? await client!.readContract({ ...vault, functionName: "previewRedeem", args: [shares] }) : 0n;
      const wanted = logs.filter((l) => ["Rotated", "Rebalanced", "Harvested", "Deposit", "Withdraw"].includes(l.eventName));
      const recent = wanted.slice(-120);
      await Promise.all(recent.map(async (l) => {
        if (stamps.has(l.blockNumber!)) return;
        const block = await client!.getBlock({ blockNumber: l.blockNumber! });
        stamps.set(l.blockNumber!, stamp(Number(block.timestamp)));
      }));
      const timed = wanted.map((l) => ({ ...l, time: stamps.get(l.blockNumber!) }));
      const events = timed.filter((l) => l.eventName !== "Deposit" && l.eventName !== "Withdraw").reverse();
      const mine = timed
        .filter((l) => (l.eventName === "Deposit" || l.eventName === "Withdraw") && !!address && (l.args as { owner?: string }).owner === address)
        .reverse();

      // Every exit emits Withdraw, so the share supply follows from the events. A deposit also gives the price paid.
      let supply = 0n;
      let last = 1;
      const history: { time: string; price: number; tvl: number }[] = [];
      for (const l of timed) {
        if (l.eventName !== "Deposit" && l.eventName !== "Withdraw") continue;
        const { assets, shares: moved } = l.args as { assets: bigint; shares: bigint };
        if (l.eventName === "Deposit") {
          supply += moved;
          last = (Number(assets) * 1e6) / Number(moved);
        } else supply -= moved;
        if (l.time) history.push({ time: l.time, price: last, tvl: (Number(supply) / 1e12) * last });
      }
      if (history.length) history.push({ time: stamp(Date.now() / 1000), price: Number(sharePrice) / 1e6, tvl: Number(totalAssets) / 1e6 });
      return { history: history.slice(-61), mine, totalAssets, sharePrice, activePool, tokenId, tickLower, tickUpper, inRange, shares, value, events };
    },
  });
}
