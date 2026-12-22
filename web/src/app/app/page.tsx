import type { Metadata } from "next";
import { VaultView } from "@/components/views/VaultView";

export const metadata: Metadata = { title: "ARSY vault" };

export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  return <VaultView tab={tab === "stats" ? "stats" : "rotation"} />;
}
