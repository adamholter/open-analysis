"use client";
import { useMemo, useRef, useState, type CSSProperties } from "react";
import type { BenchmarkRow } from "@/lib/data";
import { loadBenchmark, useData } from "@/lib/client-data";
import { money, moneyAxis, unitFormats } from "@/lib/format";
import { labColor } from "@/lib/lab-colors";
import { ChartMenu, levelText, saveCsv, Seg, svgPng } from "./chart";
import { Go } from "./Go";
import { LabLogo } from "./LabLogo";
import { places } from "./RankBars";
import { Scatter } from "./Scatter";
import { SearchBox } from "./SearchBox";

/** A benchmark's results as bars, best level per model. The first rows come with the page; every other row, level and the cost chart use the full file. */
export function Leaderboard({ id, name, unit, higher, first, models, results, hasCost }: { id: string; name: string; unit: string; higher: boolean; first: BenchmarkRow[]; models: number; results: number; hasCost: boolean }) {
  const [view, setView] = useState<"board" | "cost">("board"), [levels, setLevels] = useState<"best" | "all">("best"), [all, setAll] = useState(false), [q, setQ] = useState("");
  const s = q.trim().toLowerCase(), want = all || view === "cost" || levels === "all" || s.length > 0, svg = useRef<SVGSVGElement>(null);
  const [load] = useState(() => () => loadBenchmark(id)), full = useData(load, want);
  const rows = useMemo(() => {
    if (!full) return first;
    if (levels === "all") return full;
    const seen = new Set<string>();
    return full.filter((r) => !seen.has(r.modelId) && !!seen.add(r.modelId));
  }, [full, first, levels]);
  const f = unitFormats(unit), fmt = (v: number) => `${f.value(v)}${unit === "percent" ? "%" : ""}`;
  const place = useMemo(() => places(rows.map((r) => String(r.value))), [rows]);
  const harnessed = useMemo(() => new Set(rows.map((r) => r.harness)).size > 1, [rows]);
  const max = f.max ?? Math.max(1e-9, ...rows.map((r) => r.value)), list = rows.map((r, i) => ({ r, place: place[i] })).filter(({ r }) => !s || r.name.toLowerCase().includes(s));
  const shown = all || s ? list : list.slice(0, first.length), count = levels === "all" ? results : models;
  const points = useMemo(() => rows.filter((r) => r.costUsd && r.costUsd > 0).map((r, i) => ({ key: `${r.modelId}@${r.effort}#${i}`, modelId: r.modelId, name: r.name, labId: r.labId, effort: r.effort, x: r.costUsd!, y: higher ? r.value : -r.value })), [rows, higher]);
  const csv = () => loadBenchmark(id).then((d) => saveCsv(name, ["model", "reasoning level", "score", "cost per task (USD)", "harness", "source"], d.map((r) => [r.name, r.effort, r.value, r.costUsd, r.harness, r.sourceUrl])));
  return (
    <section className="oa-sec">
      <div className="oa-sec-h">
        <h2>Leaderboard</h2>
        <div className="oa-sec-e">
          {view === "board" && models > first.length && <SearchBox value={q} onChange={setQ} placeholder={`Search ${models} models`} label="Search models" />}
          {results > models && <Seg label="Levels" value={levels} options={[["best", "Best level"], ["all", "Every level"]]} onChange={setLevels} />}
          {hasCost && <Seg label="Chart" value={view} options={[["board", "Score"], ["cost", "Against cost"]]} onChange={setView} />}
          <ChartMenu title={name} onCsv={csv} onPng={view === "cost" ? () => svgPng(name, svg.current) : undefined} />
        </div>
      </div>
      {view === "cost" ? (full ? <Scatter points={points} xName="Cost per task" yName="Score" formatX={moneyAxis} formatY={(v) => fmt(higher ? v : -v)} axisY={higher ? undefined : (v) => String(+(-v).toPrecision(6))} svgRef={svg} /> : <div className="oa-none tall" />) : <>
        <div className="oa-lb" data-cost={hasCost || undefined}>
          {hasCost && <div className="oa-lb-h" aria-hidden="true"><span>Score</span><span>Cost per task</span></div>}
          {shown.map(({ r, place: p }, i) => (
            <div key={`${r.modelId}@${r.effort}#${i}`} className="oa-lb-i" style={{ "--p": `${Math.max(0.6, Math.min(100, (100 * Math.max(0, r.value)) / max)).toFixed(1)}%`, "--c": labColor(r.labId) } as CSSProperties}>
              <span className="r">{p}</span><LabLogo lab={r.labId} size={17} />
              <Go href={`/models/${r.modelId}`} className="n"><b>{r.name}</b><small>{[levelText(r.effort), harnessed && r.harness].filter(Boolean).join(", ")}</small></Go>
              <i /><a href={r.sourceUrl} rel="noreferrer" className="v" title="Open the source">{fmt(r.value)}</a>
              {hasCost && <span className="c">{r.costUsd != null ? money(r.costUsd) : "–"}</span>}
            </div>
          ))}
        </div>
        {!shown.length && <p className="oa-none">{full ? "No model matches." : ""}</p>}
        {!s && count > first.length && <button type="button" className="oa-more" onClick={() => setAll(!all)}>{all ? `Show top ${first.length}` : `Show all ${count}`}</button>}
      </>}
    </section>
  );
}
