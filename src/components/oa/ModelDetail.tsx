"use client";
import Link from "next/link";
import { useDeferredValue, useMemo, useState } from "react";
import { IconExternalLink, IconLock } from "@tabler/icons-react";
import type { ModelEffortRow, ModelHighlightRow, ModelResultRow } from "@/lib/bars";
import { categoryLabel } from "@/lib/categories";
import { money, rate } from "@/lib/format";
import { useLabColor } from "./palette";
import { ModelRadar } from "./ModelRadar";
import { SearchBox } from "./SearchBox";
import { effortName } from "./ModelPicker";

type Tab = "overview" | "benchmarks" | "efforts";

function fmtScore(unit: string, v: number) {
  if (unit === "percent") return `${v.toFixed(1)}%`;
  if (unit === "usd") return money(v);
  if (unit === "seconds") return `${v.toFixed(v >= 10 ? 0 : 1)}s`;
  return v.toFixed(unit === "elo" ? 0 : 1);
}

function HighlightRows({ rows, color }: { rows: ModelHighlightRow[]; color: string }) {
  return (
    <div className="oa-hrows">
      {rows.map((r) => (
        <Link key={r.benchmarkId} href={`/benchmarks/${r.benchmarkId}`} className="oa-hrow">
          <span className="oa-hname">
            <b>{r.name}</b>
            {r.effort !== "default" && <small>{r.effort}</small>}
          </span>
          <span className="oa-hval">{fmtScore(r.unit, r.value)}</span>
          <span className="oa-hrank">#{r.rank}<small>/{r.of}</small></span>
          <span className="oa-hbar"><i style={{ width: `${Math.max(4, r.pct)}%`, background: color }} /></span>
        </Link>
      ))}
    </div>
  );
}

/** Priors-style tabbed Model detail body: Overview (By category radar + Best/Weakest), Benchmarks (searchable), Reasoning & cost. */
export function ModelDetail({ id, name, labId, axes, caps, capRanks, median, bestAt, weakestAt, effortRows, results }: {
  id: string;
  name: string;
  labId: string;
  axes: { id: string; name: string }[];
  caps: Record<string, number>;
  capRanks: Record<string, [number, number]>;
  median: Record<string, number>;
  bestAt: ModelHighlightRow[];
  weakestAt: ModelHighlightRow[];
  effortRows: ModelEffortRow[];
  results: ModelResultRow[];
}) {
  const labColor = useLabColor();
  const color = labColor(labId);
  const hasOverview = Object.keys(caps).length >= 3 || bestAt.length > 0;
  const [tab, setTab] = useState<Tab>(hasOverview ? "overview" : "benchmarks");
  const [q, setQ] = useState("");
  const deferredQ = useDeferredValue(q);
  const [cat, setCat] = useState("all");
  const [showOlder, setShowOlder] = useState(false);

  const cats = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of results) {
      if (!showOlder && r.superseded) continue;
      for (const c of r.categories) counts.set(c, (counts.get(c) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [results, showOlder]);

  const filtered = useMemo(() => {
    const s = deferredQ.trim().toLowerCase();
    return results.filter((r) => {
      if (!showOlder && !s && r.superseded) return false;
      if (cat !== "all" && !r.categories.includes(cat)) return false;
      if (s && !`${r.name} ${r.publisher} ${categoryLabel(r.category)}`.toLowerCase().includes(s)) return false;
      return true;
    });
  }, [results, deferredQ, cat, showOlder]);

  const olderCount = useMemo(() => results.filter((r) => r.superseded).length, [results]);

  return (
    <div className="oa-stack">
      <div className="oa-tabrow">
        <div className="oa-tabs" role="tablist" aria-label="Model views">
          {hasOverview && <button type="button" role="tab" aria-selected={tab === "overview"} onClick={() => setTab("overview")}>Overview</button>}
          <button type="button" role="tab" aria-selected={tab === "benchmarks"} onClick={() => setTab("benchmarks")}>Benchmarks <small>{results.length}</small></button>
          {effortRows.length > 0 && <button type="button" role="tab" aria-selected={tab === "efforts"} onClick={() => setTab("efforts")}>Reasoning &amp; cost</button>}
        </div>
      </div>

      {tab === "overview" && (
        <div className="oa-mp-overview">
          {Object.keys(caps).length >= 3 && (
            <div className="oa-card">
              <div className="oa-chead">
                <div className="oa-ctitle">
                  <h3>By category</h3>
                  <p>Capability index scores against field median</p>
                </div>
              </div>
              <div className="oa-mp-radar">
                <ModelRadar axes={axes} id={id} name={name} labId={labId} values={caps} median={median} />
                <div className="oa-legend">
                  <span><i style={{ background: color }} />{name}</span>
                  <span><i style={{ background: "var(--grey)", opacity: 0.6 }} />Field median</span>
                </div>
              </div>
              <div className="oa-caplist" style={{ marginTop: 16 }}>
                {axes.filter((a) => caps[a.id] != null).map((a) => {
                  const v = caps[a.id], rk = capRanks[a.id];
                  return (
                    <button key={a.id} type="button" className="oa-caprow oa-capbtn" onClick={() => { setCat(a.id.replace(/^cap-/, "")); setTab("benchmarks"); }}>
                      <span>{a.name}</span>
                      <i><b style={{ width: `${v}%`, background: color }} className="oa-capfill" /></i>
                      <strong>{v.toFixed(1)}</strong>
                      <small>{rk ? `#${rk[0]}/${rk[1]}` : ""}</small>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="oa-stack">
            {bestAt.length > 0 && (
              <div className="oa-card">
                <div className="oa-chead"><div className="oa-ctitle"><h3>Best at</h3><p>Highest placements across current benchmarks</p></div></div>
                <HighlightRows rows={bestAt} color={color} />
              </div>
            )}
            {weakestAt.length > 0 && (
              <div className="oa-card">
                <div className="oa-chead"><div className="oa-ctitle"><h3>Weakest at</h3><p>Lowest placements across current benchmarks</p></div></div>
                <HighlightRows rows={weakestAt} color={color} />
              </div>
            )}
            <div>
              <button type="button" className="oa-btn" onClick={() => setTab("benchmarks")}>All {results.length} benchmarks</button>
            </div>
          </div>
        </div>
      )}

      {tab === "benchmarks" && (
        <div className="oa-card oa-mt">
          <div className="oa-mtools">
            <div style={{ width: 280, maxWidth: "100%" }}>
              <SearchBox value={q} onChange={setQ} placeholder="Search benchmarks or publishers" label="Search benchmarks" />
            </div>
            <select className="oa-select" aria-label="Category" value={cat} onChange={(e) => setCat(e.target.value)}>
              <option value="all">All categories</option>
              {cats.map(([c, n]) => <option key={c} value={c}>{categoryLabel(c)} ({n})</option>)}
            </select>
            {olderCount > 0 && (
              <label className="oa-check">
                <input type="checkbox" checked={showOlder} onChange={(e) => setShowOlder(e.target.checked)} />
                Older versions &amp; sub-boards ({olderCount})
              </label>
            )}
            <span className="oa-muted" style={{ marginLeft: "auto", fontSize: 12.5 }}>{filtered.length} results</span>
          </div>
          <div className="oa-scroll">
            <table className="oa-table">
              <thead>
                <tr><th>Benchmark</th><th>Category</th><th>Publisher</th><th>Level</th><th className="num">Score</th><th className="num">Rank</th><th className="num">Cost / task</th></tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.benchmarkId}>
                    <td>
                      <Link href={`/benchmarks/${r.benchmarkId}`} title={r.description}>{r.name}</Link>
                      {r.access === "closed" && <IconLock size={11} stroke={2} className="oa-lock" aria-label="Private test set" />}
                      {r.community && <span className="oa-badge">Community</span>}
                    </td>
                    <td className="oa-muted">{categoryLabel(r.category)}</td>
                    <td className="oa-muted">{r.publisher}</td>
                    <td>{r.effort === "default" ? "–" : r.effort}</td>
                    <td className="num">
                      <a href={r.sourceUrl} rel="noreferrer" className="oa-ext" title="Open publisher source">
                        {fmtScore(r.unit, r.value)}<IconExternalLink size={11} stroke={1.8} aria-hidden="true" />
                      </a>
                    </td>
                    <td className="num">{r.rank ? <>#{r.rank[0]} <small className="oa-muted">of {r.rank[1]}</small></> : "–"}</td>
                    <td className="num">{r.costUsd != null ? money(r.costUsd) : "–"}</td>
                  </tr>
                ))}
                {!filtered.length && <tr><td colSpan={7} className="oa-muted" style={{ padding: 20 }}>No benchmark results match.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "efforts" && (
        <div className="oa-card oa-mt">
          <div className="oa-mtools">
            <span style={{ fontWeight: 500 }}>Open Index by reasoning level</span>
            <span className="oa-muted" style={{ marginLeft: "auto", fontSize: 12.5 }}>Each level is measured independently</span>
          </div>
          <div className="oa-scroll">
            <table className="oa-table">
              <thead>
                <tr><th>Level</th><th className="num">Open Index</th><th className="num">Rank</th><th className="num">API cost / task</th><th className="num">Sub cost / task</th><th className="num">Output speed</th><th className="num">Index coverage</th></tr>
              </thead>
              <tbody>
                {effortRows.map((e) => (
                  <tr key={e.effort}>
                    <td><b>{effortName(e.effort)}</b></td>
                    <td className="num"><b>{e.score.toFixed(1)}</b></td>
                    <td className="num">#{e.rank}</td>
                    <td className="num">{e.costApi != null ? money(e.costApi) : "–"}</td>
                    <td className="num">{e.costSub != null ? money(e.costSub) : "–"}</td>
                    <td className="num">{e.speed != null ? `${rate(e.speed)} tok/s` : "–"}</td>
                    <td className="num oa-muted">{e.measured} benchmarks</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
