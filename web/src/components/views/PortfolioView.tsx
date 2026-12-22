"use client";
import Link from "next/link";
import { erc20Abi } from "viem";
import { useConnect, useConnection, useConnectors, useReadContract } from "wagmi";
import { robinhood, USDG, VAULT } from "@/lib/chain";
import { amount, money } from "@/lib/format";
import { useVault } from "@/lib/useVault";
import { EventList, PageHead } from "./parts";

export function PortfolioView() {
  const { address } = useConnection();
  const [injected] = useConnectors();
  const connect = useConnect();
  const balance = useReadContract({
    address: USDG, abi: erc20Abi, functionName: "balanceOf", chainId: robinhood.id,
    args: address && [address], query: { enabled: !!address },
  });
  const v = useVault().data;

  if (!address) {
    return (
      <>
        <PageHead title="Portfolio"><p>Connect a wallet to see your USDG balance and your vault position.</p></PageHead>
        <button className="btn solid" disabled={connect.isPending} onClick={() => connect.mutate({ connector: injected })}>
          {connect.isPending ? "Waiting for your wallet" : "Connect wallet"}
        </button>
        {connect.error && <p className="error" role="alert">{/provider/i.test(connect.error.message) ? "No browser wallet found. Install one, then reload." : connect.error.message.split("\n")[0]}</p>}
      </>
    );
  }

  return (
    <>
      <PageHead title="Portfolio"><p>{address}</p></PageHead>
      <dl className="headline">
        <div><dt>Value in the vault</dt><dd>{v?.shares ? money(v.value) : "None yet"}</dd></div>
        <div><dt>Vault shares</dt><dd>{v?.shares ? amount(v.shares, 12, 4) : "None yet"}</dd></div>
        <div><dt>USDG in wallet</dt><dd>{balance.isError ? "Unreadable" : balance.data === undefined ? "Reading" : amount(balance.data, 6)}</dd></div>
      </dl>
      <section>
        <h2>Your deposits and withdrawals</h2>
        <EventList events={v?.mine ?? []} empty={VAULT ? "This wallet has not deposited yet." : "The vault is not deployed, so there is no history yet."} />
        <p className="next"><Link href="/app">Deposit or withdraw</Link></p>
      </section>
    </>
  );
}
