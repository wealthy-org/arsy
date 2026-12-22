import { livePools } from "@/lib/llama";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json(await livePools());
}
