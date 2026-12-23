/** Server-side: ranked rows, home payload, models directory, model detail, and benchmark bars as plain JSON. */
import type { RankedVariant } from "@/engine";
import type { Bar } from "@/components/oa/chart";
import type { MetricPoint } from "@/lib/metrics";
import { accessOf, isSuperseded, modelFacts, modelResults, publisherOf, snapshot, snapshotIndex } from "@/lib/data";
import { benchmarkCharts, capabilityIndexes, metricViews, openIndexSubView, openIndexView, qualityScores, scoreTable, shellCatalog, type BenchmarkChart, type BenchmarkCharts, type IndexView } from "@/lib/views";
import { decodeChart } from "@/lib/decode";
import { categoriesOf, categoryOrder } from "@/lib/categories";

const base = (r: RankedVariant) => ({
  key: r.variant.id, modelId: r.model.id, name: r.model.name, labId: r.model.labId, effort: r.variant.effort,
  ...(r.model.releaseDate ? { releaseDate: r.model.releaseDate } : {}),
});

/** Index rows as bars; one measured on only part of the index says so. */
export function indexBars(view: IndexView): Bar[] {
  const n = view.benchmarks.length;
  return view.all.map((r) => {
    const m = Math.round(r.measuredShare * n);
    return {
      ...base(r), value: +r.score.toFixed(2),
      ...(m < n ? { note: `${m}/${n}`, tip: `Measured on ${m} of ${n} benchmarks` } : {}),
    };
  });
}

const metricBar = (p: MetricPoint): Bar => ({ ...base(p.r), value: +(p.raw ?? p.x).toPrecision(4), pick: +p.r.score.toFixed(2) });

export interface CapabilityData {
  id: string;
  name: string;
  bars: Bar[];
  benchmarks: { id: string; name: string }[];
}

export const allCapabilities = (): CapabilityData[] => capabilityIndexes().map((v) => ({
  id: v.id, name: v.name.replace(/ Index$/, ""), bars: indexBars(v), benchmarks: v.benchmarks.map((b) => ({ id: b.id, name: b.name })),
}));

/** The benchmarks "Your index" starts with. */
export const STARTER_PICKS = ["aa-frontiercode-2-0", "aa-terminalbench-v4-1", "simplebench"];
/** Benchmark cards on the home page, and the bars each one shows. */
export const HOME_CARDS = 9, CARD_BARS = 5;

/** The home page's charts with every model and level of the last year; written to /data/home.json for when the selection changes. */
export function homeCharts() {
  const index = openIndexView(), sub = openIndexSubView(), metrics = metricViews();
  const panel = (id: string) => (metrics.panels.find((p) => p.id === id)?.points ?? []).map(metricBar);
  const cost = (view: IndexView | null): Bar[] => (view?.all ?? [])
    .filter((r) => r.costUsd != null && r.costUsd > 0)
    .map((r) => ({ ...base(r), value: +r.costUsd!.toPrecision(4), pick: +r.score.toFixed(2) }));
  return { index: indexBars(index), cost: cost(index), costSub: cost(sub), time: panel("tpt"), speed: metrics.speed.map(metricBar), latency: panel("latency") };
}
export type HomeCharts = ReturnType<typeof homeCharts>;

/** What the default selection shows: models of the last three months at their best level, "no reasoning" aside. */
export function defaultRows(rows: Bar[], asOf: string, higher = true): Bar[] {
  const d = new Date(asOf); d.setUTCMonth(d.getUTCMonth() - 3);
  const after = d.toISOString().slice(0, 10), best = new Map<string, Bar>();
  const better = (a: Bar, b: Bar) => (a.pick != null && b.pick != null ? a.pick > b.pick : higher ? a.value > b.value : a.value < b.value);
  for (const r of rows) {
    if (r.effort === "none" || (r.releaseDate && r.releaseDate < after)) continue;
    const cur = best.get(r.modelId);
    if (!cur || better(r, cur)) best.set(r.modelId, r);
  }
  return rows.filter((r) => best.get(r.modelId) === r);
}

/** The benchmark cards of the default selection: the best-quality benchmarks that fill a card with recent models. */
function homeBenchmarks(all: BenchmarkCharts, asOf: string) {
  const cards = all.charts.filter((c) => !c.community).flatMap((c) => {
    const rows = defaultRows(decodeChart(all.models, c), asOf, c.higherIsBetter).sort((a, b) => (c.higherIsBetter ? b.value - a.value : a.value - b.value));
    return rows.length >= CARD_BARS ? [{ c, rows: rows.slice(0, CARD_BARS) }] : [];
  });
  const counts = new Map<string, number>();
  for (const { c } of cards) for (const cat of c.categories) counts.set(cat, (counts.get(cat) ?? 0) + 1);
  const card = (c: BenchmarkChart, rows: Bar[]): BenchCardData => ({ id: c.id, name: c.name, publisher: c.publisher, category: c.category, unit: c.unit, higher: c.higherIsBetter, rows });
  return {
    cards: cards.slice(0, HOME_CARDS).map(({ c, rows }) => card(c, rows)),
    categories: [...counts.entries()].filter(([, n]) => n >= 3).sort((a, b) => categoryOrder(a[0]) - categoryOrder(b[0])).map(([id]) => id),
    community: all.charts.filter((c) => c.community).map((c) => {
      const seen = new Set<string>(), rows = decodeChart(all.models, c).sort((a, b) => (c.higherIsBetter ? b.value - a.value : a.value - b.value));
      return card(c, rows.filter((r) => !seen.has(r.modelId) && !!seen.add(r.modelId)).slice(0, CARD_BARS));
    }),
  };
}
export interface BenchCardData { id: string; name: string; publisher: string; category: string; unit: string; higher: boolean; rows: Bar[] }

/** Everything the home page draws first: only what the default selection shows. */
export function homeData() {
  const snap = snapshot(), cat = shellCatalog(), full = homeCharts(), caps = allCapabilities(), starters = new Set(STARTER_PICKS);
  const first = <T extends Bar[]>(rows: T, higher = true) => defaultRows(rows, snap.date, higher);
  return {
    stats: { date: snap.date, models: cat.totalModels, benchmarks: cat.benchmarkCount, results: snap.observations.length },
    size: cat.indexSize,
    charts: {
      index: first(full.index), cost: first(full.cost), costSub: first(full.costSub),
      time: first(full.time, false), speed: first(full.speed), latency: first(full.latency, false),
    } satisfies HomeCharts,
    caps: caps.map((c) => ({ id: c.id, name: c.name })),
    cap: { ...caps[0], bars: first(caps[0].bars) } as CapabilityData,
    benchmarks: homeBenchmarks(benchmarkCharts(), snap.date),
    starters: scoreTable().filter((s) => starters.has(s.id)),
  };
}
export type HomeData = ReturnType<typeof homeData>;

/** Capability axes, each model's best score, ranks, and field median per capability. */
export function capabilityScores() {
  const caps = capabilityIndexes();
  const axes = caps.map((c) => ({ id: c.id, name: c.name.replace(/ Index$/, "") }));
  const byModel: Record<string, Record<string, number>> = {};
  const ranks: Record<string, Record<string, [number, number]>> = {};
  const median: Record<string, number> = {};
  for (const c of caps) {
    const vals = c.best.map((r) => +r.score.toFixed(1)).sort((a, b) => a - b);
    if (vals.length) {
      const mid = Math.floor(vals.length / 2);
      median[c.id] = vals.length % 2 ? vals[mid] : +((vals[mid - 1] + vals[mid]) / 2).toFixed(1);
    }
    c.best.forEach((r, i) => {
      (byModel[r.model.id] ??= {})[c.id] = +r.score.toFixed(1);
      (ranks[r.model.id] ??= {})[c.id] = [i + 1, c.best.length];
    });
  }
  return { axes, byModel, ranks, median };
}

export interface ModelRow {
  id: string;
  name: string;
  labId: string;
  releaseDate?: string;
  score?: number;
  results: number;
  cost?: number;
  costSub?: number;
  speed?: number;
  open?: boolean;
  best?: { name: string; rank: number; of: number };
}

/** Full Models directory: every LLM with results, led by Open Index ranked models. */
export function modelsDirectory(): { rows: ModelRow[]; labs: { id: string; name: string; ranked: number; total: number }[]; asOf: string } {
  const snap = snapshot();
  const { obsByModel } = snapshotIndex();
  const cat = shellCatalog();
  const catById = new Map(cat.models.map((m) => [m.id, m]));
  const { axes, ranks } = capabilityScores();
  const axisName = new Map(axes.map((a) => [a.id, a.name]));

  const rows: ModelRow[] = [];
  for (const m of snap.models) {
    if (m.kind !== "llm") continue;
    const obs = obsByModel.get(m.id);
    if (!obs?.length) continue;
    const cm = catById.get(m.id);
    const facts = modelFacts(m.id);
    const top = Object.entries(ranks[m.id] ?? {}).sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1] || a[1][0] - b[1][0])[0];
    const results = cm?.results ?? new Set(obs.map((o) => o.benchmarkId)).size;
    rows.push({
      id: m.id, name: m.name, labId: m.labId, ...(m.releaseDate ? { releaseDate: m.releaseDate } : {}),
      ...(cm?.score != null ? { score: cm.score } : {}), 
      results,
      ...(cm?.cost != null ? { cost: cm.cost } : {}),
      ...(cm?.costSub != null ? { costSub: cm.costSub } : {}),
      ...(cm?.speed != null ? { speed: cm.speed } : {}),
      ...(facts?.openWeights !== undefined ? { open: facts.openWeights } : {}),
      ...(top ? { best: { name: axisName.get(top[0])!, rank: top[1][0], of: top[1][1] } } : {}),
    });
  }
  rows.sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || b.results - a.results || a.name.localeCompare(b.name));
  const labs = snap.labs.flatMap((l) => {
    const own = rows.filter((r) => r.labId === l.id), ranked = own.filter((r) => r.score != null).length;
    return own.length ? [{ id: l.id, name: l.name, ranked, total: own.length }] : [];
  }).sort((a, b) => b.ranked - a.ranked || b.total - a.total || a.name.localeCompare(b.name));
  return { rows, labs, asOf: snap.date };
}

const memoRanks: { v?: Map<string, Map<string, [number, number]>> } = {};
/** Each model's place on each benchmark (best result per model): [rank, models ranked]. Single O(O) pass cached for every model page. */
export function benchmarkRanks() {
  if (memoRanks.v) return memoRanks.v;
  const { obsByBenchmark, benchmarksById, variantsById } = snapshotIndex();
  const out = new Map<string, Map<string, [number, number]>>();
  for (const [id, obs] of obsByBenchmark) {
    const b = benchmarksById.get(id);
    if (!b) continue;
    const per = new Map<string, number>();
    for (const o of obs) {
      const m = variantsById.get(o.variantId)?.modelId;
      if (!m) continue;
      const cur = per.get(m);
      if (cur == null || (b.higherIsBetter ? o.value > cur : o.value < cur)) per.set(m, o.value);
    }
    const sorted = [...per.entries()].sort((a, b2) => (b.higherIsBetter ? b2[1] - a[1] : a[1] - b2[1]));
    out.set(id, new Map(sorted.map(([m], i) => [m, [i + 1, sorted.length]])));
  }
  return (memoRanks.v = out);
}

export interface ModelHighlightRow {
  benchmarkId: string;
  name: string;
  effort: string;
  value: number;
  unit: string;
  rank: number;
  of: number;
  pct: number;
}

export interface ModelResultRow {
  benchmarkId: string;
  name: string;
  categories: string[];
  publisher: string;
  effort: string;
  value: number;
  unit: string;
  rank?: [number, number];
  costUsd?: number;
  sourceUrl: string;
  access?: "public" | "partial" | "closed";
  community?: boolean;
  superseded?: boolean;
}

export interface ModelEffortRow {
  effort: string;
  score: number;
  rank: number;
  costApi?: number;
  costSub?: number;
  speed?: number;
  measured: number;
}

/** Rich data for /models/[id]: best/weakest highlights, effort breakdown, capability radar + field median, and filterable benchmark rows. */
export function modelDetail(modelId: string) {
  const { modelsById, labsById } = snapshotIndex();
  const model = modelsById.get(modelId);
  if (!model) return null;
  const index = openIndexView();
  const subIndex = openIndexSubView();
  const ranked = index.best.find((r) => r.model.id === modelId);
  const subByEffort = new Map((subIndex?.all ?? []).filter((r) => r.model.id === modelId).map((r) => [r.variant.effort, r]));
  const effortRows: ModelEffortRow[] = index.all
    .filter((r) => r.model.id === modelId)
    .sort((a, b) => b.score - a.score)
    .map((r) => {
      const s = subByEffort.get(r.variant.effort);
      return {
        effort: r.variant.effort, score: +r.score.toFixed(1), rank: r.rank,
        ...(r.costUsd != null ? { costApi: +r.costUsd.toPrecision(4) } : {}),
        ...(s?.costUsd != null ? { costSub: +s.costUsd.toPrecision(4) } : {}),
        ...(r.speed != null ? { speed: +r.speed.toFixed(1) } : {}),
        measured: Math.round(r.measuredShare * index.benchmarks.length),
      };
    });

  const ranksOn = benchmarkRanks();
  const bestPerBench = new Map<string, ReturnType<typeof modelResults>[number]>();
  for (const r of modelResults(modelId)) {
    const cur = bestPerBench.get(r.benchmark.id);
    if (!cur || (r.benchmark.higherIsBetter ? r.value > cur.value : r.value < cur.value)) bestPerBench.set(r.benchmark.id, r);
  }

  const results: ModelResultRow[] = [...bestPerBench.values()]
    .map((r) => {
      const rk = ranksOn.get(r.benchmark.id)?.get(modelId);
      const access = accessOf(r.benchmark);
      return {
        benchmarkId: r.benchmark.id, name: r.benchmark.name,
        categories: categoriesOf(r.benchmark), publisher: publisherOf(r.benchmark),
        effort: r.effort, value: +r.value.toPrecision(6), unit: r.benchmark.unit,
        ...(rk ? { rank: rk } : {}), ...(r.costUsd != null ? { costUsd: r.costUsd } : {}),
        sourceUrl: r.sourceUrl, ...(access ? { access } : {}),
        ...(r.benchmark.community ? { community: true } : {}),
        ...(isSuperseded(r.benchmark) || r.benchmark.variantOf ? { superseded: true } : {}),
      };
    })
    .sort((a, b) => (a.rank?.[0] ?? 9999) - (b.rank?.[0] ?? 9999) || (b.rank?.[1] ?? 0) - (a.rank?.[1] ?? 0));

  // Best and weakest at: current score benchmarks with at least 15 models. Among equal places the better benchmark goes first; joke benchmarks score 0 and stay out, and a benchmark two sites publish counts once.
  const quality = qualityScores(), worth = (id: string) => quality.get(id) ?? 0;
  const highlightable: ModelHighlightRow[] = results
    .filter((r) => !r.superseded && worth(r.benchmarkId) > 0 && r.rank && r.rank[1] >= 15 && ["percent", "score", "elo"].includes(r.unit) && !["composite", "cost", "speed", "reliability", "other"].includes(r.categories[0]))
    .map((r) => {
      const [rk, of] = r.rank!;
      const pct = of > 1 ? Math.max(0, Math.min(100, Math.round(100 * (1 - (rk - 1) / (of - 1))))) : 100;
      return { benchmarkId: r.benchmarkId, name: r.name, effort: r.effort, value: r.value, unit: r.unit, rank: rk, of, pct };
    });
  const once = (rows: ModelHighlightRow[]) => rows.filter((r, i) => rows.findIndex((x) => x.name === r.name) === i).slice(0, 6);
  const bestAt = once(highlightable.slice().sort((a, b) => a.rank - b.rank || worth(b.benchmarkId) - worth(a.benchmarkId)));
  const bestNames = new Set(bestAt.map((x) => x.name));
  const weakestAt = once(highlightable.filter((x) => !bestNames.has(x.name)).sort((a, b) => a.pct - b.pct || worth(b.benchmarkId) - worth(a.benchmarkId)));

  const { axes, byModel, ranks, median } = capabilityScores();
  const lab = labsById.get(model.labId);
  const facts = modelFacts(modelId);
  const cat = shellCatalog().models.find((m) => m.id === modelId);

  return {
    model, labName: lab?.name ?? model.labId, facts, cat,
    ranked: ranked ? { score: +ranked.score.toFixed(1), rank: ranked.rank, of: index.best.length, effort: ranked.variant.effort, measured: Math.round(ranked.measuredShare * index.benchmarks.length), indexSize: index.benchmarks.length } : null,
    axes, caps: byModel[modelId] ?? {}, capRanks: ranks[modelId] ?? {}, median,
    bestAt, weakestAt, effortRows, results,
  };
}
