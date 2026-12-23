import type { Metadata } from "next";
import { Compare } from "@/components/oa/Compare";
import { capabilityScores, STARTER_PICKS } from "@/lib/bars";
import { shellCatalog } from "@/lib/views";

export const metadata: Metadata = { title: "Compare models" };

export default function ComparePage() {
  const { axes, byModel } = capabilityScores(), known = shellCatalog().models.filter((m) => byModel[m.id]);
  return (
    <main className="oa-main">
      <header className="oa-top"><h1>Compare</h1></header>
      <Compare axes={axes} caps={Object.fromEntries(known.map((m) => [m.id, byModel[m.id]]))} starters={STARTER_PICKS} />
    </main>
  );
}
