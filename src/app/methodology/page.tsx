import type { Metadata } from "next";
import Link from "next/link";
import { OPEN_INDEX, benchmarkById, benchmarkRows, publisherOf, snapshot } from "@/lib/data";
import { date } from "@/lib/format";
import { REPO } from "@/lib/site";
import { categoryLabel } from "@/lib/categories";
import { capabilityIndexes } from "@/lib/views";

export const metadata: Metadata = { title: "Methods" };

export default function Methodology() {
  const total = OPEN_INDEX.benchmarks.reduce((s, b) => s + b.weight, 0);
  const caps = capabilityIndexes(), publishers = new Set(OPEN_INDEX.benchmarks.flatMap((x) => { const b = benchmarkById(x.id); return b ? [publisherOf(b)] : []; })).size;
  return (
    <main className="oa-main">
      <section className="oa-top"><h1>Methods</h1></section>
      <article className="oa-prose">
        <h2 id="index">Open Index</h2>
        <p>An equal-weight average of {OPEN_INDEX.benchmarks.length} benchmarks from {publishers} publishers. The list lives in <a href={`${REPO}/blob/main/open-index.json`}>open-index.json</a> (v{OPEN_INDEX.version}) and changes only by pull request.</p>
        <table className="oa-table">
          <thead><tr><th>Benchmark</th><th className="opt">Publisher</th><th className="opt">Category</th><th className="num">Weight</th><th className="num">Models</th></tr></thead>
          <tbody>
            {OPEN_INDEX.benchmarks.map((x) => {
              const b = benchmarkById(x.id);
              return (
                <tr key={x.id}>
                  <td>{b ? <Link href={`/benchmarks/${x.id}`}>{b.name}</Link> : x.id}</td>
                  <td className="opt">{b ? publisherOf(b) : "–"}</td>
                  <td className="opt">{b ? categoryLabel(b.category) : "–"}</td>
                  <td className="num">{Math.round((100 * x.weight) / total)}%</td>
                  <td className="num">{benchmarkRows(x.id).length}</td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <h2 id="score">Scores</h2>
        <ul>
          <li>Each model is scored separately at each reasoning level. Charts show its best level unless you pick Every level.</li>
          <li>Percent scores stay as published. Elo ratings become the win rate against the median model. Nothing is rescaled to make the leader 100.</li>
          <li>A model is ranked once it has results for at least {OPEN_INDEX.strictness}% of the index weight.</li>
          <li>Charts start with models from the last 3 months. A longer window adds models and changes no scores.</li>
        </ul>

        <h2 id="missing">Missing results</h2>
        <p>A missing result is estimated from the same model at another reasoning level, or from models released around the same time. Estimates never count toward the {OPEN_INDEX.strictness}%. A model with gaps shows how many benchmarks it ran, such as 7/10, and the Coverage filter can hide it.</p>

        <h2 id="capabilities">Capability indexes</h2>
        <p>Each one averages up to 6 of the best-covered current benchmarks in its category, with at most 2 from one publisher: {caps.map((c) => c.name.replace(/ Index$/, "")).join(", ")}.</p>

        <h2 id="your-index">Your index</h2>
        <p>Pick benchmarks and set their weights. Percent benchmarks keep their 0 to 100 scale; other units are placed between the worst and best model. Your picks stay in your browser and in the link you share.</p>

        <h2 id="cost">Cost and speed</h2>
        <p>Cost per task is what it cost to run one Open Index task, so a cheap model that thinks for longer can cost more. It can use API prices or what a subscription works out to, from plan usage measured by Priors.</p>
        <p>Time per task includes thinking. Output speed and time to first token come from Artificial Analysis.</p>

        <h2 id="quality">Benchmark order</h2>
        <p>Benchmarks are listed by Priors&apos; quality score: room left to improve, how private the test set is, how answers are graded, age, size, how many models it covers and how fast it adds new ones.</p>

        <h2 id="tasks">Test sets</h2>
        <p>Public means the scored tasks and graders are published. Partial means some are held back. Private means the scored set is unreleased or uses live blind votes.</p>

        <h2 id="community">Community benchmarks</h2>
        <p>Anyone can <Link href="/contribute">add a benchmark</Link> with one pull request. Automated checks validate model names, reasoning levels and score ranges.</p>

        <h2 id="sources">Data</h2>
        <p>Results are collected by <a href="https://github.com/adamholter/priors">Priors</a> and merged with the community benchmarks. This copy is from {date(snapshot().date)}. Publishers use different harnesses, prompts and dates, and every score links to its source.</p>
      </article>
    </main>
  );
}
