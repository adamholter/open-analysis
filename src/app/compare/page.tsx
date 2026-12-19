import type { Metadata } from "next";
import { Compare } from "@/components/oa/Compare";
import { capabilityScores } from "@/lib/bars";

export const metadata: Metadata = { title: "Compare models" };

export default function ComparePage() {
  const { axes, byModel, median } = capabilityScores();
  return (
    <div className="oa-body no-side">
      <main className="oa-main">
        <section className="oa-bhead">
          <h1>Compare models</h1>
          <p>Compare 2 to 4 models across capability indexes, cost, speed, and the individual benchmarks where they diverge most.</p>
        </section>
        <Compare axes={axes} caps={byModel} median={median} />
      </main>
    </div>
  );
}
