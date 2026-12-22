import type { Metadata } from "next";
import { PoolsView } from "@/components/views/PoolsView";

export const metadata: Metadata = { title: "ARSY pools" };

export default function Page() {
  return <PoolsView />;
}
