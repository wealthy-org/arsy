"use client";
import { useQuery } from "@tanstack/react-query";
import { useConnection, usePublicClient } from "wagmi";
import { robinhood, VAULT, VAULT_BLOCK } from "./chain";
import { vaultAbi } from "./vaultAbi";

export const ONE_SHARE = 10n ** 12n; // 6 USDG decimals plus the vault's offset of 6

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
      const events = logs
        .filter((l) => ["Rotated", "Rebalanced", "Harvested"].includes(l.eventName))
        .reverse();
      const mine = logs
        .filter((l) => (l.eventName === "Deposit" || l.eventName === "Withdraw") && !!address && (l.args as { owner?: string }).owner === address)
        .reverse();
      // The share price each depositor paid, oldest first. No indexer needed: the Deposit event carries both sides.
      const prices = await Promise.all(
        logs.filter((l) => l.eventName === "Deposit").slice(-60).map(async (l) => {
          const { assets, shares: minted } = l.args as { assets: bigint; shares: bigint };
          const block = await client!.getBlock({ blockNumber: l.blockNumber! });
          const time = new Date(Number(block.timestamp) * 1000).toISOString().slice(0, 16).replace("T", " ");
          return { time, price: (Number(assets) * 1e6) / Number(minted) };
        }),
      );
      return { prices, mine, totalAssets, sharePrice, activePool, tokenId, tickLower, tickUpper, inRange, shares, value, events };
    },
  });
}
