import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { IconAlertTriangle, IconExternalLink, IconLock, IconLockOpen } from "@tabler/icons-react";
import { BenchCharts } from "@/components/oa/BenchCharts";
import { Info } from "@/components/oa/Bars";
import { LabLogo } from "@/components/oa/LabLogo";
import { resolveBenchmark } from "@/lib/benchmark-slug";
import { accessOf, benchmarkById, benchmarkFacts, benchmarkIdsWithResults, benchmarkRelatives, benchmarkRows, OPEN_INDEX, publisherOf, snapshot } from "@/lib/data";
import { benchmarkBars } from "@/lib/bars";
import { categoriesOf, categoryDescription, categoryLabel } from "@/lib/categories";
import { date, money } from "@/lib/format";

export function generateStaticParams() {
  return benchmarkIdsWithResults().map((id) => ({ id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const id = decodeURIComponent((await params).id);
  const b = benchmarkById(id);
  return { title: b?.name ?? "Benchmark", description: b?.description };
}

const UNIT: Record<string, string> = { percent: "%", usd: " USD", seconds: " s", elo: " Elo", score: "", count: "" };
const GRADING_LABEL: Record<string, string> = {
  automatic: "Automatic grader",
  "llm-judge": "LLM judge",
  "human-judge": "Human panel",
  "author-judge": "Author graded",
  "human-votes": "Blind human votes",
  mixed: "Mixed grading",
};

export default async function BenchmarkPage({ params }: { params: Promise<{ id: string }> }) {
  const id = decodeURIComponent((await params).id);
  const b = benchmarkById(id);
  if (!b) {
    const hit = resolveBenchmark(snapshot().benchmarks, id);
    if (hit) redirect(`/benchmarks/${encodeURIComponent(hit.benchmark.id)}`);
    notFound();
  }
  const rows = benchmarkRows(id);
  const digits = b.unit === "percent" ? 1 : b.unit === "usd" ? 2 : b.unit === "elo" ? 0 : 1;
  const inIndex = OPEN_INDEX.benchmarks.find((x) => x.id === id);
  const total = OPEN_INDEX.benchmarks.reduce((s, x) => s + x.weight, 0);
  const access = accessOf(b);
  const factsMeta = benchmarkFacts(b);
  const rel = benchmarkRelatives(b);
  const bars = benchmarkBars(id);
  const cats = categoriesOf(b);

  const accessLabel = access === "closed" ? "Private" : access === "partial" ? "Partial" : access === "public" ? "Public" : "Unknown";
  const facts: [string, React.ReactNode, string?][] = [
    [b.community ? "Maintainer" : "Publisher", <a key="p" href={b.url} rel="noreferrer" className="oa-ext">{publisherOf(b)}<IconExternalLink size={12} stroke={1.8} aria-hidden="true" /></a>],
    ["Category", cats.map(categoryLabel).join(" · "), categoryDescription(b.category)],
    ["Models", rows.length],
    ["Test set", (
      <span key="t" className="oa-bdir-tag">
        {access === "closed" || access === "partial" ? <IconLock size={13} stroke={2} aria-hidden="true" /> : access === "public" ? <IconLockOpen size={13} stroke={2} aria-hidden="true" /> : null}
        {accessLabel}
      </span>
    ), factsMeta.testNote ?? "Public: anyone can read scored tasks. Partial: subset held back. Private: scored set is not published."],
    ...(factsMeta.grading ? [["Grading", factsMeta.gradingSummary ?? GRADING_LABEL[factsMeta.grading] ?? factsMeta.grading, factsMeta.gradingNote] as [string, React.ReactNode, string?]] : []),
    ["Updated", b.lastUpdated ? date(b.lastUpdated) : "–"],
    ["Open Index", inIndex ? `${Math.round((100 * inIndex.weight) / total)}% weight` : "Not in index"],
  ];

  return (
    <div className="oa-body no-side">
      <main className="oa-main">
        <section className="oa-bhead">
          <p className="oa-crumb">
            <Link href="/benchmarks">Benchmarks</Link> / {cats.map(categoryLabel).join(" · ")}
            {rel.parent && <> / <Link href={`/benchmarks/${rel.parent.id}`}>{rel.parent.name}</Link></>}
          </p>
          <h1>
            {b.name}
            {b.community && <span className="oa-badge">Community</span>}
            {inIndex && <span className="oa-badge oa-badge-inv">Open Index</span>}
          </h1>
          <p>{b.description}</p>
        </section>

        {(rel.supersededBy || b.stoppedPublishing) && (
          <div className="oa-notice">
            <IconAlertTriangle size={16} stroke={1.8} aria-hidden="true" />
            <span>
              {rel.supersededBy
                ? <>Older version. Replaced by <Link href={`/benchmarks/${rel.supersededBy.id}`}>{rel.supersededBy.name}</Link>.</>
                : <>Stopped updating on {date(b.stoppedPublishing)}. Shown for historical comparison.</>}
            </span>
          </div>
        )}

        {(rel.versions.length > 1 || rel.splits.length > 0 || rel.parent) && (
          <div className="oa-relbar">
            {rel.versions.length > 1 && (
              <div className="oa-relgroup">
                <span className="oa-muted">Versions</span>
                <div className="oa-relchips">
                  {rel.versions.map((v) => (
                    <Link key={v.id} href={`/benchmarks/${v.id}`} aria-current={v.current ? "page" : undefined}>{v.name}</Link>
                  ))}
                </div>
              </div>
            )}
            {(rel.splits.length > 0 || rel.parent) && (
              <div className="oa-relgroup">
                <span className="oa-muted">Boards</span>
                <div className="oa-relchips">
                  <Link href={`/benchmarks/${rel.parent ? rel.parent.id : b.id}`} aria-current={!rel.parent ? "page" : undefined}>
                    {rel.parent ? "Main board" : "Overall"}
                  </Link>
                  {rel.splits.map((s) => (
                    <Link key={s.id} href={`/benchmarks/${s.id}`} aria-current={s.id === b.id ? "page" : undefined}>{s.label}</Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <dl className="oa-facts2">
          {facts.map(([k, v, tip]) => (
            <div key={k}><dt>{k}{tip && <Info text={tip} />}</dt><dd>{v}</dd></div>
          ))}
        </dl>

        {factsMeta.testNote && (
          <p className="oa-muted oa-factnote">
            {factsMeta.testNote.replace(/^Corrected from unknown\.\s*/i, "")}
            {factsMeta.testUrl && <> · <a href={factsMeta.testUrl} rel="noreferrer" className="oa-link">Source</a></>}
          </p>
        )}

        <BenchCharts id={id} name={b.name} unit={b.unit} higher={b.higherIsBetter} score={bars.score} cost={bars.cost} />

        <div className="oa-card oa-mt">
          <div className="oa-mtools">
            <span style={{ fontWeight: 600 }}>Leaderboard</span>
            <span className="oa-muted" style={{ fontSize: 12.5 }}>Best result per model ({rows.length} models){b.costNote ? ` · ${b.costNote}` : ""}</span>
          </div>
          <div className="oa-scroll">
            <table className="oa-table">
              <thead>
                <tr><th style={{ width: 42 }}>#</th><th>Model</th><th>Level</th><th className="num">Score</th><th className="num">Cost / task</th><th>Harness</th></tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={r.modelId}>
                    <td className="oa-muted">{i + 1}</td>
                    <td>
                      <Link href={`/models/${r.modelId}`} className="oa-mname">
                        <LabLogo lab={r.labId} size={17} />
                        <b>{r.name}</b>
                      </Link>
                    </td>
                    <td className="oa-muted">{r.effort === "default" ? "–" : r.effort}</td>
                    <td className="num">
                      <a href={r.sourceUrl} rel="noreferrer" className="oa-ext" title="Open publisher source">
                        <b>{r.value.toFixed(digits)}{UNIT[b.unit]}</b>
                        <IconExternalLink size={11} stroke={1.8} aria-hidden="true" />
                      </a>
                    </td>
                    <td className="num">{r.costUsd != null ? money(r.costUsd) : "–"}</td>
                    <td className="oa-muted">{r.harness ?? "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
