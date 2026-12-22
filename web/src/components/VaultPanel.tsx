"use client";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { BaseError, ContractFunctionRevertedError, erc20Abi, formatUnits, parseUnits } from "viem";
import { useConnect, useConnection, useConnectors, usePublicClient, useReadContract, useSwitchChain, useWriteContract } from "wagmi";
import { robinhood, USDG, VAULT } from "@/lib/chain";
import { useVault } from "@/lib/useVault";
import { vaultAbi } from "@/lib/vaultAbi";

const REASONS: Record<string, string> = {
  PriceOffTwap: "The pool price is moving fast. Try again in a few minutes.",
  PriceOffOracle: "The pool and Chainlink prices disagree. Try again later.",
  StaleOracle: "The stock price feed is not updating, for example on a weekend. Deposits resume when it does.",
  ERC4626ExceededMaxDeposit: "This wallet cannot deposit that amount: check the allowlist and the deposit cap.",
  MinAssets: "You would receive less than the allowed minimum. Try a smaller amount.",
};

function explain(e: unknown) {
  if (!(e instanceof BaseError)) return "The transaction failed.";
  const revert = e.walk((x) => x instanceof ContractFunctionRevertedError);
  const name = revert instanceof ContractFunctionRevertedError ? revert.data?.errorName : undefined;
  return (name && REASONS[name]) || e.shortMessage;
}

export function VaultPanel() {
  const { address, chainId, connector } = useConnection();
  const [injected] = useConnectors();
  const connect = useConnect();
  const switchChain = useSwitchChain();
  const [amount, setAmount] = useState("");
  const [side, setSide] = useState<"Deposit" | "Withdraw">("Deposit");
  const [stock, setStock] = useState(false);
  const [target, setTarget] = useState("NVDA");
  const balance = useReadContract({
    address: USDG, abi: erc20Abi, functionName: "balanceOf", chainId: robinhood.id,
    args: address && [address], query: { enabled: !!address },
  });

  const client = usePublicClient({ chainId: robinhood.id });
  const write = useWriteContract();
  const queries = useQueryClient();
  const vault = useVault();
  const allowance = useReadContract({
    address: USDG, abi: erc20Abi, functionName: "allowance", chainId: robinhood.id,
    args: address && VAULT && [address, VAULT], query: { enabled: !!address && !!VAULT },
  });
  const [busy, setBusy] = useState(false);
  const typed = amount && amount !== "." ? parseUnits(amount, side === "Deposit" ? 6 : 12) : 0n;
  const quote = useReadContract({
    address: VAULT, abi: vaultAbi, functionName: side === "Deposit" ? "previewDeposit" : "previewRedeem", args: [typed],
    chainId: robinhood.id, query: { enabled: !!VAULT && typed > 0n },
  });
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  const held = balance.data === undefined ? null : Number(formatUnits(balance.data, 6));
  const error = connect.error ?? switchChain.error;

  const deposit = side === "Deposit";
  const decimals = deposit ? 6 : 12;
  const units = typed;
  const shares = vault.data?.shares ?? 0n;
  const over = deposit ? held !== null && Number(amount) > held : !!VAULT && units > shares;
  const needsApproval = deposit && (allowance.data ?? 0n) < units;

  async function send() {
    setBusy(true);
    setNote(null);
    try {
      const call = needsApproval
        ? { address: USDG, abi: erc20Abi, functionName: "approve", args: [VAULT!, units] } as const
        : deposit
          ? { address: VAULT!, abi: vaultAbi, functionName: "deposit", args: [units, address!] } as const
          : { address: VAULT!, abi: vaultAbi, functionName: "redeem", args: [units, address!, address!] } as const;
      // The app reads through its own RPC, but the wallet signs through its own. Never send unless the wallet sees the vault too:
      // on a local fork the chain ID matches mainnet, and an approval would otherwise go out there for real.
      const wallet = (await connector!.getProvider()) as { request(a: { method: string; params: unknown[] }): Promise<string> };
      const code = await wallet.request({ method: "eth_getCode", params: [VAULT, "latest"] });
      if (!code || code === "0x") {
        setNote({ ok: false, text: "Your wallet is on a network where this vault does not exist. Nothing was sent." });
        return;
      }
      await client!.simulateContract({ ...call, account: address } as never);
      // A swap that is first in its block writes a price observation and costs more than the estimate, so leave headroom.
      const gas = (await client!.estimateContractGas({ ...call, account: address } as never)) * 13n / 10n;
      const hash = await write.mutateAsync({ ...call, gas, chainId: robinhood.id } as never);
      const receipt = await client!.waitForTransactionReceipt({ hash });
      if (receipt.status !== "success") throw new Error("reverted");
      setNote({ ok: true, text: needsApproval ? "USDG approved. Now deposit." : deposit ? "Deposit confirmed." : "Withdrawal confirmed." });
      if (!needsApproval) setAmount("");
      // The next step only depends on these two; everything else refreshes in the background.
      await Promise.all([allowance.refetch(), balance.refetch(), vault.refetch()]);
      void queries.invalidateQueries();
    } catch (e) {
      setNote({ ok: false, text: explain(e) });
    } finally {
      setBusy(false);
    }
  }

  const receive = !VAULT ? "Shown after launch"
    : typed === 0n ? "Enter an amount"
    : quote.isError ? "Could not be read"
    : quote.data === undefined ? "Reading"
    : `≈ ${Number(formatUnits(quote.data as bigint, deposit ? 12 : 6)).toLocaleString("en-US", { maximumFractionDigits: deposit ? 4 : 2 })} ${deposit ? "arsyUSDG" : "USDG"}`;

  return (
    <aside className="card" aria-label={`${side} form`}>
      <div className="switch" role="group" aria-label="Action">
        {(["Deposit", "Withdraw"] as const).map((s) => <button key={s} aria-pressed={side === s} onClick={() => { setSide(s); setAmount(""); setNote(null); }}>{s}</button>)}
      </div>

      <div className={over ? "amount over" : "amount"}>
        <label htmlFor="amount">{deposit ? "You deposit" : "Shares to redeem"}</label>
        <div>
          <input id="amount" inputMode="decimal" placeholder="0.00" value={amount} onChange={(e) => new RegExp(`^\\d*\\.?\\d{0,${decimals}}$`).test(e.target.value) && setAmount(e.target.value)} />
          <span>{deposit ? "USDG" : "arsyUSDG"}</span>
        </div>
        {deposit && (
          <p>
            {!address ? "Connect to see your balance" : balance.isError ? "Balance could not be read" : held === null ? "Reading balance" : `Balance ${held.toLocaleString("en-US", { maximumFractionDigits: 2 })} USDG`}
            {held !== null && <button className="text" onClick={() => setAmount(String(held))}>Max</button>}
          </p>
        )}
        {!deposit && VAULT && address && (
          <p>You hold {formatUnits(shares, 12)}{shares > 0n && <button className="text" onClick={() => setAmount(formatUnits(shares, 12))}>Max</button>}</p>
        )}
      </div>
      {over && <p className="error" role="alert">That is more than you have.</p>}

      <div className="payout-pick">
        <span id="payout">Paid as</span>
        <div role="group" aria-labelledby="payout">
          <button aria-pressed={!stock} onClick={() => setStock(false)}>Compound</button>
          <button aria-pressed={stock} onClick={() => setStock(true)}>Stock</button>
        </div>
      </div>
      {stock && (
        <label className="target">Stock Token to receive (proposed, not built yet)
          <select value={target} onChange={(e) => setTarget(e.target.value)}>
            {["NVDA", "SPY", "QQQ"].map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
      )}

      <dl className="rows">
        <div><dt>You receive</dt><dd>{receive}</dd></div>
        <div><dt>Fee on earnings</dt><dd>10%</dd></div>
      </dl>

      {!address ? (
        <button className="btn" disabled={connect.isPending} onClick={() => connect.mutate({ connector: injected })}>
          {connect.isPending ? "Waiting for your wallet" : "Connect wallet"}
        </button>
      ) : chainId !== robinhood.id ? (
        <button className="btn" onClick={() => switchChain.mutate({ chainId: robinhood.id })}>Switch to Robinhood Chain</button>
      ) : (
        <button className="btn" disabled={!VAULT || busy || units === 0n || over || stock} onClick={send}>
          {!VAULT ? `${side} opens after launch`
            : stock ? "Earn in Stock is not built yet"
            : busy ? "Waiting for confirmation"
            : needsApproval && units > 0n ? "Approve USDG" : side}
        </button>
      )}
      {note && <p className={note.ok ? "ok" : "error"} role="status">{note.text}</p>}
      {error && <p className="error" role="alert">{/provider/i.test(error.message) ? "No browser wallet found. Install one, then reload." : error.message.split("\n")[0]}</p>}
      {shares === 0n ? (
        <dl className="rows">
          <div><dt>Your position</dt><dd>{!VAULT ? "Shown after launch" : !address ? "Connect to see it" : vault.isError ? "Could not be read" : !vault.data ? "Reading" : "None yet"}</dd></div>
        </dl>
      ) : (
        <dl className="rows">
          <div><dt>Your shares</dt><dd>{Number(formatUnits(shares, 12)).toLocaleString("en-US", { maximumFractionDigits: 4 })}</dd></div>
          <div><dt>Value in USDG</dt><dd>{Number(formatUnits(vault.data!.value, 6)).toLocaleString("en-US", { maximumFractionDigits: 2 })}</dd></div>
        </dl>
      )}
      <small>{VAULT ? "Not audited. Do not deposit money you cannot lose." : "Nothing is sent from this preview."}</small>
    </aside>
  );
}
