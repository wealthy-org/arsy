import { poolState } from "@/lib/onchain";
import { POOLS } from "@/lib/pools";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const pool = POOLS.find((p) => p.id === new URL(request.url).searchParams.get("pool"));
  if (!pool) return Response.json({ error: "Unknown pool." }, { status: 404 });
  try {
    return Response.json(await poolState(pool));
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Robinhood Chain did not answer." }, { status: 502 });
  }
}
