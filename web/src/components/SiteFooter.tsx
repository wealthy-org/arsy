import Link from "next/link";

const COLS: [string, [string, string][]][] = [
  ["Vault", [["Vault preview", "/app"], ["Pools", "/app/pools"], ["Activity", "/app/activity"], ["Portfolio", "/app/portfolio"]]],
  ["Learn", [["How it works", "/#how"], ["Fees and risks", "/#terms"], ["Roadmap", "/#roadmap"], ["Documentation", "/docs"]]],
  ["Sources", [["Block explorer", "https://robinhoodchain.blockscout.com"], ["Pool data by DefiLlama", "https://defillama.com/yields"], ["Restricted jurisdictions", "https://docs.robinhood.com/rhj/restricted-jurisdictions"]]],
];

export function SiteFooter() {
  return (
    <footer className="foot">
      <div className="foot-top">
        <div>
          <p className="foot-brand"><img src="/mark.svg" alt="" width={26} height={32} /> ARSY</p>
          <p>Auto-Rotating Stock Yield. A USDG vault for Stock Token pools on Robinhood Chain.</p>
          <p className="foot-tag">In development</p>
        </div>
        {COLS.map(([title, links]) => (
          <nav key={title} aria-label={title}>
            <h3>{title}</h3>
            {links.map(([label, href]) => href.startsWith("http")
              ? <a key={href} href={href} target="_blank" rel="noopener">{label}</a>
              : <Link key={href} href={href}>{label}</Link>)}
          </nav>
        ))}
      </div>
      <svg className="wordmark" viewBox="0 0 1000 180" aria-hidden="true">
        <text x="520" y="160" textAnchor="middle">ARSY</text>
      </svg>
      <div className="foot-bottom">
        <p>Unaudited. Not investment advice. ARSY is not affiliated with or endorsed by Robinhood or Uniswap. Company logos belong to their owners and only identify each Stock Token.</p>
        <a href="#main">Back to top</a>
      </div>
    </footer>
  );
}
