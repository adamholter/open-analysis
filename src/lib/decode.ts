import type { Bar } from "@/components/oa/chart";
import type { BenchmarkChart, ChartModel } from "@/lib/views";

/** A chart's compact points as bars. */
export const decodeChart = (models: ChartModel[], c: Pick<BenchmarkChart, "points">): Bar[] => c.points.map(([i, effort, value]) => {
  const m = models[i];
  return { key: `${m.id}@${effort}`, modelId: m.id, name: m.name, labId: m.labId, effort, value, ...(m.releaseDate ? { releaseDate: m.releaseDate } : {}) };
});
