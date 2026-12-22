"use client";
import Link from "next/link";
import { useState } from "react";

const LINKS = [["/#pools", "Pools"], ["/#how", "How it works"], ["/#terms", "Fees and risks"], ["/#roadmap", "Roadmap"]];

export function Header() {
  const [open, setOpen] = useState(false);
  return (
    <header className="top" onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
      <Link className="brand" href="/">
        <img src="/mark.svg" alt="" width={26} height={32} />
        <span>ARSY</span>
      </Link>
      <button className="menu" aria-expanded={open} aria-controls="nav" onClick={() => setOpen(!open)}>Menu</button>
      <nav id="nav" className={open ? "open" : ""}>
        {LINKS.map(([href, label]) => <Link key={href} href={href} onClick={() => setOpen(false)}>{label}</Link>)}
        <Link className="nav-cta" href="/app" onClick={() => setOpen(false)}>Vault preview</Link>
      </nav>
    </header>
  );
}
