import type { Metadata } from "next";
import { VaultView } from "@/components/views/VaultView";

export const metadata: Metadata = { title: "ARSY vault" };

export default function Page() {
  return <VaultView />;
}
