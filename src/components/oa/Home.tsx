"use client";
import Link from "next/link";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { IconCheck, IconLink, IconLock, IconPlus, IconRotate, IconX } from "@tabler/icons-react";
import type { CapabilityData, HomeData } from "@/lib/bars";
import type { BenchmarkChart, BenchmarkCharts, ChartModel, ScoreBench } from "@/lib/views";
import { categoryDescription, categoryLabel } from "@/lib/categories";
import { loadAllBenchmarks, loadAllCaps, loadScoreTable } from "@/lib/client-data";
import { money, moneyAxis, rate, score, secs, unitFormats } from "@/lib/format";
import { blend, decodePicks, encodePicks, type Pick } from "@/lib/blend";
import { useLightDismiss } from "@/lib/useLightDismiss";
import { BarCard, ChartCard, HBars, Info, saveCsv, savePng, type Bar } from "./Bars";
import { RankCard } from "./RankColumns";
import { Scatter, ScatterCard, type Point } from "./Scatter";
import { useSelection } from "./Selection";
import { SearchBox } from "./SearchBox";

/* ---------- Open Index ---------- */
export function IndexSection({ data }: { data: HomeData["index"] }) {
  return (
    <RankCard
      id="open-index"
      title="Open Index"
      rows={data.bars}
      format={score}
      max={100}
      valueName="Open Index"
      desc={<>Equal-weight average of {data.size} independent benchmarks · higher is better · <Link href="/methodology">Methodology</Link></>}
      info={`Benchmarks: ${data.benchmarks.map((b) => b.name).join(", ")}. Click any column to open its model page.`}
    />
  );
}

/* ---------- Cost & Speed (unified Priors-style chart tabs) ---------- */
type MetricTab = "cost" | "time" | "speed" | "latency";

export function CostSpeed({ cost, time, speed, latency }: {
  cost: HomeData["cost"];
  time: Bar[];
  speed: Bar[];
  latency: Bar[];
}) {
  const [tab, setTab] = useState<MetricTab>("cost");
  const [basis, setBasis] = useState<"api" | "sub">("api");
  const hasSub = cost.sub.length > 0;
  const activeCost = basis === "sub" && hasSub ? cost.sub : cost.api;
  const costPoints: Point[] = useMemo(
    () => activeCost.filter((b) => b.pick != null).map((b) => ({ key: b.key, modelId: b.modelId, name: b.name, labId: b.labId, effort: b.effort, releaseDate: b.releaseDate, x: b.value, y: b.pick! })),
    [activeCost],
  );
  const timePoints: Point[] = useMemo(
    () => time.filter((b) => b.pick != null && b.value > 0).map((b) => ({ key: b.key, modelId: b.modelId, name: b.name, labId: b.labId, effort: b.effort, releaseDate: b.releaseDate, x: b.value, y: b.pick! })),
    [time],
  );

  const tabs: [MetricTab, string, boolean][] = [
    ["cost", "Cost per task", cost.api.length > 0],
    ["time", "Time per task", time.length > 0],
    ["speed", "Output speed", speed.length > 0],
    ["latency", "Latency", latency.length > 0],
  ];

  const basisSwitch = hasSub ? (
    <div className="oa-seg" role="group" aria-label="Pricing basis">
      <button type="button" aria-pressed={basis === "api"} onClick={() => setBasis("api")} title="API list prices per task">API prices</button>
      <button type="button" aria-pressed={basis === "sub"} onClick={() => setBasis("sub")} title="Effective cost per task on each lab's subscription plan">Subscription</button>
    </div>
  ) : null;

  return (
    <div className="oa-stack">
      <div className="oa-tabrow">
        <div className="oa-tabs" role="tablist" aria-label="Cost and speed metrics">
          {tabs.filter(([, , ok]) => ok).map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{label}</button>
          ))}
        </div>
        {tab === "cost" && basisSwitch}
      </div>

      {tab === "cost" && (
        <div className="oa-stack">
          <ScatterCard
            id="cost-vs-intelligence"
            title={basis === "sub" ? "Open Index vs. subscription cost per task" : "Open Index vs. API cost per task"}
            points={costPoints}
            xName={basis === "sub" ? "Subscription cost per task" : "API cost per task"}
            yName="Open Index"
            formatX={moneyAxis}
            height={420}
            desc="Up and to the left is better · dotted line marks the Pareto frontier"
            info={basis === "sub" ? "Effective cost per task on each lab's subscription plan, from Priors' measured plan usage." : "Measured cost to complete an Open Index task at API list prices, not per-token price."}
          />
          <BarCard
            id="cost-per-task"
            title={basis === "sub" ? "Subscription cost per task" : "API cost per task"}
            rows={activeCost}
            better="lower"
            format={money}
            axis={moneyAxis}
            canLog
            valueName="Cost per task (USD)"
            desc={basis === "sub" ? "Effective task cost on each lab's subscription plan · lower is better" : "Measured cost per task at API list prices · lower is better"}
          />
        </div>
      )}

      {tab === "time" && (
        <div className="oa-stack">
          <ScatterCard
            id="time-vs-intelligence"
            title="Open Index vs. time per task"
            points={timePoints}
            xName="Time per task"
            yName="Open Index"
            formatX={secs}
            height={400}
            desc="Up and to the left is better · includes reasoning time"
          />
          <BarCard
            id="time-per-task"
            title="Time per task"
            rows={time}
            better="lower"
            format={secs}
            axis={secs}
            canLog
            valueName="Seconds per task"
            desc="End-to-end time to finish a task, thinking included · lower is better"
          />
        </div>
      )}

      {tab === "speed" && (
        <BarCard
          id="output-speed"
          title="Output speed"
          rows={speed}
          better="higher"
          format={rate}
          valueName="Tokens per second"
          desc="Tokens per second while answering · higher is better"
          info="Measured by Artificial Analysis on each lab's API."
        />
      )}

      {tab === "latency" && (
        <BarCard
          id="time-to-first-token"
          title="Time to first token"
          rows={latency}
          better="lower"
          format={secs}
          axis={secs}
          canLog
          valueName="Seconds"
          desc="Seconds until the first answer token · lower is better"
          info="Reasoning models think before outputting tokens, so latency includes thinking time."
        />
      )}
    </div>
  );
}

/* ---------- Capabilities (lazy-loads tabs 2..12 from /data/caps.json) ---------- */
export function Capabilities({ tabs, initial }: { tabs: HomeData["capTabs"]; initial: CapabilityData | null }) {
  const [active, setActive] = useState(initial?.id ?? tabs[0]?.id);
  const [all, setAll] = useState<CapabilityData[] | null>(initial ? [initial] : null);
  const [loading, setLoading] = useState(false);

  const pick = (id: string) => {
    setActive(id);
    if (all?.some((c) => c.id === id)) return;
    setLoading(true);
    loadAllCaps().then((list) => { setAll(list); setLoading(false); }).catch(() => setLoading(false));
  };

  const cap = all?.find((c) => c.id === active) ?? initial;
  const meta = tabs.find((t) => t.id === active) ?? tabs[0];
  if (!meta) return null;

  return (
    <div className="oa-stack">
      <div className="oa-tabs" role="tablist" aria-label="Capabilities">
        {tabs.map((c) => (
          <button key={c.id} type="button" role="tab" aria-selected={c.id === active} title={c.description} onClick={() => pick(c.id)}>
            {c.name}
          </button>
        ))}
      </div>
      {cap && cap.id === active ? (
        <>
          <RankCard
            key={cap.id}
            id={`cap-${cap.id}`}
            title={`${cap.name} index`}
            rows={cap.bars}
            format={score}
            max={100}
            valueName={`${cap.name} index`}
            desc={<>{cap.description}. Average of {cap.benchmarks.length} benchmarks.</>}
          />
          <div className="oa-blist">
            {cap.benchmarks.map((b) => (
              <Link key={b.id} href={`/benchmarks/${b.id}`} className="oa-bitem" title={b.description}>
                <b>{b.name}{b.access === "closed" && <IconLock size={11} stroke={2} className="oa-lock" aria-label="Private test set" />}</b>
                <small>{b.publisher} · {Math.round(b.share)}% weight</small>
                <span>{b.description}</span>
              </Link>
            ))}
          </div>
        </>
      ) : (
        <div className="oa-card"><div className="oa-chempty" style={{ height: 300 }}>{loading ? `Loading ${meta.name}…` : "Select a capability."}</div></div>
      )}
    </div>
  );
}

/* ---------- Build your index (lazy-loads full /data/scores.json on demand) ---------- */
const STORE = "oa:your-index";
const STARTER = ["aa-terminalbench-v4-1", "arc-agi-2", "simplebench"];

export function usePicks(initialScores: ScoreBench[]) {
  const [scores, setScores] = useState<ScoreBench[]>(initialScores);
  const [fullLoaded, setFullLoaded] = useState(false);
  const [picks, setPicks] = useState<Pick[]>(() => STARTER.map((id) => ({ id, w: 1 })));
  const [loaded, setLoaded] = useState(false);

  const ensureFull = useCallback(() => {
    if (fullLoaded) return;
    loadScoreTable().then((all) => { setScores(all); setFullLoaded(true); }).catch(() => {});
  }, [fullLoaded]);

  useEffect(() => {
    const fromUrl = decodePicks(new URL(window.location.href).searchParams.get("yi"));
    let saved: Pick[] = [];
    try { saved = JSON.parse(localStorage.getItem(STORE) ?? "[]") as Pick[]; } catch { /* ignore */ }
    const start = fromUrl.length ? fromUrl : saved.length ? saved : STARTER.map((id) => ({ id, w: 1 }));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate saved/URL picks once on mount
    setPicks(start);
    setLoaded(true);
    const known = new Set(initialScores.map((b) => b.id));
    if (start.some((p) => !known.has(p.id))) ensureFull();
  }, [initialScores, ensureFull]);

  const update = useCallback((next: Pick[]) => {
    setPicks(next);
    try { localStorage.setItem(STORE, JSON.stringify(next)); } catch { /* private mode */ }
  }, []);

  return { scores, picks, setPicks: update, loaded, fullLoaded, ensureFull };
}

function BenchmarkChooser({ scores, picks, setPicks, onOpen }: { scores: ScoreBench[]; picks: Pick[]; setPicks: (p: Pick[]) => void; onOpen: () => void }) {
  const sel = useSelection();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const deferredQ = useDeferredValue(q);
  const root = useRef<HTMLDivElement>(null);
  useLightDismiss(root, useCallback(() => setOpen(false), []));
  const on = new Set(picks.map((p) => p.id));
  const s = deferredQ.trim().toLowerCase();
  const list = scores.filter((b) => sel.benchOk(b.access) && (!s || `${b.name} ${b.publisher} ${categoryLabel(b.category)}`.toLowerCase().includes(s)));
  const toggle = (id: string) => setPicks(on.has(id) ? picks.filter((p) => p.id !== id) : [...picks, { id, w: 1 }]);
  return (
    <div ref={root} className="oa-pwrap">
      <button type="button" className="oa-pbtn" aria-expanded={open} onClick={() => { if (!open) onOpen(); setOpen(!open); }}>
        <span>Benchmarks · <b>{picks.length}</b></span>
      </button>
      {open && (
        <div className="oa-picker" data-align="left" role="dialog" aria-label="Choose benchmarks" style={{ maxHeight: 440 }}>
          <div className="oa-ppad"><SearchBox value={q} onChange={setQ} placeholder="Search benchmarks, publishers, categories" label="Search benchmarks" autoFocus /></div>
          <div className="oa-pscroll">
            <div className="oa-plist">
              {list.slice(0, 120).map((b) => {
                const ticked = on.has(b.id);
                return (
                  <button key={b.id} type="button" role="checkbox" aria-checked={ticked} className="oa-pmodel" data-state={ticked ? "on" : "off"} onClick={() => toggle(b.id)} title={b.description}>
                    <i className="oa-cb" data-state={ticked ? "on" : "off"} aria-hidden="true">{ticked && <IconCheck size={11} stroke={3} />}</i>
                    <span>{b.name}{b.access === "closed" && <IconLock size={11} stroke={2} className="oa-lock" aria-label="Private test set" />}</span>
                    <small>{categoryLabel(b.category)} · {b.cells.length}</small>
                  </button>
                );
              })}
              {!list.length && <p className="oa-pnote">No benchmark matches.</p>}
            </div>
          </div>
          <div className="oa-pfoot" style={{ gridTemplateColumns: "1fr 1fr" }}>
            <button type="button" onClick={() => setPicks([])} disabled={!picks.length}><IconX size={14} stroke={1.7} aria-hidden="true" />Clear</button>
            <button type="button" onClick={() => setPicks(STARTER.map((id) => ({ id, w: 1 })))}><IconRotate size={14} stroke={1.7} aria-hidden="true" />Starter set</button>
          </div>
        </div>
      )}
    </div>
  );
}

export function BuildIndex({ initialScores }: { initialScores: ScoreBench[] }) {
  const sel = useSelection();
  const { scores, picks, setPicks, loaded, ensureFull } = usePicks(initialScores);
  const [copied, setCopied] = useState(false);
  const svg = useRef<SVGSVGElement | null>(null);
  const byId = useMemo(() => new Map(scores.map((b) => [b.id, b])), [scores]);
  const models = sel.catalog.models;
  const blended = useMemo(() => blend(scores, picks), [scores, picks]);
  const visible = blended.filter((b) => { const m = models[b.model]; return m && sel.visible(m.id); });
  const bars: Bar[] = visible
    .map((b) => { const m = models[b.model]; return { key: m.id, modelId: m.id, name: m.name, labId: m.labId, effort: "default", value: +b.score.toFixed(1), releaseDate: m.releaseDate, tip: [`Results on ${b.have} of ${picks.length} benchmarks`] }; })
    .sort((a, b) => b.value - a.value)
    .slice(0, sel.bars === "all" ? undefined : 15);
  const costBars: Bar[] = visible
    .filter((b) => b.cost != null)
    .map((b) => { const m = models[b.model]; return { key: m.id, modelId: m.id, name: m.name, labId: m.labId, effort: "default", value: b.cost!, releaseDate: m.releaseDate }; })
    .sort((a, b) => a.value - b.value)
    .slice(0, sel.bars === "all" ? undefined : 13);
  const points: Point[] = visible
    .filter((b) => b.cost != null && b.cost > 0)
    .map((b) => { const m = models[b.model]; return { key: m.id, modelId: m.id, name: m.name, labId: m.labId, effort: "default", x: b.cost!, y: b.score }; });

  const share = () => {
    const url = new URL(window.location.href);
    url.searchParams.set("yi", encodePicks(picks));
    url.hash = "your-index";
    navigator.clipboard?.writeText(url.toString()).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1400); }, () => {});
  };
  const setW = (id: string, w: number) => setPicks(picks.map((p) => (p.id === id ? { ...p, w } : p)));
  const total = picks.reduce((s, p) => s + p.w, 0) || 1;

  return (
    <div className="oa-stack">
      <ChartCard
        id="your-index"
        title="Your index"
        models
        desc="Pick benchmarks and weights; each model is scored on 0-100 and averaged. Saved locally."
        info="Percent benchmarks stay as published; other units scale between the lowest and highest model."
        extra={<><BenchmarkChooser scores={scores} picks={picks} setPicks={setPicks} onOpen={ensureFull} /><button type="button" className="oa-btn sm" onClick={share} disabled={!picks.length}><IconLink size={14} stroke={1.7} aria-hidden="true" />{copied ? "Copied" : "Share"}</button></>}
        onPng={() => savePng(svg.current, "Your index")}
        onCsv={() => saveCsv("Your index", ["rank", "model", "score"], bars.map((b, i) => [i + 1, b.name, b.value]))}
      >
        <div className="oa-wchips" aria-label="Benchmarks and weights">
          {picks.map((p) => {
            const b = byId.get(p.id);
            return b && (
              <span key={p.id} className="oa-wchip" title={b.description}>
                <b>{b.name}</b>
                <small>{Math.round((100 * p.w) / total)}%</small>
                <select aria-label={`Weight of ${b.name}`} value={p.w} onChange={(e) => setW(p.id, +e.target.value)}>
                  {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>×{n}</option>)}
                </select>
                <button type="button" onClick={() => setPicks(picks.filter((x) => x.id !== p.id))} aria-label={`Remove ${b.name}`}><IconX size={12} stroke={2} /></button>
              </span>
            );
          })}
          {loaded && !picks.length && <span className="oa-muted">No benchmarks picked yet.</span>}
        </div>
        <HBars bars={bars} rows={sel.bars === "all" ? 0 : 12} format={score} max={100} aria="Your index by model" svgRef={svg} empty={picks.length ? "No selected model has results on these benchmarks." : "Pick benchmarks to build your index."} />
      </ChartCard>
      {costBars.length > 0 && (
        <div className="oa-grid2">
          <ChartCard title="Your index: cost per task" desc="Weighted across results that report a cost · lower is better" models={false}>
            <HBars bars={costBars} rows={sel.bars === "all" ? 0 : 10} format={money} aria="Cost per task for your index" empty="None of these results reports a cost." />
          </ChartCard>
          <ChartCard title="Your index vs. cost" desc="Up and to the left is better" models={false}>
            <Scatter points={points} xName="Cost per task" yName="Your index" formatX={moneyAxis} height={320} log />
          </ChartCard>
        </div>
      )}
    </div>
  );
}

/* ---------- Benchmarks grid (initial 12 SSR, loads /data/benchmarks.json on category click or Show all) ---------- */
export function decode(models: ChartModel[], c: BenchmarkChart): Bar[] {
  return c.points.map(([i, effort, value]) => {
    const m = models[i];
    return { key: `${m.id}@${effort}`, modelId: m.id, name: m.name, labId: m.labId, effort, value, ...(m.releaseDate ? { releaseDate: m.releaseDate } : {}) };
  });
}

function BenchCard({ c, bars }: { c: BenchmarkChart; bars: Bar[] }) {
  const sel = useSelection();
  const f = unitFormats(c.unit);
  const n = new Set(sel.rows(bars).map((b) => b.modelId)).size;
  return (
    <BarCard
      small models={false} id={`b-${c.id}`} limit={8} rows={bars} better={c.higherIsBetter ? "higher" : "lower"}
      format={f.value} axis={f.axis} max={f.max} title={c.name} valueName={c.name}
      extra={<span className="oa-cnote" title="Selected models with a result">{n} of {sel.shown.length}</span>}
      desc={<><Link href={`/benchmarks/${c.id}`}>{c.publisher}</Link> · {categoryLabel(c.category)}{c.access === "closed" && <> · <IconLock size={11} stroke={2} className="oa-lock" aria-label="Private test set" /> private</>}{c.community && <span className="oa-badge">Community</span>}</>}
      info={c.description}
    />
  );
}

export function Benchmarks({ data, initial = 12 }: { data: HomeData["benchmarks"]; initial?: number }) {
  const sel = useSelection();
  const [cat, setCat] = useState<string | null>(null);
  const [limit, setLimit] = useState(initial);
  const [full, setFull] = useState<BenchmarkCharts | null>(null);
  const [loading, setLoading] = useState(false);

  const ensureFull = useCallback(() => {
    if (full || loading) return;
    setLoading(true);
    loadAllBenchmarks().then((d) => { setFull(d); setLoading(false); }).catch(() => setLoading(false));
  }, [full, loading]);

  const source = full ?? data.initial;
  const all = useMemo(() => source.charts.filter((c) => !c.community).map((c) => ({ c, bars: decode(source.models, c) })), [source]);
  const live = all.filter((x) => sel.benchOk(x.c.access));
  const shown = live.filter((x) => !cat || x.c.categories.includes(cat));
  const totalCount = full ? shown.length : cat ? (data.categoryCounts.find(([k]) => k === cat)?.[1] ?? shown.length) : data.totalPrimary;

  return (
    <div className="oa-stack">
      <div className="oa-tabs" role="tablist" aria-label="Benchmark categories">
        <button type="button" role="tab" aria-selected={!cat} onClick={() => { setCat(null); setLimit(initial); }}>All <small>{data.totalPrimary}</small></button>
        {data.categoryCounts.map(([c, n]) => (
          <button key={c} type="button" role="tab" aria-selected={cat === c} title={categoryDescription(c)} onClick={() => { setCat(c); setLimit(initial); ensureFull(); }}>
            {categoryLabel(c)} <small>{n}</small>
          </button>
        ))}
      </div>
      <p className="oa-muted oa-catdesc">{cat ? categoryDescription(cat) : "Current benchmarks with results for at least 8 recent models. Click any card's publisher link or bar for full results."}</p>
      {loading && !shown.length ? (
        <div className="oa-card"><div className="oa-chempty" style={{ height: 220 }}>Loading benchmarks…</div></div>
      ) : !shown.length ? (
        <p className="oa-muted">No benchmark matches the active filters. <button type="button" className="oa-link" onClick={sel.reset}>Reset models</button></p>
      ) : (
        <div className="oa-grid2">{shown.slice(0, limit).map((x) => <BenchCard key={x.c.id} {...x} />)}</div>
      )}
      {totalCount > limit && (
        <div className="oa-center">
          <button type="button" className="oa-btn" onClick={() => { ensureFull(); setLimit((l) => l + 24); }}>
            {loading ? "Loading…" : `Show more (${Math.min(limit, shown.length)} of ${totalCount})`}
          </button>
        </div>
      )}
    </div>
  );
}

/* ---------- Community ---------- */
export function Community({ data }: { data: BenchmarkCharts }) {
  const list = useMemo(() => data.charts.filter((c) => c.community), [data]);
  const [at, setAt] = useState(list[0]?.id);
  const [q, setQ] = useState("");
  const c = list.find((x) => x.id === at) ?? list[0];
  const bars = useMemo(() => (c ? decode(data.models, c) : []), [c, data.models]);
  if (!c) return <div className="oa-card"><p className="oa-muted">No community benchmarks yet. <Link href="/contribute">Add the first one</Link>.</p></div>;
  const f = unitFormats(c.unit);
  const s = q.trim().toLowerCase();
  return (
    <div className="oa-comm">
      <BarCard
        key={c.id} id={`community-${c.id}`} title={c.name} rows={bars} better={c.higherIsBetter ? "higher" : "lower"}
        format={f.value} axis={f.axis} max={f.max} valueName={c.name}
        desc={<>By {c.publisher} · {categoryLabel(c.category)} · <Link href={`/benchmarks/${c.id}`}>All results</Link></>}
        info={c.description}
      />
      <aside className="oa-card oa-crail" aria-label="Community benchmarks">
        <h3>Community benchmarks <small>{list.length}</small></h3>
        {list.length > 3 && <SearchBox value={q} onChange={setQ} placeholder="Search community benchmarks" label="Search community benchmarks" />}
        <div className="oa-crlist">
          {list.filter((x) => !s || `${x.name} ${x.publisher}`.toLowerCase().includes(s)).map((x) => (
            <button key={x.id} type="button" aria-current={x.id === c.id || undefined} onClick={() => setAt(x.id)} title={x.description}>
              <b>{x.name}</b><small>{x.publisher} · {x.models} models</small>
            </button>
          ))}
        </div>
        <Link href="/contribute" className="oa-btn sm"><IconPlus size={14} stroke={1.8} aria-hidden="true" />Add a benchmark</Link>
      </aside>
    </div>
  );
}

export { Info };
