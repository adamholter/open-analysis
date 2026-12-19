/**
 * Server-side data views and static JSON builders. Everything crossing into client components is plain JSON.
 */
import { computeIndex, selectVariants, type IndexConfig, type RankedVariant } from "@/engine";
import { hasSubscriptionPrices } from "@/data/task-metrics";
import type { Benchmark, BenchmarkCategory, Lab, Snapshot } from "@/data/types";
import { metricPanels, type MetricPoint } from "@/lib/metrics";
import {
  accessOf,
  benchmarkFacts,
  hostOf,
  isSuperseded,
  modelFacts,
  OPEN_INDEX,
  openIndexConfig,
  publisherOf,
  snapshot,
  snapshotIndex,
  type Access,
} from "@/lib/data";
import { reasoningEffortChips } from "@/lib/filters";
import { categoriesOf, categoryLabel } from "@/lib/categories";

/** Drop per-benchmark detail the client never reads: keeps page payloads tiny. */
export function slim(r: RankedVariant): RankedVariant {
  const v = r.variant, m = r.model;
  return {
    rank: r.rank, score: r.score, coverage: r.coverage, measuredShare: r.measuredShare, onFrontier: r.onFrontier, values: [],
    ...(r.costUsd != null ? { costUsd: r.costUsd } : {}), ...(r.speed != null ? { speed: r.speed } : {}),
    model: { id: m.id, name: m.name, labId: m.labId, kind: m.kind, reasoning: m.reasoning, aliases: [], ...(m.releaseDate ? { releaseDate: m.releaseDate } : {}) },
    variant: {
      id: v.id, modelId: v.modelId, effort: v.effort, ...(v.configuration ? { configuration: v.configuration } : {}),
      ...(v.sourceModel ? { sourceModel: { id: v.sourceModel.id, slug: v.sourceModel.slug, name: v.sourceModel.name, url: "" } } : {}),
    },
  };
}
const slimPoints = (pts: MetricPoint[]) => pts.map((p) => ({ ...p, r: slim(p.r) }));

const memo = new Map<string, unknown>();
function cached<T>(key: string, make: () => T): T {
  if (!memo.has(key)) memo.set(key, make());
  return memo.get(key) as T;
}

export interface IndexView {
  id: string;
  name: string;
  description: string;
  benchmarks: { id: string; name: string; share: number }[];
  best: RankedVariant[];
  all: RankedVariant[];
}

/** Charts get a year of models; the page's release-window filter (default 3 months) narrows it in the browser. */
export const WINDOW_MONTHS = 12;
const windowAfter = (snap: Snapshot) => {
  const d = new Date(snap.date);
  d.setUTCMonth(d.getUTCMonth() - WINDOW_MONTHS);
  return d.toISOString().slice(0, 10);
};
const windowed = (snap: Snapshot, config: IndexConfig): IndexConfig => ({ ...config, releasedAfter: windowAfter(snap) });

function indexView(snap: Snapshot, base: IndexConfig, description: string): IndexView {
  const config = windowed(snap, base);
  const result = computeIndex(snap, config);
  return {
    id: config.id, name: config.name, description,
    benchmarks: result.benchmarks.map((b) => ({ id: b.benchmark.id, name: b.benchmark.name, share: b.share })),
    best: selectVariants(result.ranked, "best").map(slim),
    all: selectVariants(result.ranked, "all").map(slim),
  };
}

export const openIndexView = () => cached("open-api", () =>
  indexView(snapshot(), openIndexConfig("api"), `Equal-weight average of ${OPEN_INDEX.benchmarks.length} independent benchmarks.`),
);

export const openIndexSubView = () => cached("open-sub", () => {
  const snap = snapshot();
  if (!hasSubscriptionPrices(snap)) return null;
  return indexView(snap, openIndexConfig("subscription"), `Open Index priced on each lab's subscription plan.`);
});

/** Models released in the given lookback window (months). */
function recentModels(snap: Snapshot, months = WINDOW_MONTHS) {
  const d = new Date(snap.date);
  d.setUTCMonth(d.getUTCMonth() - months);
  const after = d.toISOString().slice(0, 10);
  return new Set(snap.models.filter((m) => !m.releaseDate || m.releaseDate >= after).map((m) => m.id));
}

function coverage(snap: Snapshot, recent: Set<string>) {
  const { variantsById } = snapshotIndex();
  const out = new Map<string, Set<string>>();
  for (const o of snap.observations) {
    const m = variantsById.get(o.variantId)?.modelId;
    if (!m || !recent.has(m)) continue;
    let set = out.get(o.benchmarkId);
    if (!set) { set = new Set(); out.set(o.benchmarkId, set); }
    set.add(m);
  }
  return out;
}

const SCORE_UNITS = new Set(["percent", "score", "elo"]);
const NON_CAPABILITY = new Set(["composite", "cost", "speed", "reliability", "other"]);
const rankable = (b: Benchmark) => SCORE_UNITS.has(b.unit) && !b.proxy && !NON_CAPABILITY.has(b.category);

/** Priors' primary capability categories, in display order. */
export const CAPABILITIES: { id: BenchmarkCategory; name: string }[] = (
  ["coding", "agentic", "professional", "science", "math", "reasoning", "games", "knowledge", "vision", "long-context", "creative", "safety"] as BenchmarkCategory[]
).map((id) => ({ id, name: categoryLabel(id) }));

/** One index per capability: up to six best-covered current primary benchmarks (by 3-month model coverage), at most two per publisher. */
export const capabilityIndexes = () => cached("capabilities", () => {
  const snap = snapshot();
  const cov3 = coverage(snap, recentModels(snap, 3));
  const MIRRORS = new Set(["boggs", "benchmarkheaven"]);
  return CAPABILITIES.flatMap((cap) => {
    const perPub = new Map<string, number>();
    const picks = snap.benchmarks
      .filter((b) => !b.variantOf && !isSuperseded(b) && !MIRRORS.has(b.sourceId) && rankable(b) && categoriesOf(b).includes(cap.id) && (cov3.get(b.id)?.size ?? 0) >= 10)
      .sort((a, b) => (cov3.get(b.id)?.size ?? 0) - (cov3.get(a.id)?.size ?? 0))
      .filter((b) => {
        const key = publisherOf(b).toLowerCase();
        const n = perPub.get(key) ?? 0;
        perPub.set(key, n + 1);
        return n < 2;
      })
      .slice(0, 6);
    if (picks.length < 2) return [];
    const config: IndexConfig = { ...openIndexConfig("api"), id: `cap-${cap.id}`, name: `${cap.name} Index`, strictness: 50, weights: Object.fromEntries(picks.map((b) => [b.id, 1])) };
    return [indexView(snap, config, `Equal-weight average of ${picks.length} ${cap.name.toLowerCase()} benchmarks.`)];
  });
});

/** Points travel compactly: [index into `models`, effort, value]. Decoded on the client. */
export type CompactPoint = [number, string, number];
export interface BenchmarkChart {
  id: string;
  name: string;
  category: string;
  categories: string[];
  publisher: string;
  community: boolean;
  unit: string;
  higherIsBetter: boolean;
  updated?: string;
  models: number;
  description: string;
  access?: Access;
  points: CompactPoint[];
}
export interface ChartModel { id: string; name: string; labId: string; releaseDate?: string }
export interface BenchmarkCharts { models: ChartModel[]; charts: BenchmarkChart[] }

/** Single-benchmark bar charts for every current primary benchmark with enough recent models (plus community benchmarks). */
export const benchmarkCharts = (): BenchmarkCharts => cached("benchmarks", () => {
  const snap = snapshot();
  const { variantsById, modelsById, obsByBenchmark } = snapshotIndex();
  const recent = recentModels(snap);
  const cov = coverage(snap, recent);
  const models: ChartModel[] = [], slot = new Map<string, number>();
  const modelSlot = (id: string) => {
    let idx = slot.get(id);
    if (idx == null) {
      const m = modelsById.get(id)!;
      idx = models.length;
      slot.set(id, idx);
      models.push({ id: m.id, name: m.name, labId: m.labId, ...(m.releaseDate ? { releaseDate: m.releaseDate } : {}) });
    }
    return idx;
  };
  const charts: BenchmarkChart[] = [];
  for (const b of snap.benchmarks) {
    if (!b.community && (b.variantOf || isSuperseded(b))) continue;
    if (!(rankable(b) || b.category === "composite")) continue;
    const recentCount = cov.get(b.id)?.size ?? 0;
    if (!b.community && recentCount < 8) continue;
    const points: CompactPoint[] = [];
    for (const o of obsByBenchmark.get(b.id) ?? []) {
      const v = variantsById.get(o.variantId);
      if (!v || (!b.community && !recent.has(v.modelId))) continue;
      points.push([modelSlot(v.modelId), v.effort, +o.value.toPrecision(5)]);
    }
    if (!b.community && new Set(points.filter((p) => p[2] !== 0).map((p) => p[0])).size < 8) continue;
    if (!points.length) continue;
    const access = accessOf(b);
    charts.push({
      id: b.id, name: b.name, category: b.category, categories: categoriesOf(b), publisher: publisherOf(b), community: !!b.community, unit: b.unit,
      higherIsBetter: b.higherIsBetter, updated: b.lastUpdated, models: b.community ? new Set(points.map((p) => p[0])).size : recentCount,
      description: b.description, ...(access ? { access } : {}), points,
    });
  }
  return { models, charts: charts.sort((a, b) => b.models - a.models) };
});

/** Metric panels (time per task, latency, output tokens, speed, cost) on the Open Index ranking. */
export const metricViews = () => cached("metrics", () => {
  const snap = snapshot();
  const config = windowed(snap, openIndexConfig("api"));
  const result = computeIndex(snap, config);
  const ranked = selectVariants(result.ranked, "all");
  const panels = metricPanels(snap, ranked).filter((p) => p.chart).map((p) => ({ id: p.id, title: p.title, desc: p.desc, points: slimPoints(p.chart!.points(ranked)) }));
  const speed = ranked.filter((r) => r.speed && r.speed > 0).map((r) => ({ x: r.speed!, r: slim(r) }));
  const cost = ranked.filter((r) => r.costUsd != null && r.costUsd > 0).map((r) => ({ x: r.costUsd!, r: slim(r) }));
  return { panels, speed, cost };
});

export const labs = (): Lab[] => snapshot().labs;

/** A model as the shared picker sees it: best Open Index level, coverage, cost and speed. */
export interface CatModel {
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
}

export interface ShellMeta {
  asOf: string;
  indexSize: number;
  benchmarkCount: number;
  communityCount: number;
  totalModels: number;
  catalogCount: number;
  defaultShownCount: number;
}

export interface ShellCatalog extends ShellMeta {
  labs: { id: string; name: string; color: string }[];
  models: CatModel[];
}

/** Models the picker offers besides the Open Index ones: released in the chart window with results on this many benchmarks. */
const EXTRA_MIN_RESULTS = 25;

export const shellCatalog = (): ShellCatalog => cached("shell-catalog", () => {
  const snap = snapshot();
  const { obsByModel, obsByBenchmark, variantsByModel } = snapshotIndex();
  const { all, benchmarks: idx } = openIndexView();
  const sub = openIndexSubView();
  const subCostByModel = new Map<string, number>();
  if (sub) {
    for (const r of sub.best) if (r.costUsd != null) subCostByModel.set(r.model.id, +r.costUsd.toPrecision(4));
  }
  const best = new Map<string, RankedVariant>(), efforts = new Map<string, Set<string>>();
  for (const r of all) {
    const cur = best.get(r.model.id);
    if (!cur || r.score > cur.score) best.set(r.model.id, r);
    let set = efforts.get(r.model.id);
    if (!set) { set = new Set(); efforts.set(r.model.id, set); }
    set.add(r.variant.effort);
  }
  const benchCountOf = (modelId: string) => new Set((obsByModel.get(modelId) ?? []).map((o) => o.benchmarkId)).size;
  const ranked: CatModel[] = [...best.values()].sort((a, b) => b.score - a.score).map((r) => {
    const open = modelFacts(r.model.id)?.openWeights;
    const subCost = subCostByModel.get(r.model.id);
    return {
      id: r.model.id, name: r.model.name, labId: r.model.labId, ...(r.model.releaseDate ? { releaseDate: r.model.releaseDate } : {}),
      efforts: reasoningEffortChips([...efforts.get(r.model.id)!]), score: +r.score.toFixed(2), effort: r.variant.effort,
      measured: Math.round(r.measuredShare * idx.length), results: benchCountOf(r.model.id),
      ...(r.costUsd != null ? { cost: +r.costUsd.toPrecision(4) } : {}),
      ...(subCost != null ? { costSub: subCost } : {}),
      ...(r.speed != null ? { speed: +r.speed.toFixed(1) } : {}),
      ...(open !== undefined ? { open } : {}),
    };
  });
  const inIndex = new Set(ranked.map((m) => m.id)), after = windowAfter(snap);
  const extra: CatModel[] = snap.models
    .filter((m) => m.kind === "llm" && !inIndex.has(m.id) && m.releaseDate && m.releaseDate >= after && benchCountOf(m.id) >= EXTRA_MIN_RESULTS)
    .map((m) => {
      const open = modelFacts(m.id)?.openWeights;
      const es = reasoningEffortChips([...new Set((variantsByModel.get(m.id) ?? []).map((v) => v.effort))]);
      return {
        id: m.id, name: m.name, labId: m.labId, releaseDate: m.releaseDate, efforts: es,
        measured: 0, results: benchCountOf(m.id), ...(open !== undefined ? { open } : {}),
      };
    })
    .sort((a, b) => b.results - a.results);
  const models = [...ranked, ...extra];
  const usedLabs = new Set(models.map((m) => m.labId));
  const activeBenchmarks = snap.benchmarks.filter((b) => !b.proxy && obsByBenchmark.has(b.id));
  const primaryCount = activeBenchmarks.filter((b) => !b.variantOf && !isSuperseded(b)).length;
  const communityCount = activeBenchmarks.filter((b) => b.community).length;
  const totalModels = snap.models.filter((m) => m.kind === "llm" && obsByModel.has(m.id)).length;
  const d3 = new Date(snap.date); d3.setUTCMonth(d3.getUTCMonth() - 3);
  const cutoff3 = d3.toISOString().slice(0, 10);
  const defaultShownCount = models.filter((m) => (!m.releaseDate || m.releaseDate >= cutoff3) && m.efforts.some((e) => e !== "none")).length;
  return {
    asOf: snap.date, indexSize: idx.length, benchmarkCount: primaryCount, communityCount, totalModels,
    catalogCount: models.length, defaultShownCount,
    labs: snap.labs.filter((l) => usedLabs.has(l.id)).map((l) => ({ id: l.id, name: l.name, color: l.color })),
    models,
  };
});

/** Tiny (~140 byte) metadata stub for RootLayout; full catalog loads once from /data/catalog.json. */
export const shellMeta = (): ShellMeta => {
  const c = shellCatalog();
  return { asOf: c.asOf, indexSize: c.indexSize, benchmarkCount: c.benchmarkCount, communityCount: c.communityCount, totalModels: c.totalModels, catalogCount: c.catalogCount, defaultShownCount: c.defaultShownCount };
};

/** Compact static search payload written to public/data/search.json (~45 KB total). */
export interface SearchIndex {
  labs: Record<string, string>;
  /** [id, name, labId, scoreOrNegResults] — positive = Open Index score, negative = -benchmark count */
  models: [string, string, string, number][];
  /** [id, name, category, publisher, modelCount, flags: 1=community 2=closed 4=partial 8=olderOrSplit] */
  benchmarks: [string, string, string, string, number, number][];
}

export const searchIndex = (): SearchIndex => cached("search-index", () => {
  const snap = snapshot();
  const { obsByModel, obsByBenchmark, variantsById } = snapshotIndex();
  const cat = shellCatalog();
  const scoreById = new Map(cat.models.filter((m) => m.score != null).map((m) => [m.id, m.score!]));
  const models: [string, string, string, number][] = snap.models
    .filter((m) => m.kind === "llm" && obsByModel.has(m.id))
    .map((m) => {
      const sc = scoreById.get(m.id);
      const cnt = new Set((obsByModel.get(m.id) ?? []).map((o) => o.benchmarkId)).size;
      return [m.id, m.name, m.labId, sc != null ? sc : -cnt] as [string, string, string, number];
    })
    .sort((a, b) => {
      const aRanked = a[3] >= 0 ? 1 : 0, bRanked = b[3] >= 0 ? 1 : 0;
      if (aRanked !== bRanked) return bRanked - aRanked;
      return b[3] - a[3];
    });
  const benchmarks: [string, string, string, string, number, number][] = snap.benchmarks
    .filter((b) => !b.proxy && obsByBenchmark.has(b.id))
    .map((b) => {
      const ms = new Set((obsByBenchmark.get(b.id) ?? []).map((o) => variantsById.get(o.variantId)?.modelId).filter(Boolean)).size;
      const access = accessOf(b);
      const flags = (b.community ? 1 : 0) | (access === "closed" ? 2 : 0) | (access === "partial" ? 4 : 0) | (b.variantOf || isSuperseded(b) ? 8 : 0);
      return [b.id, b.name, b.category, publisherOf(b), ms, flags] as [string, string, string, string, number, number];
    })
    .sort((a, b) => (a[5] & 8) - (b[5] & 8) || b[4] - a[4]);
  const labs = Object.fromEntries(snap.labs.map((l) => [l.id, l.name]));
  return { labs, models, benchmarks };
});

/** Rich directory item for /benchmarks. */
export interface BenchDirItem {
  id: string;
  name: string;
  category: string;
  categories: string[];
  publisher: string;
  host: string;
  description: string;
  models: number;
  leader?: { id: string; name: string; labId: string };
  community?: boolean;
  access?: Access;
  grading?: string;
  cost?: boolean;
  updated?: string;
  inIndex?: boolean;
  superseded?: boolean;
  variantOf?: string;
  splits?: number;
}

export const benchmarkDirectory = (): BenchDirItem[] => cached("bench-dir", () => {
  const snap = snapshot();
  const { obsByBenchmark, variantsById, modelsById, splitsByParent } = snapshotIndex();
  const indexIds = new Set(OPEN_INDEX.benchmarks.map((x) => x.id));
  const out: BenchDirItem[] = [];
  for (const b of snap.benchmarks) {
    if (b.proxy) continue;
    const obs = obsByBenchmark.get(b.id);
    if (!obs?.length) continue;
    const seen = new Set<string>();
    let bestVal = b.higherIsBetter ? -Infinity : Infinity;
    let bestModelId: string | undefined;
    let hasCost = false;
    for (const o of obs) {
      const v = variantsById.get(o.variantId);
      if (!v) continue;
      seen.add(v.modelId);
      if (o.costUsd != null && o.costUsd > 0) hasCost = true;
      if (b.higherIsBetter ? o.value > bestVal : o.value < bestVal) {
        bestVal = o.value;
        bestModelId = v.modelId;
      }
    }
    const leaderModel = bestModelId ? modelsById.get(bestModelId) : undefined;
    const facts = benchmarkFacts(b);
    const access = accessOf(b);
    const sup = isSuperseded(b);
    const splits = splitsByParent.get(b.id)?.length ?? 0;
    out.push({
      id: b.id, name: b.name, category: b.category, categories: categoriesOf(b),
      publisher: publisherOf(b), host: hostOf(b.url), description: b.description, models: seen.size,
      ...(leaderModel ? { leader: { id: leaderModel.id, name: leaderModel.name, labId: leaderModel.labId } } : {}),
      ...(b.community ? { community: true } : {}),
      ...(access ? { access } : {}),
      ...(facts.grading ? { grading: facts.grading } : {}),
      ...(hasCost ? { cost: true } : {}),
      ...(b.lastUpdated ? { updated: b.lastUpdated } : {}),
      ...(indexIds.has(b.id) ? { inIndex: true } : {}),
      ...(sup ? { superseded: true } : {}),
      ...(b.variantOf ? { variantOf: b.variantOf } : {}),
      ...(splits ? { splits } : {}),
    });
  }
  return out.sort((a, b) => Number(Boolean(b.inIndex)) - Number(Boolean(a.inIndex)) || Number(Boolean(b.community)) - Number(Boolean(a.community)) || b.models - a.models);
});

/** One benchmark's results for the catalog's models: [model index, best value, its level, cost per task?]. */
export type ScoreCell = [number, number, string, number?];
export interface ScoreBench {
  id: string;
  name: string;
  category: string;
  unit: string;
  higher: boolean;
  publisher: string;
  community?: boolean;
  access?: Access;
  description: string;
  cells: ScoreCell[];
}

/** Best result per shellCatalog model on every current primary benchmark with >=3 catalog models. */
export const scoreTable = (): ScoreBench[] => cached("scores", () => {
  const snap = snapshot();
  const { obsByBenchmark, variantsById } = snapshotIndex();
  const slot = new Map(shellCatalog().models.map((m, i) => [m.id, i]));
  const out: ScoreBench[] = [];
  for (const b of snap.benchmarks) {
    if (!b.community && (b.variantOf || isSuperseded(b))) continue;
    if (!(rankable(b) || b.category === "composite")) continue;
    const cells = new Map<number, ScoreCell>();
    for (const o of obsByBenchmark.get(b.id) ?? []) {
      const v = variantsById.get(o.variantId);
      const i = v && slot.get(v.modelId);
      if (i == null) continue;
      const cur = cells.get(i);
      if (cur && (b.higherIsBetter ? cur[1] >= o.value : cur[1] <= o.value)) continue;
      cells.set(i, [i, +o.value.toPrecision(5), v!.effort, ...(o.costUsd != null ? [+o.costUsd.toPrecision(4)] : [])] as ScoreCell);
    }
    if (cells.size < 3) continue;
    const access = accessOf(b);
    out.push({
      id: b.id, name: b.name, category: b.category, unit: b.unit, higher: b.higherIsBetter,
      publisher: publisherOf(b), ...(b.community ? { community: true } : {}), ...(access ? { access } : {}),
      description: b.description, cells: [...cells.values()],
    });
  }
  return out.sort((a, b) => b.cells.length - a.cells.length);
});

export { accessOf, publisherOf };
export type { Access };
