/** Server-side: ranked rows, home payload, models directory, model detail, and benchmark bars as plain JSON. */
import type { RankedVariant } from "@/engine";
import type { Bar } from "@/components/oa/Bars";
import type { MetricPoint } from "@/lib/metrics";
import { accessOf, isSuperseded, modelFacts, modelResults, OPEN_INDEX, publisherOf, snapshot, snapshotIndex } from "@/lib/data";
import { benchmarkCharts, capabilityIndexes, metricViews, openIndexSubView, openIndexView, scoreTable, shellCatalog, type BenchmarkChart, type BenchmarkCharts, type IndexView, type ScoreBench } from "@/lib/views";
import { categoriesOf, categoryDescription, categoryLabel } from "@/lib/categories";
import { reasoningEffortChips } from "@/lib/filters";

const usd = (v: number) => (v === 0 ? "free" : `$${v < 0.01 ? v.toPrecision(2) : v.toFixed(v < 0.1 ? 3 : 2)}`);
const base = (r: RankedVariant) => ({
  key: r.variant.id, modelId: r.model.id, name: r.model.name, labId: r.model.labId, effort: r.variant.effort,
  ...(r.model.releaseDate ? { releaseDate: r.model.releaseDate } : {}),
});

/** Index rows as bars; the tooltip says how many index benchmarks back the score. */
export function indexBars(view: IndexView): Bar[] {
  const n = view.benchmarks.length;
  return view.all.map((r) => {
    const m = Math.round(r.measuredShare * n);
    return {
      ...base(r), value: +r.score.toFixed(2),
      note: m < n ? `${m}/${n}` : undefined,
      tip: [`Results on ${m} of ${n} index benchmarks`, ...(r.costUsd != null ? [`Cost per task ${usd(r.costUsd)}`] : [])],
    };
  });
}

const metricBar = (p: MetricPoint, tip?: string[]): Bar => ({ ...base(p.r), value: +(p.raw ?? p.x).toPrecision(5), pick: p.r.score, ...(tip ? { tip } : {}) });

export interface CapabilityData {
  id: string;
  name: string;
  description: string;
  bars: Bar[];
  benchmarks: { id: string; name: string; share: number; publisher: string; description: string; access?: "public" | "partial" | "closed" }[];
}

export interface CapabilityTabMeta { id: string; name: string; description: string; count: number }

export function allCapabilities(): CapabilityData[] {
  const { benchmarksById } = snapshotIndex();
  return capabilityIndexes().map((v) => {
    const cat = v.id.replace(/^cap-/, "");
    return {
      id: v.id, name: v.name.replace(/ Index$/, ""), description: categoryDescription(cat), bars: indexBars(v),
      benchmarks: v.benchmarks.map((b) => {
        const x = benchmarksById.get(b.id)!;
        const access = accessOf(x);
        return { id: b.id, name: b.name, share: b.share, publisher: publisherOf(x), description: x.description, ...(access ? { access } : {}) };
      }),
    };
  });
}

export const STARTER_PICKS = ["aa-terminalbench-v4-1", "arc-agi-2", "simplebench"];

/** Slim benchmark subset for Home SSR: initial 12 primary cards + all community cards. Full list loads from /data/benchmarks.json. */
function slimHomeBenchmarks(all: BenchmarkCharts, initial = 12): {
  initial: BenchmarkCharts;
  totalPrimary: number;
  categoryCounts: [string, number][];
} {
  const primary = all.charts.filter((c) => !c.community);
  const community = all.charts.filter((c) => c.community);
  const counts = new Map<string, number>();
  for (const c of primary) for (const cat of c.categories) counts.set(cat, (counts.get(cat) ?? 0) + 1);
  const kept: BenchmarkChart[] = [...primary.slice(0, initial), ...community];
  const usedSlots = new Set<number>();
  for (const c of kept) for (const p of c.points) usedSlots.add(p[0]);
  const remap = new Map<number, number>();
  const models: BenchmarkCharts["models"] = [];
  for (const oldIdx of usedSlots) {
    remap.set(oldIdx, models.length);
    models.push(all.models[oldIdx]);
  }
  const charts = kept.map((c) => ({ ...c, points: c.points.map(([i, e, v]) => [remap.get(i)!, e, v] as [number, string, number]) }));
  return {
    initial: { models, charts },
    totalPrimary: primary.length,
    categoryCounts: [...counts.entries()].sort((a, b) => b[1] - a[1]),
  };
}

/** Everything the home page needs for instant SSR (<250 KB uncompressed, ~40 KB gzipped vs 2.3 MB previously). */
export function homeData() {
  const snap = snapshot();
  const index = openIndexView();
  const subIndex = openIndexSubView();
  const metrics = metricViews();
  const tpt = metrics.panels.find((p) => p.id === "tpt");
  const latency = metrics.panels.find((p) => p.id === "latency");
  const capsAll = allCapabilities();
  const capTabs: CapabilityTabMeta[] = capsAll.map((c) => ({ id: c.id, name: c.name, description: c.description, count: c.benchmarks.length }));
  const costBars = (view: IndexView | null): Bar[] => {
    if (!view) return [];
    return view.all
      .filter((r) => r.costUsd != null && r.costUsd > 0)
      .map((r) => ({ ...base(r), value: +r.costUsd!.toPrecision(4), pick: +r.score.toFixed(2), tip: [`Open Index ${r.score.toFixed(1)}`] }));
  };
  const allBenches = benchmarkCharts();
  const { initial, totalPrimary, categoryCounts } = slimHomeBenchmarks(allBenches, 12);
  const starterSet = new Set(STARTER_PICKS);
  const starterScores: ScoreBench[] = scoreTable().filter((s) => starterSet.has(s.id));
  const cat = shellCatalog();

  return {
    stats: {
      date: snap.date,
      models: cat.totalModels,
      benchmarks: cat.benchmarkCount,
      community: cat.communityCount,
      results: snap.observations.length,
    },
    index: {
      bars: indexBars(index), size: index.benchmarks.length,
      benchmarks: index.benchmarks.map((b) => ({ id: b.id, name: b.name })),
    },
    capTabs,
    initialCap: capsAll[0] ?? null,
    cost: { api: costBars(index), sub: costBars(subIndex) },
    time: (tpt?.points ?? []).map((p) => metricBar(p, [`Open Index ${p.r.score.toFixed(1)}`])),
    speed: metrics.speed.map((p) => metricBar(p, [`Open Index ${p.r.score.toFixed(1)}`])),
    latency: (latency?.points ?? []).map((p) => metricBar(p, [`Open Index ${p.r.score.toFixed(1)}`])),
    benchmarks: { initial, totalPrimary, categoryCounts },
    starterScores,
    weights: OPEN_INDEX.benchmarks.map((b) => b.id),
  };
}
export type HomeData = ReturnType<typeof homeData>;

/** Results on one benchmark for catalog models (the models the picker can toggle), plus cost bars where runs report one. The table below still lists every model. */
export function benchmarkBars(id: string): { score: Bar[]; cost: Bar[] } {
  const { obsByBenchmark, variantsById, modelsById } = snapshotIndex();
  const inCatalog = new Set(shellCatalog().models.map((m) => m.id));
  const score: Bar[] = [], cost: Bar[] = [];
  for (const o of obsByBenchmark.get(id) ?? []) {
    const v = variantsById.get(o.variantId), m = v && modelsById.get(v.modelId);
    if (!v || !m || !inCatalog.has(m.id)) continue;
    const b = { key: `${v.id}#${score.length}`, modelId: m.id, name: m.name, labId: m.labId, effort: v.effort, ...(m.releaseDate ? { releaseDate: m.releaseDate } : {}) };
    score.push({ ...b, value: +o.value.toPrecision(5), ...(o.costUsd != null ? { tip: [`Cost per task ${usd(o.costUsd)}`] } : {}) });
    if (o.costUsd != null && o.costUsd > 0) cost.push({ ...b, value: +o.costUsd.toPrecision(4), tip: [`Score ${+o.value.toPrecision(4)}`] });
  }
  return { score, cost };
}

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
  efforts: string[];
  score?: number;
  effort?: string;
  measured: number;
  results: number;
  cost?: number;
  costSub?: number;
  speed?: number;
  open?: boolean;
  paramsB?: number;
  best?: { name: string; rank: number; of: number };
}

/** Full Models directory: every LLM with results, led by Open Index ranked models. */
export function modelsDirectory(): { rows: ModelRow[]; labs: { id: string; name: string }[]; indexSize: number; asOf: string } {
  const snap = snapshot();
  const { obsByModel, variantsByModel } = snapshotIndex();
  const cat = shellCatalog();
  const catById = new Map(cat.models.map((m) => [m.id, m]));
  const { axes, ranks } = capabilityScores();
  const axisName = new Map(axes.map((a) => [a.id, a.name]));

  const rows: ModelRow[] = [];
  const usedLabs = new Set<string>();
  for (const m of snap.models) {
    if (m.kind !== "llm") continue;
    const obs = obsByModel.get(m.id);
    if (!obs?.length) continue;
    usedLabs.add(m.labId);
    const cm = catById.get(m.id);
    const facts = modelFacts(m.id);
    const top = Object.entries(ranks[m.id] ?? {}).sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1] || a[1][0] - b[1][0])[0];
    const results = cm?.results ?? new Set(obs.map((o) => o.benchmarkId)).size;
    const efforts = cm?.efforts ?? reasoningEffortChips([...new Set((variantsByModel.get(m.id) ?? []).map((v) => v.effort))]);
    rows.push({
      id: m.id, name: m.name, labId: m.labId, ...(m.releaseDate ? { releaseDate: m.releaseDate } : {}),
      efforts, ...(cm?.score != null ? { score: cm.score } : {}), ...(cm?.effort ? { effort: cm.effort } : {}),
      measured: cm?.measured ?? 0, results,
      ...(cm?.cost != null ? { cost: cm.cost } : {}),
      ...(cm?.costSub != null ? { costSub: cm.costSub } : {}),
      ...(cm?.speed != null ? { speed: cm.speed } : {}),
      ...(facts?.openWeights !== undefined ? { open: facts.openWeights } : {}),
      ...(facts?.paramsB ? { paramsB: facts.paramsB } : {}),
      ...(top ? { best: { name: axisName.get(top[0])!, rank: top[1][0], of: top[1][1] } } : {}),
    });
  }
  rows.sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || b.results - a.results || a.name.localeCompare(b.name));
  const labs = snap.labs.filter((l) => usedLabs.has(l.id)).map((l) => ({ id: l.id, name: l.name }));
  return { rows, labs, indexSize: cat.indexSize, asOf: snap.date };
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
  category: string;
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
  category: string;
  categories: string[];
  publisher: string;
  effort: string;
  value: number;
  unit: string;
  higherIsBetter: boolean;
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
        category: r.benchmark.category, categories: categoriesOf(r.benchmark), publisher: publisherOf(r.benchmark),
        effort: r.effort, value: r.value, unit: r.benchmark.unit, higherIsBetter: r.benchmark.higherIsBetter,
        ...(rk ? { rank: rk } : {}), ...(r.costUsd != null ? { costUsd: r.costUsd } : {}),
        sourceUrl: r.sourceUrl, ...(access ? { access } : {}),
        ...(r.benchmark.community ? { community: true } : {}),
        ...(isSuperseded(r.benchmark) || r.benchmark.variantOf ? { superseded: true } : {}),
      };
    })
    .sort((a, b) => (a.rank?.[0] ?? 9999) - (b.rank?.[0] ?? 9999) || (b.rank?.[1] ?? 0) - (a.rank?.[1] ?? 0));

  // Best at & Weakest at: current primary score benchmarks with at least 15 models ranked.
  const highlightable: ModelHighlightRow[] = results
    .filter((r) => !r.superseded && r.rank && r.rank[1] >= 15 && ["percent", "score", "elo"].includes(r.unit) && !["composite", "cost", "speed", "reliability", "other"].includes(r.category))
    .map((r) => {
      const [rk, of] = r.rank!;
      const pct = of > 1 ? Math.max(0, Math.min(100, Math.round(100 * (1 - (rk - 1) / (of - 1))))) : 100;
      return { benchmarkId: r.benchmarkId, name: r.name, category: categoryLabel(r.category), effort: r.effort, value: r.value, unit: r.unit, rank: rk, of, pct };
    });
  const bestAt = highlightable.slice().sort((a, b) => a.rank - b.rank || b.of - a.of).slice(0, 5);
  const bestIds = new Set(bestAt.map((x) => x.benchmarkId));
  const weakestAt = highlightable.filter((x) => !bestIds.has(x.benchmarkId)).sort((a, b) => a.pct - b.pct || b.rank - a.rank).slice(0, 5);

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
