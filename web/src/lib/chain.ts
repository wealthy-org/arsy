import { defineChain } from "viem";
import { createConfig, http, injected } from "wagmi";

export const robinhood = defineChain({
  id: 4663,
  name: "Robinhood Chain",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: ["https://rpc.mainnet.chain.robinhood.com"] } },
  blockExplorers: { default: { name: "Blockscout", url: "https://robinhoodchain.blockscout.com" } },
});

export const USDG = "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168";

// Unset until a vault is deployed: the app then stays a read-only preview.
export const VAULT = process.env.NEXT_PUBLIC_VAULT as `0x${string}` | undefined;
export const VAULT_BLOCK = BigInt(process.env.NEXT_PUBLIC_VAULT_BLOCK ?? 0);

export const config = createConfig({
  chains: [robinhood],
  connectors: [injected()],
  transports: { [robinhood.id]: http(process.env.NEXT_PUBLIC_RPC) },
  ssr: true,
});
