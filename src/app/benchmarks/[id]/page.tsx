import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { IconArchive, IconArrowUpRight, IconCalendar, IconCube, IconGauge, IconLock, IconLockOpen, IconScale, IconStack2 } from "@tabler/icons-react";
import { BoardSelect } from "@/components/oa/BoardSelect";
import { Info } from "@/components/oa/chart";
import { Leaderboard } from "@/components/oa/Leaderboard";
import { resolveBenchmark } from "@/lib/benchmark-slug";
import { accessOf, benchmarkById, benchmarkFacts, benchmarkIdsWithResults, benchmarkRelatives, benchmarkResults, benchmarkRows, OPEN_INDEX, publisherOf, snapshot } from "@/lib/data";
import { categoriesOf, categoryLabel } from "@/lib/categories";
import { date } from "@/lib/format";
import { qualityScores } from "@/lib/views";

const FIRST = 25;

export function generateStaticParams() {
  return benchmarkIdsWithResults().map((id) => ({ id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const b = benchmarkById(decodeURIComponent((await params).id));
  return { title: b?.name ?? "Benchmark", description: b?.description };
}

const GRADING: Record<string, string> = { automatic: "Automatic grading", "llm-judge": "Graded by an LLM", "human-judge": "Graded by people", "author-judge": "Graded by the author", "human-votes": "Blind votes", mixed: "Mixed grading" };
const TEST = { closed: "Private test set", partial: "Partly public test set", public: "Public test set" };

export default async function BenchmarkPage({ params }: { params: Promise<{ id: string }> }) {
  const id = decodeURIComponent((await params).id), b = benchmarkById(id);
  if (!b) {
    const hit = resolveBenchmark(snapshot().benchmarks, id);
    if (hit) redirect(`/benchmarks/${encodeURIComponent(hit.benchmark.id)}`);
    notFound();
  }
  const rows = benchmarkRows(id), results = benchmarkResults(id), access = accessOf(b), facts = benchmarkFacts(b), rel = benchmarkRelatives(b), quality = qualityScores().get(id);
  const weight = OPEN_INDEX.benchmarks.find((x) => x.id === id)?.weight, total = OPEN_INDEX.benchmarks.reduce((s, x) => s + x.weight, 0);
  const note = facts.testNote?.replace(/^Corrected from unknown\.\s*/i, ""), Lock = access === "public" ? IconLockOpen : IconLock, icon = { size: 17, stroke: 1.5, "aria-hidden": true } as const;
  return (
    <main className="oa-main">
      <header className="oa-top">
        <p className="oa-crumb"><Link href="/benchmarks">Benchmarks</Link>{categoriesOf(b).map((c) => <Link key={c} href={`/benchmarks?c=${c}`}>{categoryLabel(c)}</Link>)}</p>
        <h1>{b.name}</h1>
        <p>{b.description}</p>
        {(rel.supersededBy || b.stoppedPublishing) && (
          <p className="oa-old"><IconArchive {...icon} />{rel.supersededBy ? <span>Older version, replaced by <Link href={`/benchmarks/${rel.supersededBy.id}`}>{rel.supersededBy.name}</Link></span> : <span>Stopped updating {date(b.stoppedPublishing)}</span>}</p>
        )}
        <ul className="oa-facts">
          {quality != null && quality > 0 && <li><IconGauge {...icon} />Quality {quality}</li>}
          {access && <li><Lock {...icon} />{TEST[access]}{note && <Info text={note} />}</li>}
          {facts.grading && <li><IconScale {...icon} />{GRADING[facts.grading] ?? facts.grading}{facts.gradingNote && <Info text={facts.gradingNote} />}</li>}
          <li><IconCube {...icon} />{rows.length} models</li>
          {b.lastUpdated && <li><IconCalendar {...icon} />{date(b.lastUpdated)}</li>}
          {weight && <li><IconStack2 {...icon} />{Math.round((100 * weight) / total)}% of the Open Index</li>}
          <li><a href={b.url} rel="noreferrer">{publisherOf(b)}<IconArrowUpRight size={15} stroke={1.6} aria-hidden="true" /></a></li>
        </ul>
        {(rel.versions.length > 1 || rel.splits.length > 0) && <div className="oa-rel">
          {rel.versions.length > 1 && <BoardSelect label="Version" at={id} options={rel.versions.map((v) => [v.id, v.name])} />}
          {rel.splits.length > 0 && <BoardSelect label="Board" at={id} options={[[rel.parent?.id ?? id, "Overall"], ...rel.splits.map((s): [string, string] => [s.id, s.label])]} />}
        </div>}
      </header>
      <Leaderboard id={id} name={b.name} unit={b.unit} higher={b.higherIsBetter} first={rows.slice(0, FIRST)} models={rows.length} results={results.length} hasCost={rows.some((r) => r.costUsd)} />
    </main>
  );
}
