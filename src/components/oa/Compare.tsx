"use client";
import { useEffect, useMemo, useState } from "react";
import { IconPlus, IconX } from "@tabler/icons-react";
import type { CatModel, ScoreBench } from "@/lib/views";
import { categoryLabel } from "@/lib/categories";
import { loadCatalog, loadScores, useData } from "@/lib/client-data";
import { blend, normalizer } from "@/lib/blend";
import { date, money, moneyAxis, rate, unitFormats } from "@/lib/format";
import { levelName, Pop, Seg } from "./chart";
import { Go } from "./Go";
import { usePicks } from "./Home";
import { LabLogo } from "./LabLogo";
import { Radar } from "./Radar";
import { Scatter } from "./Scatter";
import { SearchBox } from "./SearchBox";

const MAX = 4, FIRST = 15, NO_SCORES: ScoreBench[] = [];

function AddModel({ models, labs, onAdd }: { models: CatModel[]; labs: Map<string, string>; onAdd: (id: string) => void }) {
  const [q, setQ] = useState(""), s = q.trim().toLowerCase(), list = models.filter((m) => !s || `${m.name} ${labs.get(m.labId)}`.toLowerCase().includes(s));
  return (
    <Pop label="Add a model" className="oa-btn" panel="oa-picker" align="left" face={<><IconPlus size={15} stroke={1.8} aria-hidden="true" />Add model</>}>{(close) => <>
      <div className="oa-ppad"><SearchBox value={q} onChange={setQ} placeholder="Search models or labs" label="Search models" autoFocus /></div>
      <div className="oa-pscroll">
        {list.map((m) => <button key={m.id} type="button" className="oa-pmodel" onClick={() => { onAdd(m.id); setQ(""); close(); }}><LabLogo lab={m.labId} size={16} /><span>{m.name}</span><small>{m.score?.toFixed(1)}</small></button>)}
        {!list.length && <p className="oa-pnote">No model matches.</p>}
      </div>
    </>}</Pop>
  );
}

type Row = { name: string; of: (m: CatModel) => string; value?: (m: CatModel) => number | undefined; low?: boolean };

/** Two to four models side by side; the choice lives in the URL. */
export function Compare({ axes, caps, starters }: { axes: { id: string; name: string }[]; caps: Record<string, Record<string, number>>; starters: string[] }) {
  const catalog = useData(loadCatalog), scores = useData(loadScores) ?? NO_SCORES;
  const [ids, setIds] = useState<string[]>([]), [cat, setCat] = useState("all"), [shared, setShared] = useState(true), [all, setAll] = useState(false);
  const { picks, custom } = usePicks(scores, starters);
  const slot = useMemo(() => new Map(catalog?.models.map((m, i) => [m.id, i])), [catalog]), labs = useMemo(() => new Map(catalog?.labs.map((l) => [l.id, l.name])), [catalog]);

  useEffect(() => {
    if (!catalog) return;
    const known = new Set(catalog.models.map((m) => m.id)), asked = (new URL(window.location.href).searchParams.get("c") ?? "").split(",").filter((x) => known.has(x)).slice(0, MAX);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the models in the link are only known in the browser
    setIds([...asked, ...catalog.models.filter((m) => m.score != null && !asked.includes(m.id)).slice(0, Math.max(0, 2 - asked.length)).map((m) => m.id)]);
  }, [catalog]);
  const choose = (next: string[]) => {
    setIds(next);
    const url = new URL(window.location.href); url.search = `?c=${next.join(",")}`;
    window.history.replaceState(window.history.state, "", url.pathname + url.search);
  };

  const ms = useMemo(() => ids.flatMap((id) => catalog?.models[slot.get(id)!] ?? []), [ids, catalog, slot]);
  const tones = useMemo(() => new Map(ms.map((m, i) => [m.id, ms.slice(0, i).filter((o) => o.labId === m.labId).length])), [ms]);
  const points = useMemo(() => (catalog?.models ?? []).filter((m) => m.score != null && m.cost).map((m) => ({ key: m.id, modelId: m.id, name: m.name, labId: m.labId, tone: tones.get(m.id), effort: "default", x: m.cost!, y: m.score! })), [catalog, tones]);
  const yours = useMemo(() => new Map(custom ? blend(scores, picks).map((b) => [b.model, b.score]) : []), [scores, picks, custom]);
  const diffs = useMemo(() => {
    const at = ms.map((m) => slot.get(m.id)!);
    return scores.flatMap((b) => {
      if (b.joke || (cat !== "all" && b.category !== cat)) return [];
      const cells = at.map((i) => b.cells.find((c) => c[0] === i)), have = cells.filter(Boolean).length;
      if (have < 2 || (shared && have < at.length)) return [];
      const norm = normalizer(b), on = cells.flatMap((c) => (c ? [norm(c[1])] : []));
      return [{ b, cells, gap: Math.max(...on) - Math.min(...on) }];
    }).sort((a, b) => b.gap - a.gap).filter((d, i, all) => all.findIndex((x) => x.b.name === d.b.name) === i);
  }, [scores, ms, slot, cat, shared]);
  const cats = useMemo(() => [...new Set(scores.map((b) => b.category))].sort((a, b) => categoryLabel(a).localeCompare(categoryLabel(b))), [scores]);
  if (!catalog || !ms.length) return <div className="oa-none page" />;

  const num = (v: number | undefined, f: (v: number) => string) => (v == null ? "–" : f(v)), one = (v: number) => v.toFixed(1);
  const rows: Row[] = [
    { name: "Open Index", of: (m) => num(m.score, one), value: (m) => m.score },
    ...(custom ? [{ name: "Your index", of: (m: CatModel) => num(yours.get(slot.get(m.id)!), one), value: (m: CatModel) => yours.get(slot.get(m.id)!) }] : []),
    ...axes.filter((a) => ms.some((m) => caps[m.id]?.[a.id] != null)).map((a): Row => ({ name: a.name, of: (m) => num(caps[m.id]?.[a.id], one), value: (m) => caps[m.id]?.[a.id] })),
    { name: "API cost per task", of: (m) => num(m.cost, money), value: (m) => m.cost, low: true },
    { name: "On a subscription", of: (m) => num(m.costSub, money), value: (m) => m.costSub, low: true },
    { name: "Tokens per second", of: (m) => num(m.speed, rate), value: (m) => m.speed },
    { name: "Released", of: (m) => date(m.releaseDate) },
    { name: "Weights", of: (m) => (m.open == null ? "–" : m.open ? "Open" : "Closed") },
  ];
  const best = (vs: (number | undefined)[], low?: boolean) => { const on = vs.filter((v): v is number => v != null); return on.length > 1 ? (low ? Math.min(...on) : Math.max(...on)) : undefined; };
  const heads = ms.map((m) => <th key={m.id} className="num">{m.name}</th>);
  return <>
    <div className="oa-chips">
      {ms.map((m) => <span key={m.id} className="oa-chip big"><LabLogo lab={m.labId} size={18} /><Go href={`/models/${m.id}`}>{m.name}</Go>{ms.length > 1 && <button type="button" onClick={() => choose(ids.filter((x) => x !== m.id))} aria-label={`Remove ${m.name}`}><IconX size={14} stroke={2} /></button>}</span>)}
      {ms.length < MAX && <AddModel models={catalog.models.filter((m) => !ids.includes(m.id))} labs={labs} onAdd={(id) => choose([...ids, id])} />}
    </div>
    <div className="oa-ov">
      <div>
        <section><h2>By category</h2><Radar axes={axes} series={ms.map((m) => ({ key: m.id, name: m.name, labId: m.labId, tone: tones.get(m.id), values: caps[m.id] ?? {} }))} /></section>
        <section><h2>Open Index against cost</h2><Scatter points={points} xName="API cost per task" yName="Open Index" formatX={moneyAxis} height={300} focus={ids} /></section>
      </div>
      <section>
        <h2>Side by side</h2>
        <table className="oa-table oa-side">
          <thead><tr><th />{heads}</tr></thead>
          <tbody>{rows.map((r) => { const vs = ms.map((m) => r.value?.(m)), top = best(vs, r.low); return <tr key={r.name}><td>{r.name}</td>{ms.map((m, i) => <td key={m.id} className="num" data-best={(top != null && vs[i] === top) || undefined}>{r.of(m)}</td>)}</tr>; })}</tbody>
        </table>
      </section>
    </div>
    <section className="oa-sec">
      <div className="oa-sec-h"><h2>Biggest differences</h2><div className="oa-sec-e">
        {ms.length > 2 && <Seg label="Results" value={shared} options={[[true, "All have it"], [false, "Any two"]]} onChange={setShared} />}
        <select className="oa-select" aria-label="Category" value={cat} onChange={(e) => setCat(e.target.value)}><option value="all">All categories</option>{cats.map((c) => <option key={c} value={c}>{categoryLabel(c)}</option>)}</select>
      </div></div>
      <table className="oa-table oa-side">
        <thead><tr><th>Benchmark</th>{heads}</tr></thead>
        <tbody>{(all ? diffs : diffs.slice(0, FIRST)).map(({ b, cells }) => {
          const f = unitFormats(b.unit), top = best(cells.map((c) => c?.[1]), !b.higher);
          return <tr key={b.id}><td className="n"><Go href={`/benchmarks/${b.id}`}>{b.name}</Go></td>{cells.map((c, i) => <td key={ids[i]} className="num" data-best={(c && c[1] === top) || undefined} title={c && levelName(c[2])}>{c ? `${f.value(c[1])}${b.unit === "percent" ? "%" : ""}` : "–"}</td>)}</tr>;
        })}</tbody>
      </table>
      {scores.length > 0 && !diffs.length && <p className="oa-none">These models share no benchmark.</p>}
      {diffs.length > FIRST && <button type="button" className="oa-more" onClick={() => setAll(!all)}>{all ? `Show top ${FIRST}` : `Show all ${diffs.length}`}</button>}
    </section>
  </>;
}
