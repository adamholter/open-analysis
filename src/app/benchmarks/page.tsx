import type { Metadata } from "next";
import Link from "next/link";
import { BenchDirectory } from "@/components/oa/BenchDirectory";
import { benchmarkDirectory } from "@/lib/views";
import { snapshot } from "@/lib/data";
import { date } from "@/lib/format";

export const metadata: Metadata = { title: "Benchmarks" };

export default function Benchmarks() {
  const items = benchmarkDirectory();
  const primary = items.filter((b) => !b.superseded && !b.variantOf);
  const community = items.filter((b) => b.community).length;
  const publishers = new Set(primary.map((b) => b.publisher)).size;
  return (
    <div className="oa-body no-side">
      <main className="oa-main">
        <section className="oa-bhead">
          <div className="oa-sech">
            <div>
              <h1>Benchmarks</h1>
              <p>
                {primary.length} current benchmarks from {publishers} publishers{community ? ` and ${community} community` : ""}, updated {date(snapshot().date)}. Every leaderboard links back to where results were published.
              </p>
            </div>
            <div className="oa-sech-end">
              <Link href="/contribute" className="oa-btn sm">Add benchmark</Link>
            </div>
          </div>
        </section>
        <BenchDirectory items={items} />
      </main>
    </div>
  );
}
