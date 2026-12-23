/** Cached loaders for the static JSON in /data: pages ship what they show first, and these bring the rest. */
import { useEffect, useState } from "react";
import type { BenchDirItem, BenchmarkCharts, ScoreBench, SearchIndex, ShellCatalog } from "@/lib/views";
import type { CapabilityData, HomeCharts, ModelResultRow, ModelRow } from "@/lib/bars";
import type { BenchmarkRow } from "@/lib/data";

const cache = new Map<string, Promise<unknown>>();

function load<T>(name: string): Promise<T> {
  let p = cache.get(name);
  if (!p) {
    p = fetch(`/data/${name}.json`).then((r) => {
      if (!r.ok) throw new Error(`/data/${name}.json: ${r.status}`);
      return r.json();
    });
    p.catch(() => cache.delete(name));
    cache.set(name, p);
  }
  return p as Promise<T>;
}

export const loadCatalog = () => load<ShellCatalog>("catalog");
export const loadSearchIndex = () => load<SearchIndex>("search");
export const loadHome = () => load<HomeCharts>("home");
export const loadCapabilities = () => load<CapabilityData[]>("caps");
export const loadCharts = () => load<BenchmarkCharts>("charts");
export const loadScores = () => load<ScoreBench[]>("scores");
export const loadModels = () => load<ModelRow[]>("models");
export const loadDirectory = () => load<BenchDirItem[]>("benchmarks");
export const loadBenchmark = (id: string) => load<BenchmarkRow[]>(`benchmark/${encodeURIComponent(id)}`);
export const loadModel = (id: string) => load<ModelResultRow[]>(`model/${encodeURIComponent(id)}`);

/** The loaded data once `when` holds; null until it arrives. `loader` must be stable. */
export function useData<T>(loader: () => Promise<T>, when = true): T | null {
  const [data, setData] = useState<T | null>(null);
  useEffect(() => {
    if (!when) return;
    let live = true;
    loader().then((d) => { if (live) setData(d); }, () => {});
    return () => { live = false; };
  }, [loader, when]);
  return data;
}

/** True once the page has settled, for work that can wait. */
export function useIdle(): boolean {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    if (!("requestIdleCallback" in window)) { const t = setTimeout(() => setIdle(true), 600); return () => clearTimeout(t); }
    const id = window.requestIdleCallback(() => setIdle(true), { timeout: 2000 });
    return () => window.cancelIdleCallback(id);
  }, []);
  return idle;
}
