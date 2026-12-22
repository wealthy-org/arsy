import type { Metadata } from "next";
import { ActivityView } from "@/components/views/ActivityView";

export const metadata: Metadata = { title: "ARSY activity" };

export default function Page() {
  return <ActivityView />;
}
