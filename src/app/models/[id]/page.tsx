import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { LabLogo } from "@/components/oa/LabLogo";
import { ModelDetail } from "@/components/oa/ModelDetail";
import { Info } from "@/components/oa/Bars";
import { modelAlias } from "@/lib/model-slug";
import { modelById, modelIdsWithResults, snapshot } from "@/lib/data";
import { openIndexView } from "@/lib/views";
import { modelDetail } from "@/lib/bars";
import { date, money, rate } from "@/lib/format";

export function generateStaticParams() {
  return modelIdsWithResults().map((id) => ({ id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const id = decodeURIComponent((await params).id);
  const m = modelById(id);
  const top = openIndexView().best.find((r) => r.model.id === id);
  return {
    title: m?.name ?? "Model",
    description: m && top ? `${m.name} ranks #${top.rank} on the Open Index with ${top.score.toFixed(1)}. Benchmark results, cost, and speed.` : m ? `Benchmark results for ${m.name} on Open Analysis.` : undefined,
  };
}

const tokens = (n: number) => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}K` : `${n}`);

export default async function ModelPage({ params }: { params: Promise<{ id: string }> }) {
  const id = decodeURIComponent((await params).id);
  const detail = modelDetail(id);
  if (!detail) {
    const alias = modelAlias(snapshot().models, id);
    if (alias) redirect(`/models/${encodeURIComponent(alias)}`);
    notFound();
  }
  const { model, labName, facts, cat, ranked, axes, caps, capRanks, median, bestAt, weakestAt, effortRows, results } = detail;

  const metaParts: string[] = [labName];
  if (model.releaseDate) metaParts.push(date(model.releaseDate));
  metaParts.push(`${results.length} benchmarks`);
  if (facts?.priceInPerM != null && facts?.priceOutPerM != null) metaParts.push(`${money(facts.priceInPerM)} in, ${money(facts.priceOutPerM)} out per 1M`);
  if (cat?.speed != null) metaParts.push(`${rate(cat.speed)} tok/s`);
  if (facts?.contextTokens) metaParts.push(`${tokens(facts.contextTokens)} context`);
  if (facts?.paramsB) metaParts.push(`${facts.paramsB >= 1000 ? `${+(facts.paramsB / 1000).toFixed(1)}T` : `${Math.round(facts.paramsB)}B`}${facts.activeParamsB ? ` (${Math.round(facts.activeParamsB)}B active)` : ""}`);
  if (facts?.openWeights != null) metaParts.push(facts.openWeights ? `Open weights${facts.license ? ` (${facts.license})` : ""}` : "Closed weights");

  return (
    <div className="oa-body no-side">
      <main className="oa-main oa-mpage">
        <section className="oa-mp-header">
          <div className="oa-mp-left">
            <p className="oa-crumb"><Link href="/models">Models</Link> / {labName}</p>
            <h1 className="oa-mp-title">
              <LabLogo lab={model.labId} name={labName} size={30} />
              <span>{model.name}</span>
            </h1>
            <p className="oa-mp-meta">{metaParts.join(" · ")}</p>
            {(cat?.cost != null || cat?.costSub != null) && (
              <p className="oa-mp-costs">
                {cat?.cost != null && <span>API cost / task <b>{money(cat.cost)}</b></span>}
                {cat?.costSub != null && <span>Subscription cost / task <b>{money(cat.costSub)}</b></span>}
              </p>
            )}
          </div>
          <div className="oa-mp-right">
            {ranked ? (
              <div className="oa-mp-score">
                <strong>{ranked.score.toFixed(1)}</strong>
                <span>
                  #{ranked.rank} of {ranked.of}
                  <Info text={`Open Index at ${ranked.effort} effort. Measured on ${ranked.measured} of ${ranked.indexSize} index benchmarks.`} />
                </span>
              </div>
            ) : (
              <div className="oa-mp-score unranked">
                <span>Not on Open Index</span>
              </div>
            )}
            <Link href={`/compare?c=${encodeURIComponent(id)}`} className="oa-btn sm">Compare</Link>
          </div>
        </section>

        <ModelDetail
          id={id}
          name={model.name}
          labId={model.labId}
          axes={axes}
          caps={caps}
          capRanks={capRanks}
          median={median}
          bestAt={bestAt}
          weakestAt={weakestAt}
          effortRows={effortRows}
          results={results}
        />
      </main>
    </div>
  );
}
