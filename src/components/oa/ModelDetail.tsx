"use client";
import { useDeferredValue, useMemo, useState, type CSSProperties } from "react";
import type { ModelEffortRow, ModelHighlightRow } from "@/lib/bars";
import { categoryLabel } from "@/lib/categories";
import { loadModel, useData, useIdle } from "@/lib/client-data";
import { money, rate, unitFormats } from "@/lib/format";
import { labColor } from "@/lib/lab-colors";
import { levelName, levelText } from "./chart";
import { Go } from "./Go";
import { Radar } from "./Radar";
import { SearchBox } from "./SearchBox";

const shown = (unit: string, v: number) => `${unitFormats(unit).value(v)}${unit === "percent" ? "%" : ""}`;
const FIRST = 40;

function Highlights({ title, rows, lab }: { title: string; rows: ModelHighlightRow[]; lab: string }) {
  if (!rows.length) return null;
  return (
    <section>
      <h2>{title}</h2>
      {rows.map((r) => (
        <Go key={r.benchmarkId} href={`/benchmarks/${r.benchmarkId}`} className="oa-hl" style={{ "--p": `${Math.max(2, r.pct)}%`, "--c": labColor(lab) } as CSSProperties}>
          <span>{r.name}{levelText(r.effort) && <small>{levelText(r.effort)}</small>}</span><span>{shown(r.unit, r.value)}</span><b>#{r.rank}<small> of {r.of}</small></b><i />
        </Go>
      ))}
    </section>
  );
}

type Tab = "overview" | "benchmarks" | "levels";

export function ModelDetail({ id, name, labId, axes, caps, capRanks, median, bestAt, weakestAt, levels, count }: {
  id: string; name: string; labId: string; axes: { id: string; name: string }[]; caps: Record<string, number>; capRanks: Record<string, [number, number]>; median: Record<string, number>;
  bestAt: ModelHighlightRow[]; weakestAt: ModelHighlightRow[]; levels: ModelEffortRow[]; count: number;
}) {
  const radar = Object.keys(caps).length >= 3, overview = radar || bestAt.length > 0;
  const [tab, setTab] = useState<Tab>(overview ? "overview" : "benchmarks"), [cat, setCat] = useState("all");
  const tabs: [Tab, string][] = [...(overview ? [["overview", "Overview"] as [Tab, string]] : []), ["benchmarks", `${count} benchmarks`], ...(levels.length ? [["levels", "Levels and cost"] as [Tab, string]] : [])];
  const idle = useIdle(), [load] = useState(() => () => loadModel(id)), results = useData(load, tab === "benchmarks" || idle);
  return <>
    <div className="oa-ptabs" role="tablist" aria-label="Views">{tabs.map(([t, label]) => <button key={t} type="button" role="tab" aria-selected={t === tab} onClick={() => setTab(t)}>{label}</button>)}</div>
    {tab === "overview" && (
      <div className="oa-ov">
        {radar && <section><h2>By category</h2><Radar axes={axes} notes={Object.fromEntries(Object.entries(caps).map(([k, v]) => [k, `${v.toFixed(1)}${capRanks[k] ? `, #${capRanks[k][0]}` : ""}`]))} series={[{ key: "median", name: "Median model", values: median }, { key: id, name, labId, values: caps }]} onPick={(a) => { setCat(a.replace(/^cap-/, "")); setTab("benchmarks"); }} /></section>}
        <div><Highlights title="Best at" rows={bestAt} lab={labId} /><Highlights title="Weakest at" rows={weakestAt} lab={labId} /></div>
      </div>
    )}
    {tab === "benchmarks" && <Results rows={results} cat={cat} setCat={setCat} />}
    {tab === "levels" && (
      <div className="oa-xs"><table className="oa-table">
        <thead><tr><th>Reasoning level</th><th className="num">Open Index</th><th className="num">API cost per task</th><th className="num">On a subscription</th><th className="num">Tokens/s</th><th className="num">Index benchmarks</th></tr></thead>
        <tbody>{levels.map((l) => <tr key={l.effort}><td><b>{levelName(l.effort)}</b></td><td className="num"><b>{l.score.toFixed(1)}</b></td><td className="num">{l.costApi != null ? money(l.costApi) : "–"}</td><td className="num">{l.costSub != null ? money(l.costSub) : "–"}</td><td className="num">{l.speed != null ? rate(l.speed) : "–"}</td><td className="num">{l.measured}</td></tr>)}</tbody>
      </table></div>
    )}
  </>;
}

function Results({ rows, cat, setCat }: { rows: Awaited<ReturnType<typeof loadModel>> | null; cat: string; setCat: (c: string) => void }) {
  const [q, setQ] = useState(""), s = useDeferredValue(q).trim().toLowerCase(), [old, setOld] = useState(false), [all, setAll] = useState(false);
  const base = useMemo(() => (rows ?? []).filter((r) => old || s || !r.superseded), [rows, old, s]);
  const cats = useMemo(() => { const n = new Map<string, number>(); for (const r of base) for (const c of r.categories) n.set(c, (n.get(c) ?? 0) + 1); return [...n].sort((a, b) => b[1] - a[1]); }, [base]);
  const found = base.filter((r) => (cat === "all" || r.categories.includes(cat)) && (!s || `${r.name} ${r.publisher}`.toLowerCase().includes(s))), list = all ? found : found.slice(0, FIRST);
  if (!rows) return <div className="oa-none tall" />;
  return (
    <div>
      <div className="oa-tools">
        <SearchBox value={q} onChange={setQ} placeholder="Search benchmarks" label="Search benchmarks" />
        <select className="oa-select" aria-label="Category" value={cat} onChange={(e) => setCat(e.target.value)}><option value="all">All categories</option>{cats.map(([c, n]) => <option key={c} value={c}>{categoryLabel(c)} ({n})</option>)}</select>
        <label className="oa-check"><input type="checkbox" checked={old} onChange={(e) => setOld(e.target.checked)} />Older versions and sub-boards</label>
      </div>
      <table className="oa-table oa-results">
        <thead><tr><th>Benchmark</th><th className="w2">Publisher</th><th className="w1">Level</th><th className="num">Score</th><th className="num">Rank</th><th className="num w1">Cost per task</th></tr></thead>
        <tbody>{list.map((r) => <tr key={r.benchmarkId}><td className="n"><Go href={`/benchmarks/${r.benchmarkId}`}>{r.name}</Go></td><td className="w2">{r.publisher}</td><td className="w1">{levelText(r.effort)}</td><td className="num"><a href={r.sourceUrl} rel="noreferrer" title="Open the source">{shown(r.unit, r.value)}</a></td><td className="num">{r.rank && <>#{r.rank[0]} <small>of {r.rank[1]}</small></>}</td><td className="num w1">{r.costUsd != null ? money(r.costUsd) : ""}</td></tr>)}</tbody>
      </table>
      {!found.length && <p className="oa-none">No benchmark matches.</p>}
      {found.length > FIRST && <button type="button" className="oa-more" onClick={() => setAll(!all)}>{all ? `Show top ${FIRST}` : `Show all ${found.length}`}</button>}
    </div>
  );
}
