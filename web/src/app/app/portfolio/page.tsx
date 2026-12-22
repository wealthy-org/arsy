import type { Metadata } from "next";
import { PortfolioView } from "@/components/views/PortfolioView";

export const metadata: Metadata = { title: "ARSY portfolio" };

export default function Page() {
  return <PortfolioView />;
}
