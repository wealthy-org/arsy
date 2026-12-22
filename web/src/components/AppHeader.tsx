"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useConnect, useConnection, useConnectors, useDisconnect } from "wagmi";

const TABS = [["/app", "Vault"], ["/app/pools", "Pools"], ["/app/activity", "Activity"], ["/app/portfolio", "Portfolio"], ["/docs", "Docs"]];

export function AppHeader() {
  const path = usePathname();
  const { address } = useConnection();
  const [injected] = useConnectors();
  const connect = useConnect();
  const disconnect = useDisconnect();
  return (
    <header className="appbar">
      <Link className="brand" href="/">
        <img src="/mark.svg" alt="" width={22} height={27} />
        <span>ARSY</span>
      </Link>
      <nav aria-label="App pages">
        {TABS.map(([href, label]) => {
          const on = href === "/app" ? path === href : path.startsWith(href);
          return <Link key={href} href={href} aria-current={on ? "page" : undefined}>{label}</Link>;
        })}
      </nav>
      {address ? (
        <button className="wallet" title="Disconnect" aria-label={`Disconnect wallet ${address}`} onClick={() => disconnect.mutate()}>
          {address.slice(0, 6)}…{address.slice(-4)} <span>Disconnect</span>
        </button>
      ) : (
        <button className="wallet" disabled={connect.isPending} onClick={() => connect.mutate({ connector: injected })}>Connect wallet</button>
      )}
    </header>
  );
}
