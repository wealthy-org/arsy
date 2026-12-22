import type { Metadata } from "next";
import Link from "next/link";
import { USDG, VAULT } from "@/lib/chain";
import { explorer } from "@/lib/format";
import { POOLS } from "@/lib/pools";

export const metadata: Metadata = { title: "ARSY docs" };

const SECTIONS = [["deposit", "Deposit and withdraw"], ["rotation", "Rotation"], ["fees", "Fees"], ["risks", "Risks"], ["contracts", "Contract addresses"]];

const Addr = ({ a }: { a: string }) => <a className="addr" href={explorer("address", a)} target="_blank" rel="noopener">{a}</a>;

export default function Docs() {
  return (
    <>
      <main className="app docs">
        <div className="page-head">
          <h1>Docs</h1>
          <p>How the vault is designed to work. {VAULT ? "The contract has not been audited." : "The contract is written and tested on a copy of the chain, but not deployed or audited."}</p>
        </div>
        <nav aria-label="On this page" className="toc">{SECTIONS.map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}</nav>
        <article>
          <section id="deposit">
            <h2>Deposit and withdraw</h2>
            <p>You deposit USDG and receive arsyUSDG shares. The keeper then places the USDG in one pool.</p>
            <p>To leave, you redeem shares. The vault removes your slice of the position, sells the Stock Token part and sends USDG. You can also take both tokens without a swap. Redeeming stays open when deposits are paused.</p>
          </section>
          <section id="rotation">
            <h2>Rotation</h2>
            <p>Each pool gets a score from its latest day and 7-day fee APY. The vault moves only when the expected gain beats the swap cost by a margin, and at most once every 3 days.</p>
            <p>The contract refuses to trade, and refuses deposits, when the pool price, its 30-minute average and Chainlink disagree. Stock price feeds pause on weekends, and deposits and moves pause with them.</p>
            <p><Link href="/app/activity">See the moves on past data</Link></p>
          </section>
          <section id="fees">
            <h2>Fees</h2>
            <p>10% of harvested trading fees goes to the treasury, paid in USDG and Stock Token. There is no fee on your deposit. Swaps inside the vault pay the Uniswap pool fee, shared by all holders.</p>
            <p>The team buys back $ARSY manually.</p>
            <p>Company logos belong to their owners and only identify each Stock Token. None of these companies endorses ARSY.</p>
          </section>
          <section id="risks">
            <h2>Risks</h2>
            <dl className="rows">
              <div><dt>Price loss</dt><dd>A Stock Token that moves sharply can cost more than the fees earn.</dd></div>
              <div><dt>Smart contract</dt><dd>The code is not audited. A bug can lose everything.</dd></div>
              <div><dt>Owner control</dt><dd>The owner chooses the pools and price feeds.</dd></div>
              <div><dt>Issuer and stablecoin</dt><dd>Stock Tokens and USDG can be paused or frozen by their issuers.</dd></div>
              <div><dt>Where you live</dt><dd>Stock Tokens are restricted in some countries, including the US, Canada, the UK and Switzerland.</dd></div>
            </dl>
          </section>
          <section id="contracts">
            <h2>Contract addresses</h2>
            <dl className="rows">
              <div><dt>ARSY vault</dt><dd>{VAULT ? <Addr a={VAULT} /> : "Not deployed"}</dd></div>
              <div><dt>USDG</dt><dd><Addr a={USDG} /></dd></div>
              {POOLS.map((p) => <div key={p.id}><dt>Pool {p.name}</dt><dd><Addr a={p.address} /></dd></div>)}
            </dl>
          </section>
        </article>
      </main>
    </>
  );
}
