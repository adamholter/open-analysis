import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Info } from "@/components/oa/chart";
import { LabLogo } from "@/components/oa/LabLogo";
import { ModelDetail } from "@/components/oa/ModelDetail";
import { modelDetail } from "@/lib/bars";
import { modelById, modelIdsWithResults, snapshot } from "@/lib/data";
import { date, money, rate } from "@/lib/format";
import { modelAlias } from "@/lib/model-slug";
import { openIndexView } from "@/lib/views";

export function generateStaticParams() {
  return modelIdsWithResults().map((id) => ({ id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const id = decodeURIComponent((await params).id), m = modelById(id), top = openIndexView().best.find((r) => r.model.id === id);
  return {
    title: m?.name ?? "Model",
    description: m && top ? `${m.name} ranks #${top.rank} on the Open Index with ${top.score.toFixed(1)}. Benchmark results, cost, and speed.` : m ? `Benchmark results for ${m.name} on Open Analysis.` : undefined,
  };
}

const tokens = (n: number) => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : `${Math.round(n / 1e3)}K`), params_ = (b: number) => (b >= 1000 ? `${+(b / 1000).toFixed(1)}T` : `${Math.round(b)}B`);

export default async function ModelPage({ params }: { params: Promise<{ id: string }> }) {
  const id = decodeURIComponent((await params).id), d = modelDetail(id);
  if (!d) {
    const alias = modelAlias(snapshot().models, id);
    if (alias) redirect(`/models/${encodeURIComponent(alias)}`);
    notFound();
  }
  const { model, labName, facts: f, cat, ranked } = d;
  const facts = [
    labName, model.releaseDate && date(model.releaseDate),
    f?.priceInPerM != null && f.priceOutPerM != null && `${money(f.priceInPerM)} in, ${money(f.priceOutPerM)} out per 1M tokens`,
    cat?.cost != null && `${money(cat.cost)} per task`, cat?.speed != null && `${rate(cat.speed)} tokens/s`, f?.contextTokens && `${tokens(f.contextTokens)} context`,
    f?.paramsB && `${params_(f.paramsB)} parameters`, f?.openWeights && `Open weights${f.license ? `, ${f.license}` : ""}`,
  ].filter((x): x is string => !!x);
  return (
    <main className="oa-main">
      <header className="oa-top oa-mhd">
        <div>
          <h1><LabLogo lab={model.labId} name={labName} size={32} />{model.name}</h1>
          <ul className="oa-facts dots">{facts.map((x) => <li key={x}>{x}</li>)}</ul>
        </div>
        <div className="oa-mscore">
          {ranked && <p><b>{ranked.score.toFixed(1)}</b><span>#{ranked.rank} of {ranked.of} on the <Link href="/methodology">Open Index</Link>{ranked.measured < ranked.indexSize && <Info text={`Measured on ${ranked.measured} of its ${ranked.indexSize} benchmarks.`} />}</span></p>}
          <Link href={`/compare?c=${encodeURIComponent(id)}`} className="oa-btn">Compare</Link>
        </div>
      </header>
      <ModelDetail id={id} name={model.name} labId={model.labId} axes={d.axes} caps={d.caps} capRanks={d.capRanks} median={d.median} bestAt={d.bestAt} weakestAt={d.weakestAt} levels={d.effortRows} count={d.results.length} />
    </main>
  );
}
