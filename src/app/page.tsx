import Link from "next/link";
import { SideNav } from "@/components/oa/SideNav";
import { Benchmarks, BuildIndex, Capabilities, Community, CostSpeed, IndexSection } from "@/components/oa/Home";
import { homeData } from "@/lib/bars";
import { date } from "@/lib/format";

const SECTIONS = [
  { id: "intelligence", label: "Open Index" },
  { id: "cost", label: "Cost & speed" },
  { id: "capabilities", label: "Capabilities" },
  { id: "your-index-section", label: "Your index" },
  { id: "benchmarks", label: "Benchmarks" },
  { id: "community", label: "Community" },
];

function Head({ title, desc, end }: { title: string; desc?: React.ReactNode; end?: React.ReactNode }) {
  return <div className="oa-sech"><div><h2>{title}</h2>{desc && <p>{desc}</p>}</div>{end && <div className="oa-sech-end">{end}</div>}</div>;
}

export default function Home() {
  const d = homeData();
  return (
    <div className="oa-body">
      <SideNav items={SECTIONS} />
      <main className="oa-main">
        <section className="oa-hero">
          <h1>Open AI model rankings</h1>
          <p>
            {d.stats.benchmarks} benchmarks across {d.stats.models} models from Artificial Analysis, labs, independent researchers, and the community. Every score links to its source.
          </p>
          <div className="oa-hero-meta">
            <span>{d.stats.results.toLocaleString("en-US")} results</span>
            <span>Updated {date(d.stats.date)}</span>
            <Link href="/models">Browse models</Link>
            <Link href="/benchmarks">All benchmarks</Link>
          </div>
        </section>

        <section id="intelligence" className="oa-section">
          <IndexSection data={d.index} />
        </section>

        <section id="cost" className="oa-section">
          <Head title="Cost and speed" desc="Measured cost and end-to-end time per Open Index task, plus output speed and latency." />
          <CostSpeed cost={d.cost} time={d.time} speed={d.speed} latency={d.latency} />
        </section>

        <section id="capabilities" className="oa-section">
          <Head title="Capabilities" desc="Each index averages the best-covered current benchmarks in its category, at most two per publisher." />
          <Capabilities tabs={d.capTabs} initial={d.initialCap} />
        </section>

        <section id="your-index-section" className="oa-section">
          <Head title="Your index" desc="Pick benchmarks and weights to build your own score, saved locally and shareable by link." />
          <BuildIndex initialScores={d.starterScores} />
        </section>

        <section id="benchmarks" className="oa-section">
          <Head title="Benchmarks" desc="Current public benchmarks grouped by what they measure." end={<Link href="/benchmarks" className="oa-btn sm">All {d.stats.benchmarks} benchmarks</Link>} />
          <Benchmarks data={d.benchmarks} />
        </section>

        <section id="community" className="oa-section">
          <Head title="Community benchmarks" desc="Benchmarks contributed by pull request, sitting beside published evaluations." end={<Link href="/contribute" className="oa-btn sm">Add benchmark</Link>} />
          <Community data={d.benchmarks.initial} />
        </section>
      </main>
    </div>
  );
}
