"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { IconCheck, IconLink, IconLock, IconPlus, IconRotate, IconX } from "@tabler/icons-react";
import type { BenchCardData, HomeCharts, HomeData } from "@/lib/bars";
import type { ScoreBench } from "@/lib/views";
import { categoryLabel } from "@/lib/categories";
import { loadCapabilities, loadCharts, loadHome, loadScores, useData } from "@/lib/client-data";
import { decodeChart } from "@/lib/decode";
import { money, moneyAxis, rate, score, secs, unitFormats } from "@/lib/format";
import { blend, decodePicks, encodePicks, type Pick } from "@/lib/blend";
import { barsPng, ChartMenu, Info, Pop, saveCsv, Seg, svgPng, type Bar, type Sort } from "./chart";
import { labColor } from "@/lib/lab-colors";
import { RankBars, ShowAll, useBars } from "./RankBars";
import { Go } from "./Go";
import { ModelsButton } from "./ModelPicker";
import { Scatter, type Point } from "./Scatter";
import { SearchBox } from "./SearchBox";
import { SectionBar } from "./SectionBar";
import { useSelection } from "./Selection";

const SECTIONS = [
  { id: "open-index", label: "Open Index" }, { id: "cost", label: "Cost and speed" }, { id: "capabilities", label: "Capabilities" },
  { id: "your-index", label: "Your index" }, { id: "benchmarks", label: "Benchmarks" }, { id: "community", label: "Community" },
];

function Section({ id, title, info, end, tabs, children }: { id: string; title: ReactNode; info?: string; end?: ReactNode; tabs?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className="oa-sec">
      <div className="oa-sec-h"><h2>{title}{info && <Info text={info} />}</h2><div className="oa-sec-e">{end}</div></div>
      {tabs}
      {children}
    </section>
  );
}

/** Tabs on a wide screen, a menu on a phone. */
function Tabs<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="oa-tabs">
      <div role="tablist" aria-label={label}>{options.map(([v, name]) => <button key={v} type="button" role="tab" aria-selected={v === value} onClick={() => onChange(v)}>{name}</button>)}</div>
      <select className="oa-select" aria-label={label} value={value} onChange={(e) => onChange(e.target.value as T)}>{options.map(([v, name]) => <option key={v} value={v}>{name}</option>)}</select>
    </div>
  );
}

function useBarChart({ id, title, rows, higher = true, format, max }: { id: string; title: string; rows: Bar[]; higher?: boolean; format: (v: number) => string; max?: number }) {
  const [sort, setSort] = useState<Sort>("value"), { bars, total } = useBars(rows, higher, sort);
  return {
    menu: <ChartMenu id={id} title={title} sort={sort} onSort={setSort} onPng={() => barsPng(title, bars, format, labColor)} onCsv={() => saveCsv(title, ["model", "reasoning level", title], bars.map((b) => [b.name, b.effort, b.value]))} />,
    chart: <><RankBars bars={bars} format={format} max={max} /><ShowAll total={total} /></>,
  };
}

function OpenIndex({ rows, size }: { rows: Bar[]; size: number }) {
  const { menu, chart } = useBarChart({ id: "open-index", title: "Open Index", rows, format: score });
  return <Section id="open-index" title="Open Index" end={<><Link href="/methodology" className="oa-quiet">Average of {size} benchmarks</Link>{menu}</>}>{chart}</Section>;
}

/* ---------- cost and speed ---------- */
type Metric = "cost" | "time" | "speed" | "latency";
const METRICS: Record<Metric, { name: string; format: (v: number) => string; axis: (v: number) => string; higher?: boolean; info: string }> = {
  cost: { name: "Cost per task", format: money, axis: moneyAxis, info: "What one Open Index task cost to run, thinking included." },
  time: { name: "Time per task", format: secs, axis: secs, info: "Start to finish on one task, thinking included." },
  speed: { name: "Output speed", format: rate, axis: rate, higher: true, info: "Tokens per second while answering, measured by Artificial Analysis." },
  latency: { name: "Latency", format: secs, axis: secs, info: "Seconds until the first answer token, thinking included. Measured by Artificial Analysis." },
};

function CostSpeed({ charts }: { charts: HomeCharts }) {
  const sel = useSelection();
  const [metric, setMetric] = useState<Metric>("cost"), [basis, setBasis] = useState<"api" | "sub">("api"), [view, setView] = useState<"scatter" | "bars">("scatter");
  const m = METRICS[metric], svg = useRef<SVGSVGElement>(null);
  const rows = metric === "cost" ? (basis === "sub" && charts.costSub.length ? charts.costSub : charts.cost) : charts[metric];
  const name = metric === "cost" && basis === "sub" ? "Cost per task on a subscription" : m.name;
  const points: Point[] = useMemo(() => sel.rows(rows.filter((b) => b.pick != null && b.value > 0), (a, b) => a.pick! > b.pick!).map((b) => ({ ...b, x: b.value, y: b.pick! })), [sel, rows]);
  const bars = useBarChart({ id: "cost", title: name, rows, higher: !!m.higher, format: m.format }), scatter = view === "scatter" && !m.higher;
  return (
    <Section
      id="cost" title="Cost and speed" info={m.info}
      tabs={<div className="oa-tabrow">
        <Tabs label="Metric" value={metric} options={(Object.keys(METRICS) as Metric[]).filter((k) => charts[k].length).map((k) => [k, METRICS[k].name])} onChange={setMetric} />
        {metric === "cost" && charts.costSub.length > 0 && <Seg label="Prices" value={basis} options={[["api", "API"], ["sub", "Subscription"]]} onChange={setBasis} />}
      </div>}
      end={<>
        {!m.higher && <Seg label="Chart" value={view} options={[["scatter", "Against score"], ["bars", "Bars"]]} onChange={setView} />}
        {scatter ? <ChartMenu id="cost" title={name} onPng={() => svgPng(`Open Index against ${name.toLowerCase()}`, svg.current)} onCsv={() => saveCsv(name, ["model", "reasoning level", "Open Index", name], points.map((p) => [p.name, p.effort, p.y, p.x]))} /> : bars.menu}
      </>}
    >
      {scatter ? <Scatter points={points} xName={name} yName="Open Index" formatX={m.axis} svgRef={svg} /> : bars.chart}
    </Section>
  );
}

/* ---------- capabilities ---------- */
function Capabilities({ tabs, first }: { tabs: HomeData["caps"]; first: HomeData["cap"] }) {
  const sel = useSelection(), [at, setAt] = useState(first.id), [asked, setAsked] = useState(false);
  const all = useData(loadCapabilities, asked || !sel.isDefault), cap = all?.find((c) => c.id === at) ?? (at === first.id ? first : null);
  const { menu, chart } = useBarChart({ id: "capabilities", title: tabs.find((t) => t.id === at)!.name, rows: cap?.bars ?? [], format: score });
  return (
    <Section id="capabilities" title="Capabilities" end={menu} tabs={<Tabs label="Capability" value={at} options={tabs.map((t) => [t.id, t.name])} onChange={(id) => { setAsked(true); setAt(id); }} />}>
      {cap ? <>{chart}<p className="oa-from">Average of {cap.benchmarks.map((b, i) => <span key={b.id}>{i > 0 && ", "}<Go href={`/benchmarks/${b.id}`}>{b.name}</Go></span>)}</p></> : <div className="oa-none tall" />}
    </Section>
  );
}

/* ---------- your index ---------- */
const STORE = "oa:your-index";

/** The visitor's own benchmarks and weights: from the link, else saved here, else a starting set. Results of any beyond that set load when needed. */
export function usePicks(starters: ScoreBench[], start: string[]) {
  const initial = useMemo(() => start.map((id) => ({ id, w: 1 })), [start]);
  const [picks, setPicks] = useState<Pick[]>(initial), [want, setWant] = useState(false);
  const scores = useData(loadScores, want) ?? starters;
  useEffect(() => {
    let saved = decodePicks(new URL(window.location.href).searchParams.get("yi"));
    if (!saved.length) try { saved = JSON.parse(localStorage.getItem(STORE) ?? "[]") as Pick[]; } catch { /* unreadable */ }
    if (!saved.length) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the saved picks are only known in the browser
    setPicks(saved);
    if (saved.some((p) => !start.includes(p.id))) setWant(true);
  }, [start]);
  const update = useCallback((next: Pick[]) => {
    setPicks(next);
    try { localStorage.setItem(STORE, JSON.stringify(next)); } catch { /* private mode */ }
  }, []);
  return { scores, picks, setPicks: update, reset: () => update(initial), load: () => setWant(true), custom: JSON.stringify(picks) !== JSON.stringify(initial) };
}

function BenchmarkChooser({ scores, picks, setPicks, reset, onOpen }: { scores: ScoreBench[]; picks: Pick[]; setPicks: (p: Pick[]) => void; reset: () => void; onOpen: () => void }) {
  const [q, setQ] = useState(""), on = new Set(picks.map((p) => p.id)), s = q.trim().toLowerCase();
  const list = scores.filter((b) => !s || `${b.name} ${b.publisher} ${categoryLabel(b.category)}`.toLowerCase().includes(s)).sort((a, b) => Number(on.has(b.id)) - Number(on.has(a.id)));
  return (
    <Pop label="Choose benchmarks" className="oa-btn" panel="oa-picker" onOpen={onOpen} face={<><IconPlus size={15} stroke={1.8} aria-hidden="true" />Benchmarks</>}>{() => <>
      <div className="oa-ppad"><SearchBox value={q} onChange={setQ} placeholder="Search benchmarks" label="Search benchmarks" autoFocus /></div>
      <div className="oa-pscroll">
        {list.slice(0, 80).map((b) => (
          <button key={b.id} type="button" role="checkbox" aria-checked={on.has(b.id)} className="oa-pmodel" data-state={on.has(b.id) ? "on" : "off"} onClick={() => setPicks(on.has(b.id) ? picks.filter((p) => p.id !== b.id) : [...picks, { id: b.id, w: 1 }])}>
            <i className="oa-cb" data-state={on.has(b.id) ? "on" : "off"} aria-hidden="true">{on.has(b.id) && <IconCheck size={11} stroke={3} />}</i>
            <span>{b.name}{b.access === "closed" && <IconLock size={12} stroke={1.8} className="oa-lock" aria-label="Private test set" />}</span><small>{categoryLabel(b.category)}</small>
          </button>
        ))}
        {!list.length && <p className="oa-pnote">No benchmark matches.</p>}
      </div>
      <div className="oa-pfoot">
        <button type="button" onClick={() => setPicks([])} disabled={!picks.length}>Clear</button>
        <button type="button" onClick={reset}><IconRotate size={14} stroke={1.7} aria-hidden="true" />Reset</button>
      </div>
    </>}</Pop>
  );
}

function YourIndex({ starters }: { starters: ScoreBench[] }) {
  const sel = useSelection(), start = useMemo(() => starters.map((s) => s.id), [starters]);
  const { scores, picks, setPicks, reset, load } = usePicks(starters, start);
  const [view, setView] = useState<"score" | "cost" | "both">("score"), [copied, setCopied] = useState(false), [all, setAll] = useState(false);
  const svg = useRef<SVGSVGElement>(null), byId = useMemo(() => new Map(scores.map((b) => [b.id, b])), [scores]);
  const rows = useMemo(() => blend(scores, picks).flatMap((b) => {
    const m = sel.catalog.models[b.model];
    return m && sel.visible(m.id) ? [{ key: m.id, modelId: m.id, name: m.name, labId: m.labId, effort: "default", releaseDate: m.releaseDate, value: +b.score.toFixed(2), cost: b.cost, ...(b.have < picks.length ? { note: `${b.have}/${picks.length}`, tip: `Measured on ${b.have} of ${picks.length} benchmarks` } : {}) }] : [];
  }).sort((a, b) => b.value - a.value), [scores, picks, sel]);
  const priced = rows.filter((r) => r.cost != null && r.cost > 0), kept = (view === "cost" ? priced : rows).slice(0, all ? undefined : 12);
  const bars = view === "cost" ? kept.map((r) => ({ ...r, value: r.cost! })).sort((a, b) => a.value - b.value) : kept, total = picks.reduce((s, p) => s + p.w, 0) || 1;
  const share = () => {
    const url = new URL(window.location.href);
    url.searchParams.set("yi", encodePicks(picks)); url.hash = "your-index";
    navigator.clipboard?.writeText(url.toString()).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1400); }, () => {});
  };
  return (
    <Section id="your-index" title="Your index" info="Percentages count as published. Other scores are scaled between the worst and best model." end={<>
      {priced.length > 0 && <Seg label="Chart" value={view} options={[["score", "Score"], ["cost", "Cost"], ["both", "Score against cost"]]} onChange={setView} />}
      <ChartMenu title="Your index" onPng={() => (view === "both" ? svgPng("Your index against cost", svg.current) : barsPng("Your index", bars, view === "cost" ? money : score, labColor))} onCsv={() => saveCsv("Your index", ["model", "score", "cost per task"], rows.map((r) => [r.name, r.value, r.cost]))} />
    </>}>
      <div className="oa-chips">
        {picks.map((p) => {
          const b = byId.get(p.id);
          return b && (
            <span key={p.id} className="oa-chip">
              <Go href={`/benchmarks/${p.id}`}>{b.name}</Go>
              <select aria-label={`Weight of ${b.name}`} value={p.w} onChange={(e) => setPicks(picks.map((x) => (x.id === p.id ? { ...x, w: +e.target.value } : x)))}>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{Math.round((100 * n) / (total - p.w + n))}%</option>)}</select>
              <button type="button" onClick={() => setPicks(picks.filter((x) => x.id !== p.id))} aria-label={`Remove ${b.name}`}><IconX size={13} stroke={2} /></button>
            </span>
          );
        })}
        <BenchmarkChooser scores={scores} picks={picks} setPicks={setPicks} reset={reset} onOpen={load} />
        {picks.length > 0 && <button type="button" className="oa-btn" onClick={share}><IconLink size={15} stroke={1.7} aria-hidden="true" />{copied ? "Copied" : "Share"}</button>}
      </div>
      {!picks.length ? <p className="oa-none tall">Add a benchmark to start.</p> : !sel.catalogLoaded ? <div className="oa-none tall" />
        : view === "both" ? <Scatter points={priced.map((r) => ({ ...r, x: r.cost!, y: r.value }))} xName="Cost per task" yName="Your index" formatX={moneyAxis} svgRef={svg} />
        : <><RankBars bars={bars} format={view === "cost" ? money : score} />{(view === "cost" ? priced : rows).length > 12 && <button type="button" className="oa-more" onClick={() => setAll(!all)}>{all ? "Show top 12" : `Show all ${(view === "cost" ? priced : rows).length}`}</button>}</>}
    </Section>
  );
}

/* ---------- benchmarks ---------- */
function BenchCard({ c }: { c: BenchCardData }) {
  const f = unitFormats(c.unit);
  return (
    <article className="oa-bcard">
      <h3><Go href={`/benchmarks/${c.id}`}>{c.name}</Go></h3><p>{c.publisher}</p>
      <RankBars layout="rows" bars={c.rows} format={f.value} max={f.max} empty="None of these models has a result." />
    </article>
  );
}

function Benchmarks({ data, count }: { data: HomeData["benchmarks"]; count: number }) {
  const sel = useSelection(), [cat, setCat] = useState("all"), wide = cat !== "all" || !sel.isDefault, all = useData(loadCharts, wide);
  const cards = useMemo(() => (wide && all ? all.charts.filter((c) => !c.community && (cat === "all" || c.categories.includes(cat))).flatMap((c): BenchCardData[] => {
    const rows = sel.rows(decodeChart(all.models, c), (a, b) => (c.higherIsBetter ? a.value > b.value : a.value < b.value)).sort((a, b) => (c.higherIsBetter ? b.value - a.value : a.value - b.value));
    return rows.length ? [{ id: c.id, name: c.name, publisher: c.publisher, category: c.category, unit: c.unit, higher: c.higherIsBetter, rows: rows.slice(0, 5) }] : [];
  }).sort((a, b) => Number(b.rows.length >= 5) - Number(a.rows.length >= 5)).slice(0, 9) : cat === "all" ? data.cards : null), [wide, all, cat, sel, data.cards]);
  return (
    <Section id="benchmarks" title="Benchmarks" end={<>
      <select className="oa-select" aria-label="Category" value={cat} onChange={(e) => setCat(e.target.value)}><option value="all">All categories</option>{data.categories.map((c) => <option key={c} value={c}>{categoryLabel(c)}</option>)}</select>
      <Link href={cat === "all" ? "/benchmarks" : `/benchmarks?c=${cat}`} className="oa-btn">All {cat === "all" ? count : categoryLabel(cat).toLowerCase()} benchmarks</Link>
    </>}>
      {cards ? <div className="oa-bgrid">{cards.map((c) => <BenchCard key={c.id} c={c} />)}</div> : <div className="oa-none tall" />}
    </Section>
  );
}

function Community({ cards }: { cards: BenchCardData[] }) {
  return (
    <Section id="community" title="Community benchmarks" end={<Link href="/contribute" className="oa-btn"><IconPlus size={15} stroke={1.8} aria-hidden="true" />Add yours</Link>}>
      <div className="oa-bgrid">{cards.map((c) => <BenchCard key={c.id} c={c} />)}</div>
    </Section>
  );
}

export function Home({ data }: { data: HomeData }) {
  const sel = useSelection(), charts = useData(loadHome, !sel.isDefault) ?? data.charts;
  return <>
    <SectionBar items={SECTIONS}><ModelsButton onOpen={() => { void loadHome(); void loadCapabilities(); }} /></SectionBar>
    <OpenIndex rows={charts.index} size={data.size} />
    <CostSpeed charts={charts} />
    <Capabilities tabs={data.caps} first={data.cap} />
    <YourIndex starters={data.starters} />
    <Benchmarks data={data.benchmarks} count={data.stats.benchmarks} />
    <Community cards={data.benchmarks.community} />
  </>;
}
