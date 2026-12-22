import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PoolView } from "@/components/views/PoolView";
import { POOLS } from "@/lib/pools";

type Props = { params: Promise<{ id: string }> };
const find = async (params: Props["params"]) => {
  const { id } = await params;
  return POOLS.find((p) => p.id === id) ?? notFound();
};

export const generateStaticParams = () => POOLS.map((p) => ({ id: p.id }));
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `ARSY pool ${(await find(params)).name}` };
}

export default async function Page({ params }: Props) {
  return <PoolView id={(await find(params)).id} />;
}
