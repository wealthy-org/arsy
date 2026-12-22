// One keeper pass. Simulates by default; add --send to broadcast. Run it from cron or a scheduler.
// Env: VAULT (required), KEEPER_KEY (required with --send), KEEPER_ADDRESS (dry run), RPC_URL (optional).
import { createPublicClient, createWalletClient, erc20Abi, http, isAddressEqual, zeroAddress, type Address } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { history } from "../src/lib/llama.ts";
import { POOLS } from "../src/lib/pools.ts";
import { CONFIG, decide, score } from "../src/lib/rotation.ts";
import { vaultAbi } from "../src/lib/vaultAbi.ts";

const USDG: Address = "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168";
const MIN_IDLE = 10_000000n; // do not spend gas to invest less than 10 USDG

const send = process.argv.includes("--send");
const vault = process.env.VAULT as Address | undefined;
if (!vault) throw new Error("Set VAULT to the vault address.");
const key = process.env.KEEPER_KEY as `0x${string}` | undefined;
if (send && !key) throw new Error("Set KEEPER_KEY to send transactions.");
const account = key ? privateKeyToAccount(key) : (process.env.KEEPER_ADDRESS as Address | undefined);

const transport = http(process.env.RPC_URL ?? "https://rpc.mainnet.chain.robinhood.com");
const client = createPublicClient({ transport });
const read = <T>(functionName: string) => client.readContract({ address: vault, abi: vaultAbi, functionName } as never) as Promise<T>;

const [active, tokenId, lastRotation, idle, supply] = await Promise.all([
  read<Address>("activePool"),
  read<bigint>("tokenId"),
  read<bigint>("lastRotation"),
  client.readContract({ address: USDG, abi: erc20Abi, functionName: "balanceOf", args: [vault] }),
  read<bigint>("totalSupply"),
]);

const { series } = await history();
const byId = (id: string) => POOLS.find((p) => p.id === id)!;
const best = series.reduce((m, s) => (score(s.history) > score(m.history) ? s : m));

async function plan(): Promise<[string, "invest" | "rotate" | "rebalance" | "harvest", Address[]] | null> {
  if (supply === 0n) return null;
  if (active === zeroAddress) return idle >= MIN_IDLE ? [`invest in ${byId(best.id).name}`, "invest", [byId(best.id).address]] : null;

  const pool = POOLS.find((p) => isAddressEqual(p.address, active));
  if (!pool) throw new Error(`Active pool ${active} is not in the keeper's list.`);
  if (tokenId !== 0n && !(await read<boolean>("inRange"))) return ["rebalance: price left the range", "rebalance", []];

  const days = (Date.now() / 1000 - Number(lastRotation)) / 86_400;
  const current = series.find((s) => s.id === pool.id)!;
  const d = decide(current, series, days, CONFIG);
  if (d.move) return [`rotate ${pool.name} to ${byId(d.target.id).name}`, "rotate", [byId(d.target.id).address]];
  if (idle >= MIN_IDLE) return [`invest idle funds in ${pool.name}`, "invest", [pool.address]];
  return tokenId !== 0n ? ["harvest fees", "harvest", []] : null;
}

const step = await plan();
if (!step) {
  console.log("Nothing to do.");
} else {
  const [label, functionName, args] = step;
  console.log(`${send ? "Sending" : "Dry run"}: ${label}`);
  const { request } = await client.simulateContract({ address: vault, abi: vaultAbi, functionName, args, account } as never);
  if (send) {
    const wallet = createWalletClient({ transport, account: privateKeyToAccount(key!) });
    // Leave headroom: the estimate can be short when the swap is first in its block.
    const gas = (await client.estimateContractGas({ address: vault, abi: vaultAbi, functionName, args, account } as never)) * 13n / 10n;
    const hash = await wallet.writeContract({ ...(request as object), gas, chain: null } as never);
    const receipt = await client.waitForTransactionReceipt({ hash });
    console.log(`${receipt.status}: ${hash}`);
    if (receipt.status !== "success") process.exitCode = 1;
  } else {
    console.log("Simulation passed. Add --send to broadcast.");
  }
}
