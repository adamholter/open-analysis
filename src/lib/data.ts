import { readFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { factsOf, type BenchmarkFacts, type TestSet } from "@/data/benchmark-facts";
import { familyOpenWeights } from "@/data/open-weights";
import { themeById } from "@/lib/page-presets";
import type { Benchmark, Lab, Model, Observation, Snapshot, Variant } from "@/data/types";
import taskAccess from "../../config/task-access.json";

export { OPEN_INDEX, openIndexConfig } from "@/lib/open-index";

export interface ModelResult {
  benchmark: Benchmark;
  effort: string;
  value: number;
  costUsd?: number;
  durationSec?: number;
  sourceUrl: string;
  harness?: string;
}

export interface BenchmarkRow {
  modelId: string;
  name: string;
  labId: string;
  color: string;
  effort: string;
  value: number;
  costUsd?: number;
  harness?: string;
  sourceUrl: string;
}

export interface ModelFacts {
  creator?: string;
  openWeights?: boolean;
  license?: string;
  paramsB?: number;
  activeParamsB?: number;
  paramsNote?: string;
  contextTokens?: number;
  priceInPerM?: number;
  priceOutPerM?: number;
}

export interface BenchmarkRelatives {
  supersededBy?: { id: string; name: string };
  versions: { id: string; name: string; current?: boolean }[];
  parent?: { id: string; name: string };
  splits: { id: string; name: string; label: string }[];
}

interface SnapshotIndex {
  snap: Snapshot;
  modelsById: Map<string, Model>;
  labsById: Map<string, Lab>;
  benchmarksById: Map<string, Benchmark>;
  variantsById: Map<string, Variant>;
  variantsByModel: Map<string, Variant[]>;
  obsByModel: Map<string, Observation[]>;
  obsByBenchmark: Map<string, Observation[]>;
  supersededBy: Map<string, Benchmark>;
  splitsByParent: Map<string, Benchmark[]>;
  factsByModel: Map<string, ModelFacts>;
}

let cachedSnap: Snapshot | null = null;
let cachedIndex: SnapshotIndex | null = null;

export function snapshot(): Snapshot {
  cachedSnap ??= JSON.parse(gunzipSync(readFileSync(path.join(process.cwd(), "data/snapshot.json.gz"))).toString("utf8")) as Snapshot;
  return cachedSnap;
}

const LAB_COLORS = themeById("aa")!.labColors!;
export const labColor = (labId: string) => LAB_COLORS[labId] ?? LAB_COLORS.other;

const num = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? x : undefined);

/** Single-pass indexed lookup over the loaded snapshot: turns O(M * O) page generation into O(1) lookups. */
export function snapshotIndex(): SnapshotIndex {
  if (cachedIndex) return cachedIndex;
  const snap = snapshot();
  const modelsById = new Map(snap.models.map((m) => [m.id, m]));
  const labsById = new Map(snap.labs.map((l) => [l.id, l]));
  const benchmarksById = new Map(snap.benchmarks.map((b) => [b.id, b]));
  const variantsById = new Map<string, Variant>();
  const variantsByModel = new Map<string, Variant[]>();
  for (const v of snap.variants) {
    variantsById.set(v.id, v);
    const list = variantsByModel.get(v.modelId);
    if (list) list.push(v); else variantsByModel.set(v.modelId, [v]);
  }
  const obsByModel = new Map<string, Observation[]>();
  const obsByBenchmark = new Map<string, Observation[]>();
  for (const o of snap.observations) {
    if (!Number.isFinite(o.value)) continue;
    const bList = obsByBenchmark.get(o.benchmarkId);
    if (bList) bList.push(o); else obsByBenchmark.set(o.benchmarkId, [o]);
    const v = variantsById.get(o.variantId);
    if (v) {
      const mList = obsByModel.get(v.modelId);
      if (mList) mList.push(o); else obsByModel.set(v.modelId, [o]);
    }
  }
  const supersededBy = new Map<string, Benchmark>();
  const splitsByParent = new Map<string, Benchmark[]>();
  for (const b of snap.benchmarks) {
    const oldId = b.versionPolicy?.kind === "fresh" ? b.versionPolicy.supersedes : b.versionPolicy?.kind === "fallback" ? b.versionPolicy.fallbackTo : undefined;
    if (oldId && benchmarksById.has(oldId)) supersededBy.set(oldId, b);
    if (b.variantOf && benchmarksById.has(b.variantOf)) {
      const list = splitsByParent.get(b.variantOf);
      if (list) list.push(b); else splitsByParent.set(b.variantOf, [b]);
    }
  }
  const factsByModel = new Map<string, ModelFacts>();
  for (const m of snap.models) {
    const vs = variantsByModel.get(m.id) ?? [];
    let creator: string | undefined, openWeights = m.openWeights, license: string | undefined;
    let paramsB = m.paramsB, activeParamsB = m.activeParamsB, contextTokens: number | undefined;
    let priceInPerM: number | undefined, priceOutPerM: number | undefined;
    for (const v of vs) {
      for (const sm of v.sourceModels ?? (v.sourceModel ? [v.sourceModel] : [])) {
        const md = sm.metadata;
        if (!md) continue;
        creator ??= (md.creator as { name?: string } | undefined)?.name;
        if (openWeights === undefined && typeof md.isOpenWeights === "boolean") openWeights = md.isOpenWeights;
        if (!license && typeof md.licenseName === "string") license = md.licenseName;
        paramsB ??= num(md.parameters);
        activeParamsB ??= num(md.inferenceParametersActiveBillions ?? md.activeParams);
        contextTokens ??= num(md.contextWindowTokens);
        priceInPerM ??= num(md.price1mInputTokens);
        priceOutPerM ??= num(md.price1mOutputTokens);
      }
    }
    if (openWeights === undefined) openWeights = familyOpenWeights(m.id);
    if (creator || openWeights !== undefined || license || paramsB || activeParamsB || contextTokens || priceInPerM != null || priceOutPerM != null) {
      factsByModel.set(m.id, { creator, openWeights, license, paramsB, activeParamsB, paramsNote: m.paramsNote, contextTokens, priceInPerM, priceOutPerM });
    }
  }
  cachedIndex = { snap, modelsById, labsById, benchmarksById, variantsById, variantsByModel, obsByModel, obsByBenchmark, supersededBy, splitsByParent, factsByModel };
  return cachedIndex;
}

export function benchmarkById(id: string): Benchmark | undefined {
  return snapshotIndex().benchmarksById.get(id);
}

export function modelById(id: string): Model | undefined {
  return snapshotIndex().modelsById.get(id);
}

export function modelIdsWithResults(): string[] {
  return [...snapshotIndex().obsByModel.keys()];
}

export function benchmarkIdsWithResults(): string[] {
  return [...snapshotIndex().obsByBenchmark.keys()];
}

/** Every measured result for a model, O(results of model). */
export function modelResults(modelId: string): ModelResult[] {
  const { obsByModel, variantsById, benchmarksById } = snapshotIndex();
  const list = obsByModel.get(modelId);
  if (!list) return [];
  const out: ModelResult[] = [];
  for (const o of list) {
    const b = benchmarksById.get(o.benchmarkId), v = variantsById.get(o.variantId);
    if (!b || !v) continue;
    out.push({ benchmark: b, effort: v.effort, value: o.value, costUsd: o.costUsd, durationSec: o.durationSec, sourceUrl: o.sourceUrl, harness: o.harness });
  }
  return out;
}

/** One row per model (its best result) for a benchmark, best first. O(results of benchmark). */
export function benchmarkRows(benchmarkId: string): BenchmarkRow[] {
  const { obsByBenchmark, benchmarksById, variantsById, modelsById } = snapshotIndex();
  const b = benchmarksById.get(benchmarkId);
  const obs = obsByBenchmark.get(benchmarkId);
  if (!b || !obs) return [];
  const best = new Map<string, BenchmarkRow>();
  for (const o of obs) {
    const v = variantsById.get(o.variantId), m = v && modelsById.get(v.modelId);
    if (!v || !m) continue;
    const prev = best.get(m.id);
    if (prev && (b.higherIsBetter ? prev.value >= o.value : prev.value <= o.value)) continue;
    best.set(m.id, { modelId: m.id, name: m.name, labId: m.labId, color: labColor(m.labId), effort: v.effort, value: o.value, costUsd: o.costUsd, harness: o.harness, sourceUrl: o.sourceUrl });
  }
  return [...best.values()].sort((x, y) => (b.higherIsBetter ? y.value - x.value : x.value - y.value));
}

export function modelFacts(modelId: string): ModelFacts | undefined {
  return snapshotIndex().factsByModel.get(modelId);
}

/** Verified test-set and grading facts from Priors, falling back to config/task-access.json. */
const FALLBACK_PUBLIC = new Set(taskAccess.public);
const FALLBACK_CLOSED = new Set(taskAccess.closed);

export function benchmarkFacts(b: Pick<Benchmark, "id" | "variantOf" | "versionPolicy">): BenchmarkFacts {
  const f = factsOf(b);
  if (f.test) return f;
  if (FALLBACK_CLOSED.has(b.id)) return { ...f, test: "private" };
  if (FALLBACK_PUBLIC.has(b.id)) return { ...f, test: "public" };
  return f;
}

export type Access = "public" | "partial" | "closed" | undefined;

export function accessOf(b: Pick<Benchmark, "id" | "variantOf" | "versionPolicy"> | string): Access {
  const target = typeof b === "string" ? (benchmarkById(b) ?? { id: b }) : b;
  const t: TestSet | undefined = benchmarkFacts(target).test;
  if (t === "private") return "closed";
  if (t === "partial") return "partial";
  if (t === "public") return "public";
  return undefined;
}

/** Whether a benchmark is superseded by a newer version or explicitly stopped publishing. */
export function isSuperseded(b: Benchmark): boolean {
  return Boolean(b.stoppedPublishing) || snapshotIndex().supersededBy.has(b.id);
}

/** Version chain and sibling sub-boards for a benchmark page. */
export function benchmarkRelatives(b: Benchmark): BenchmarkRelatives {
  const { benchmarksById, supersededBy, splitsByParent } = snapshotIndex();
  // Walk backwards and forwards along version links to assemble the full chain oldest -> newest.
  let head: Benchmark = b;
  const seen = new Set<string>([head.id]);
  while (true) {
    const prevId = head.versionPolicy?.kind === "fresh" ? head.versionPolicy.supersedes : head.versionPolicy?.kind === "fallback" ? head.versionPolicy.fallbackTo : undefined;
    const prev = prevId ? benchmarksById.get(prevId) : undefined;
    if (!prev || seen.has(prev.id)) break;
    seen.add(prev.id);
    head = prev;
  }
  const chain: Benchmark[] = [head];
  let cur = head;
  while (true) {
    const next = supersededBy.get(cur.id);
    if (!next || seen.has(next.id)) break;
    seen.add(next.id);
    chain.push(next);
    cur = next;
  }
  const latest = supersededBy.get(b.id);
  // Follow supersession all the way to the newest replacement.
  let newest = latest;
  while (newest && supersededBy.has(newest.id) && supersededBy.get(newest.id)!.id !== newest.id) newest = supersededBy.get(newest.id);

  const parent = b.variantOf ? benchmarksById.get(b.variantOf) : undefined;
  const rootId = parent ? parent.id : b.id;
  const splits = (splitsByParent.get(rootId) ?? []).map((s) => ({ id: s.id, name: s.name, label: s.variantLabel ?? s.shortName ?? s.name }));

  return {
    ...(newest ? { supersededBy: { id: newest.id, name: newest.name } } : {}),
    versions: chain.length > 1 ? chain.map((x) => ({ id: x.id, name: x.name, current: x.id === b.id })) : [],
    ...(parent ? { parent: { id: parent.id, name: parent.name } } : {}),
    splits,
  };
}

const KNOWN_PUBLISHERS: Record<string, string> = {
  aa: "Artificial Analysis",
  "aa-personality": "Artificial Analysis",
  "aa-robotics": "Artificial Analysis",
  openrouter: "OpenRouter",
  arena: "LMArena",
  arcagi: "ARC Prize",
  frontiermath: "Epoch AI",
  "epoch-tasks": "Epoch AI",
  "epoch-eci": "Epoch AI",
  "epoch-furniture": "Epoch AI",
  simplebench: "SimpleBench",
  terminalbench: "Terminal-Bench",
  deepswe: "Datacurve",
  frontierswe: "FrontierSWE",
  frontiercode: "Cognition",
  bsbench: "Peter Gostev",
  andonlabs: "Andon Labs",
  weirdml: "WeirdML",
  zapier: "Zapier",
  roboflow: "Roboflow",
  osworld: "OSWorld",
  scale: "Scale AI",
  "scale-hss": "Scale AI",
  simpleqa: "SimpleQA",
  voxelbench: "VoxelBench",
  minebench: "MineBench",
  slopalytics: "Slopalytics",
  posttrainbench: "PostTrainBench",
  exploitbench: "ExploitBench",
  programbench: "ProgramBench",
  realapipricing: "Real API Pricing",
  bughunt: "BugHunt",
  cursorbench: "Cursor",
  duellab: "DuelLab",
  gamefeel: "GameFeel",
  "dubesor-chess": "Dubesor",
  spectrobench: "SpectroBench",
  khalilbench: "Khalil Bench",
  priorsbench: "PriorsBench",
  honeybench: "Goodhart Labs",
  "frontier-breach": "PromptArmor",
  "ramp-swebench": "Ramp",
  "ramp-accounting-bench": "Ramp Labs",
  "solidworks-bench": "Markov",
  "originbench": "DataOrigin",
  "tastebench": "Taste Labs",
  "workability-bench": "Workability Bench",
  "colleague-bench": "Zavo",
  "yesman-bench": "Yesman Bench",
  "visitbench": "Certuma",
  "noahbench": "NoahBench",
  "prinzbench": "Prinz AI",
  "qualsbench": "QualsBench",
  "tifinaghbench": "Itri Cloud Labs",
  "frontier-rsi": "Abundant AI",
  "designarena": "DesignArena",
  "metr": "METR",
  "boardbench": "BoardBench",
  "clutterbench": "ClutterBench",
  "threejs-eval": "ThreeJS Eval",
  "benchmarkheaven": "Benchmark Heaven",
  "boggs": "Jake Boggs",
};

/** Clean human publisher name: never falls back to a raw internal scraper slug when a clean host is available. */
export function publisherOf(b: Pick<Benchmark, "sourceId" | "url" | "community" | "maintainer">): string {
  if (b.community) return b.maintainer ?? "Community";
  if (KNOWN_PUBLISHERS[b.sourceId]) return KNOWN_PUBLISHERS[b.sourceId];
  if (b.sourceId.startsWith("vals")) return "Vals AI";
  if (b.sourceId.startsWith("epoch")) return "Epoch AI";
  if (b.sourceId.startsWith("aa-")) return "Artificial Analysis";
  if (b.sourceId.startsWith("scale-")) return "Scale AI";
  if (b.sourceId.startsWith("ramp-")) return "Ramp";
  try {
    const host = new URL(b.url).hostname.replace(/^www\./, "");
    if (host) return host;
  } catch { /* ignore */ }
  return b.sourceId;
}

export function hostOf(url: string): string {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; }
}
