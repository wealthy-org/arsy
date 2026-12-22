import type { Pool } from "@/lib/pools";

/** Both sides of a pair, in symbol order. The pool name next to it carries the text, so these are decorative. */
export function PoolIcons({ pool }: { pool: Pool }) {
  return (
    <span className="icons" aria-hidden="true">
      {pool.symbol.split("-").map((t) => <img key={t} src={`/logos/${t}.${t === "CRCL" ? "svg" : "png"}`} alt="" width={28} height={28} />)}
    </span>
  );
}
