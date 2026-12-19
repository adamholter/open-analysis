import type { Metadata } from "next";
import Link from "next/link";
import { Toc } from "@/components/oa/Toc";
import { OPEN_INDEX, benchmarkById, benchmarkRows, publisherOf, snapshot } from "@/lib/data";
import { REPO } from "@/lib/site";
import { categoryLabel } from "@/lib/categories";
import { capabilityIndexes } from "@/lib/views";

export const metadata: Metadata = { title: "Methodology" };

const SECTIONS = [
  { id: "what", label: "Overview" },
  { id: "index", label: "The Open Index" },
  { id: "score", label: "Scoring rules" },
  { id: "missing", label: "Missing results" },
  { id: "levels", label: "Reasoning levels" },
  { id: "capabilities", label: "Capability indexes" },
  { id: "your-index", label: "Your index" },
  { id: "cost", label: "Cost and speed" },
  { id: "tasks", label: "Test set visibility" },
  { id: "community", label: "Community benchmarks" },
  { id: "sources", label: "Data pipeline" },
  { id: "limits", label: "Limits" },
];

export default function Methodology() {
  const snap = snapshot();
  const total = OPEN_INDEX.benchmarks.reduce((s, b) => s + b.weight, 0);
  const caps = capabilityIndexes();
  return (
    <div className="oa-body">
      <Toc items={SECTIONS} />
      <main className="oa-main">
        <article className="oa-prose" style={{ paddingBottom: "40vh" }}>
          <h1 style={{ fontSize: 32, color: "var(--ink)" }}>Methodology</h1>
          <p>How every score, cost figure, and ranking on Open Analysis is computed. Data as of {snap.date}.</p>

          <h2 id="what">Overview</h2>
          <p>Open Analysis collects public AI benchmarks from Artificial Analysis, labs, independent researchers, and community pull requests. It publishes one fixed, inspectable composite (the Open Index) alongside per-capability indexes and an interactive custom blender. Every score links to its publisher.</p>

          <h2 id="index">The Open Index</h2>
          <p>The {OPEN_INDEX.name} (v{OPEN_INDEX.version}) is an equal-weight average of {OPEN_INDEX.benchmarks.length} current benchmarks from independent publishers. The specification lives in <a href={`${REPO}/blob/main/open-index.json`}><code>open-index.json</code></a> and changes only by pull request.</p>
          <div className="oa-scroll">
            <table className="oa-table">
              <thead><tr><th>Benchmark</th><th>Publisher</th><th>Category</th><th className="num">Weight</th><th className="num">Models</th></tr></thead>
              <tbody>
                {OPEN_INDEX.benchmarks.map((x) => {
                  const b = benchmarkById(x.id);
                  return (
                    <tr key={x.id}>
                      <td>{b ? <Link href={`/benchmarks/${x.id}`}>{b.name}</Link> : x.id}</td>
                      <td>{b ? publisherOf(b) : "–"}</td>
                      <td>{b ? categoryLabel(b.category) : "–"}</td>
                      <td className="num">{Math.round((100 * x.weight) / total)}%</td>
                      <td className="num">{benchmarkRows(x.id).length}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <h2 id="score">Scoring rules</h2>
          <ol>
            <li><b>Variant identity.</b> The ranked unit is a model at a specific reasoning effort. Charts show each model at its highest-scoring allowed level unless you switch the picker to All levels.</li>
            <li><b>Published scales.</b> Percentages remain percentages. Elo ratings convert to win rates against the median model. Scores are never rescaled so the leader reads 100.</li>
            <li><b>Coverage floor.</b> A model enters the Open Index only when measured results cover at least {OPEN_INDEX.strictness}% of the index weight.</li>
            <li><b>Release window.</b> Charts default to models released within 3 months. Widening the window to 6 or 12 months in the picker adds older models without changing scores.</li>
          </ol>

          <h2 id="missing">Missing results</h2>
          <p>When a qualifying model lacks a single benchmark, the engine estimates that cell from the same model at another reasoning effort (calibrated on benchmarks where both efforts ran) or from peer models released around the same date. Estimated cells never count toward the {OPEN_INDEX.strictness}% coverage floor.</p>
          <p>Columns with partial coverage show a small fraction (such as <code>9/10</code>) above the bar. Use the Coverage filter in the model picker to require full 10/10 measurement.</p>

          <h2 id="levels">Reasoning levels</h2>
          <p>Models with configurable thinking budgets (none, minimal, low, medium, high, xhigh, max) are measured per effort level. No reasoning is excluded by default on the charts; toggle individual levels in the model picker.</p>

          <h2 id="capabilities">Capability indexes</h2>
          <p>Each capability index averages up to 6 best-covered current primary benchmarks in that category, capped at 2 per publisher. Current categories ({caps.length}): {caps.map((c) => c.name.replace(/ Index$/, "")).join(", ")}.</p>

          <h2 id="your-index">Your index</h2>
          <p>Build your own weighted mix on the overview page. Percent benchmarks stay on 0-100; other units normalize between the worst and best model. Picks stay in your browser and export via a shareable URL.</p>

          <h2 id="cost">Cost and speed</h2>
          <p>Cost per task is the measured dollar cost to run an Open Index task, not the price per million tokens. A reasoning model with cheaper tokens can cost more per task if it spends 10x more output tokens thinking. Switch between API list prices and effective subscription plan cost (from Priors&apos; measured plan usage) directly above the cost charts.</p>
          <p>Time per task measures end-to-end duration including thinking time. Output speed (tokens per second) and time to first token come from Artificial Analysis.</p>

          <h2 id="tasks">Test set visibility</h2>
          <p>Benchmarks are labeled Public (scored tasks and graders are published), Partial (some scored tasks are held back), or Private (scored set is unreleased or live blind votes), verified against each publisher&apos;s documentation in Priors&apos; benchmark facts database.</p>

          <h2 id="community">Community benchmarks</h2>
          <p>Anyone can add a benchmark with one pull request containing <code>benchmark.json</code> and <code>results.csv</code>. Automated CI validates model names, reasoning levels, and score ranges. <Link href="/contribute">Submit a benchmark</Link>.</p>

          <h2 id="sources">Data pipeline</h2>
          <p>Public benchmarks come from the open-source scrapers in <a href="https://github.com/adamholter/priors">Priors</a>, which run every two hours. Open Analysis merges <code>community/</code> benchmarks on top and runs Priors&apos; columnar ranking engine.</p>

          <h2 id="limits">Limits</h2>
          <ul>
            <li>Publishers run models with different harnesses, prompts, and sampling dates.</li>
            <li>Cross-source model names rely on canonical aliases; report mismatches on GitHub.</li>
            <li>A benchmark with few models can shift a capability average disproportionately.</li>
          </ul>
        </article>
      </main>
    </div>
  );
}
