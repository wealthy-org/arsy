import Link from "next/link";
import { Climb } from "@/components/Climb";
import { Dial } from "@/components/Dial";
import { Header } from "@/components/Header";
import { Motion } from "@/components/Motion";
import { PayoutTabs } from "@/components/PayoutTabs";
import { PoolTable } from "@/components/PoolTable";
import { SiteFooter } from "@/components/SiteFooter";
import { Band, FeeFlow, Guards, RangePlay } from "@/components/Sections";
import { livePools } from "@/lib/llama";

export const dynamic = "force-dynamic";

export default async function Home() {
  const { pools, updatedAt } = await livePools();
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <Header />
      <main id="main">
<section className="hero">
  <svg className="guilloche" aria-hidden="true"></svg>
  <div className="hero-copy">
    <h1 aria-label="Deposit once. The liquidity moves to where the fees are."><span className="w" aria-hidden="true"><span style={{ "--i": 0 } as React.CSSProperties}>Deposit</span></span>{" "}<span className="w" aria-hidden="true"><span style={{ "--i": 1 } as React.CSSProperties}>once.</span></span>{" "}<span className="w" aria-hidden="true"><span style={{ "--i": 2 } as React.CSSProperties}>The</span></span>{" "}<span className="w" aria-hidden="true"><span style={{ "--i": 3 } as React.CSSProperties}>liquidity</span></span>{" "}<span className="w" aria-hidden="true"><span style={{ "--i": 4 } as React.CSSProperties}>moves</span></span>{" "}<span className="w" aria-hidden="true"><span style={{ "--i": 5 } as React.CSSProperties}>to</span></span>{" "}<span className="w" aria-hidden="true"><span style={{ "--i": 6 } as React.CSSProperties}>where</span></span>{" "}<span className="w" aria-hidden="true"><span style={{ "--i": 7 } as React.CSSProperties}>the</span></span>{" "}<span className="w" aria-hidden="true"><span style={{ "--i": 8 } as React.CSSProperties}>fees</span></span>{" "}<span className="w" aria-hidden="true"><span style={{ "--i": 9 } as React.CSSProperties}>are.</span></span></h1>
    <p className="lead">ARSY is a USDG vault for Stock Token pools on Robinhood Chain. It harvests trading fees, compounds them, and rotates to another pool when that pool pays enough more to cover the move.</p>
    <p className="actions"><Link className="btn" href="/app">Open vault preview</Link><a className="link" href="#pools">See the live pools</a></p>
    <p className="status">In development. Deposits are not open and the contracts are not audited. <a href="#terms">Read the risks</a>.</p>
  </div>
  <Dial pools={pools} />
  <dl className="ledger">
    <div><dt>Minimum gap between rotations</dt><dd>1 hour</dd></div>
    <div><dt>Liquidity across candidates</dt><dd>${(pools.reduce((t, p) => t + p.tvl, 0) / 1e6).toFixed(1)}M</dd></div>
    <div><dt>Candidate pools</dt><dd>{pools.length}</dd></div>
    <div><dt>Performance fee on LP fees</dt><dd>10%</dd></div>
  </dl>
</section>

<Band pools={pools} />

<section id="pools" className="sheet">
  <div className="head">
    <h2>The pools ARSY is built to choose from</h2>
    <p id="source">{updatedAt ? <>Updated from DefiLlama at <time>{new Date(updatedAt).toISOString().slice(11, 16)} UTC</time>.</> : "Live data did not load. Showing the 22 Dec 2026 snapshot from DefiLlama."}</p>
  </div>
  <PoolTable pools={pools} />
  <p className="note">APY comes from trading fees only and is a pool-wide average. It changes daily and does not include price loss.</p>
  <p className="next"><Link href="/app/pools">See how the rotation rule scores these pools today</Link></p>
</section>

<RangePlay />

<section id="how" className="how">
  <h2>What happens to your USDG</h2>
  <ol>
    <li><h3>Deposit</h3><p>You send USDG to an ERC-4626 vault and receive arsyUSDG shares.</p></li>
    <li><h3>Provide liquidity</h3><p>Part of the USDG is swapped into the pool's Stock Token, and both go into a Uniswap V3 range.</p></li>
    <li><h3>Harvest and compound</h3><p>A keeper collects the fees. After the performance fee, they go back into the position.</p></li>
    <li><h3>Rotate</h3><p>The keeper scores each pool on 24-hour and 7-day fee rates, subtracts swap costs, and moves only past a set margin.</p></li>
    <li><h3>Withdraw</h3><p>You redeem shares and receive USDG.</p></li>
  </ol>
  <PayoutTabs />
  <p className="next"><Link href="/app/activity">Replay the rotation rule on past data</Link></p>
</section>

<Climb pools={pools} />

<FeeFlow />

<section id="terms" className="terms">
  <div className="fee">
    <p className="big">10%</p>
    <p>of harvested LP fees. No fee on your principal.</p>
  </div>
  <div>
    <h2>What can go wrong</h2>
    <dl>
      <dt style={{ "--i": 0 } as React.CSSProperties}>Price moves</dt><dd style={{ "--i": 0 } as React.CSSProperties}>If the Stock Token moves sharply, the position can lose more than it earned in fees. You can withdraw less than you deposited.</dd>
      <dt style={{ "--i": 1 } as React.CSSProperties}>Smart contract bugs</dt><dd style={{ "--i": 1 } as React.CSSProperties}>The contract is not audited or deployed. Public deposits should wait for an audit.</dd>
      <dt style={{ "--i": 2 } as React.CSSProperties}>Closed markets</dt><dd style={{ "--i": 2 } as React.CSSProperties}>Stock price feeds update on weekdays. Over weekends the reference price goes stale.</dd>
      <dt style={{ "--i": 3 } as React.CSSProperties}>Who cannot use it</dt><dd style={{ "--i": 3 } as React.CSSProperties}>Robinhood restricts Stock Tokens for people in the US and several other places. They give no ownership rights in the underlying company.</dd>
    </dl>
  </div>
</section>

<Guards />

<section id="roadmap" className="road">
  <h2>Each release ends with a public transaction you can open</h2>
  <ol>
    <li style={{ "--i": 0 } as React.CSSProperties}><h3>One pool</h3><p>Vault, strategy and fee split with internal funds.</p><span>Not shipped</span></li>
    <li style={{ "--i": 1 } as React.CSSProperties}><h3>Public deposits</h3><p>Open USDG deposits and Earn in Stock.</p><span>Not shipped</span></li>
    <li style={{ "--i": 2 } as React.CSSProperties}><h3>Rotation</h3><p>Automatic moves between pools, with a public rotation log.</p><span>Not shipped</span></li>
    <li style={{ "--i": 3 } as React.CSSProperties}><h3>Expansion</h3><p>Uniswap V4, WETH pairs and access for AI agents.</p><span>Not shipped</span></li>
  </ol>
</section>

<section className="faq">
  <h2>Questions depositors should ask</h2>
  <details><summary>Is the APY above what I will earn?</summary><p>No. It is what the whole pool earned from fees. Your result depends on the price range, the price of the Stock Token, rotation costs and the 10% fee.</p></details>
  <details><summary>Why not rotate every time another pool looks better?</summary><p>Each move means swapping assets, which costs money. A short fee spike can cost more to chase than it pays.</p></details>
  <details><summary>Can I deposit today?</summary><p>No. Nothing is deployed. Treat any site or account asking you to send funds to ARSY now as fake.</p></details>
</section>

<section className="closing">
  <h2>Check the rule before you trust it.</h2>
  <p>The preview shows live pool scores and a replay of past moves. It never asks you to send tokens.</p>
  <p className="actions"><Link className="btn" href="/app">Open vault preview</Link><Link className="btn ghost" href="/docs">Read the docs</Link></p>
</section>
</main>

<SiteFooter />
      <Motion />
    </>
  );
}
