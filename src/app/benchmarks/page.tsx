import type { Metadata } from "next";
import Link from "next/link";
import { IconPlus } from "@tabler/icons-react";
import { BenchDirectory } from "@/components/oa/BenchDirectory";
import { benchmarkDirectory } from "@/lib/views";

export const metadata: Metadata = { title: "Benchmarks" };

export default function Benchmarks() {
  const items = benchmarkDirectory(), current = items.filter((b) => !b.superseded && !b.variantOf);
  return (
    <main className="oa-main">
      <header className="oa-top row"><h1>Benchmarks</h1><Link href="/contribute" className="oa-btn"><IconPlus size={15} stroke={1.8} aria-hidden="true" />Add yours</Link></header>
      <BenchDirectory first={current.slice(0, 30)} total={current.length} older={items.length - current.length} />
    </main>
  );
}
