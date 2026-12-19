/**
 * Client-side cached fetchers for static JSON splits in /data/*.json.
 * Keeps every page's HTML tiny while giving instant full search, all benchmark charts, and custom index blending.
 */
import type { BenchmarkCharts, SearchIndex, ScoreBench, ShellCatalog } from "@/lib/views";
import type { CapabilityData } from "@/lib/bars";

const cache = new Map<string, Promise<unknown>>();

function loadJson<T>(url: string): Promise<T> {
  let p = cache.get(url);
  if (!p) {
    p = fetch(url).then((r) => {
      if (!r.ok) throw new Error(`${url}: ${r.status}`);
      return r.json();
    });
    cache.set(url, p);
  }
  return p as Promise<T>;
}

export const loadCatalog = () => loadJson<ShellCatalog>("/data/catalog.json");
export const loadSearchIndex = () => loadJson<SearchIndex>("/data/search.json");
export const loadAllBenchmarks = () => loadJson<BenchmarkCharts>("/data/benchmarks.json");
export const loadScoreTable = () => loadJson<ScoreBench[]>("/data/scores.json");
export const loadAllCaps = () => loadJson<CapabilityData[]>("/data/caps.json");
