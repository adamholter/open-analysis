"use client";
import { useRouter } from "next/navigation";
import { startTransition, useDeferredValue, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { IconArrowDown, IconArrowUp, IconCheck, IconLockOpen } from "@tabler/icons-react";
import type { ModelRow } from "@/lib/bars";
import { loadModels, useData } from "@/lib/client-data";
import { age, date, money, rate } from "@/lib/format";
import { labColor } from "@/lib/lab-colors";
import { Seg } from "./chart";
import { Go } from "./Go";
import { LabLogo } from "./LabLogo";
import { places } from "./RankBars";
import { SearchBox } from "./SearchBox";

type Key = "name" | "score" | "cost" | "speed" | "release" | "results";
const CHUNK = 80, LABS = 14;

/** Every model with results. The ranked ones come with the page; the rest load after it. */
export function ModelsTable({ first, labs, total, asOf }: { first: ModelRow[]; labs: { id: string; name: string; ranked: number; total: number }[]; total: number; asOf: string }) {
  const router = useRouter(), all = useData(loadModels), rows = all ?? first;
  const [q, setQ] = useState(""), s = useDeferredValue(q).trim().toLowerCase(), [lab, setLab] = useState("all"), [moreLabs, setMoreLabs] = useState(false);
  const [tier, setTier] = useState<"ranked" | "all">("ranked"), [open, setOpen] = useState(false), [basis, setBasis] = useState<"api" | "sub">("api");
  const [sort, setSort] = useState<{ k: Key; dir: 1 | -1 }>({ k: "score", dir: -1 }), [picked, setPicked] = useState<string[]>([]);
  const names = useMemo(() => new Map(labs.map((l) => [l.id, l.name])), [labs]);

  const shown = useMemo(() => {
    const val = (r: ModelRow): number | string | undefined => (sort.k === "name" ? r.name.toLowerCase() : sort.k === "release" ? r.releaseDate : sort.k === "cost" ? (basis === "sub" ? r.costSub : r.cost) : r[sort.k as "score" | "speed" | "results"]);
    return rows
      .filter((r) => (lab === "all" || r.labId === lab) && (!open || r.open) && (s ? `${r.name} ${names.get(r.labId)}`.toLowerCase().includes(s) : tier === "all" || r.score != null))
      .sort((a, b) => {
        const x = val(a), y = val(b);
        if (x == null || y == null) return Number(x == null) - Number(y == null) || b.results - a.results;
        return (x < y ? -1 : x > y ? 1 : 0) * sort.dir;
      });
  }, [rows, lab, open, s, names, tier, sort, basis]);
  const rank = useMemo(() => { const on = rows.filter((r) => r.score != null), at = places(on.map((r) => r.score!.toFixed(1))); return new Map(on.map((r, i) => [r.id, at[i]])); }, [rows]);

  const list = `${lab}|${s}|${tier}|${open}|${sort.k}${sort.dir}`, [drawn, setDrawn] = useState({ list, n: CHUNK });
  if (drawn.list !== list) setDrawn({ list, n: CHUNK });
  const more = shown.length > drawn.n, end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!more || !end.current) return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) startTransition(() => setDrawn((d) => ({ ...d, n: d.n + CHUNK }))); }, { rootMargin: "1200px 0px" });
    io.observe(end.current); return () => io.disconnect();
  }, [more, drawn.n]);

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < 4 ? [...p, id] : p));
  const th = (k: Key, label: string, cls?: string) => (
    <th className={cls} aria-sort={sort.k === k ? (sort.dir > 0 ? "ascending" : "descending") : undefined}>
      <button type="button" onClick={() => setSort(sort.k === k ? { k, dir: -sort.dir as 1 | -1 } : { k, dir: k === "name" || k === "cost" ? 1 : -1 })}>{label}{sort.k === k && (sort.dir > 0 ? <IconArrowUp size={13} stroke={2} /> : <IconArrowDown size={13} stroke={2} />)}</button>
    </th>
  );
  const railed = moreLabs ? labs : labs.filter((l) => tier === "all" || l.ranked).slice(0, LABS);

  return (
    <div className="oa-dir">
      <aside aria-label="Labs">
        <button type="button" aria-current={lab === "all" || undefined} onClick={() => setLab("all")}>All labs</button>
        {railed.map((l) => <button key={l.id} type="button" aria-current={lab === l.id || undefined} onClick={() => { setLab(l.id); if (!l.ranked) setTier("all"); }}><LabLogo lab={l.id} name={l.name} size={18} /><span>{l.name}</span><small>{tier === "all" ? l.total : l.ranked || ""}</small></button>)}
        {labs.length > railed.length || moreLabs ? <button type="button" className="m" onClick={() => setMoreLabs(!moreLabs)}>{moreLabs ? "Fewer labs" : `${labs.length - railed.length} more labs`}</button> : null}
      </aside>
      <div>
        <div className="oa-tools">
          <SearchBox value={q} onChange={setQ} placeholder={`Search ${total} models`} label="Search models" />
          <select className="oa-select oa-phone" aria-label="Lab" value={lab} onChange={(e) => setLab(e.target.value)}><option value="all">All labs</option>{labs.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
          <Seg label="Models" value={tier} options={[["ranked", "Ranked"], ["all", "All"]]} onChange={setTier} />
          <Seg label="Cost" value={basis} options={[["api", "API cost"], ["sub", "Subscription"]]} onChange={setBasis} />
          <button type="button" className="oa-btn" aria-pressed={open} onClick={() => setOpen(!open)}><IconLockOpen size={16} stroke={1.6} aria-hidden="true" />Open weights</button>
        </div>
        {picked.length > 0 && <div className="oa-cmpgo">
          <span>{picked.length === 1 ? "Pick another to compare" : `${picked.length} models picked`}</span>
          <button type="button" className="oa-btn" onClick={() => setPicked([])}>Clear</button>
          <button type="button" className="oa-cta" disabled={picked.length < 2} onClick={() => router.push(`/compare?c=${picked.map(encodeURIComponent).join(",")}`)}>Compare</button>
        </div>}
        <table className="oa-table oa-models">
          <thead><tr><th className="k"><span className="sr-only">Compare</span></th><th className="r">Rank</th>{th("name", "Model")}{th("score", "Open Index", "s")}{th("cost", "Cost per task", "num w1")}{th("speed", "Tokens/s", "num w2")}{th("release", "Released", "num w2")}{th("results", "Benchmarks", "num w3")}</tr></thead>
          <tbody>
            {shown.slice(0, drawn.n).map((r) => {
              const on = picked.includes(r.id), rel = age(r.releaseDate, asOf), cost = basis === "sub" ? r.costSub : r.cost;
              return (
                <tr key={r.id}>
                  <td className="k"><button type="button" role="checkbox" aria-checked={on} aria-label={`Compare ${r.name}`} disabled={!on && picked.length >= 4} onClick={() => toggle(r.id)}><i className="oa-cb" data-state={on ? "on" : "off"}>{on && <IconCheck size={11} stroke={3} />}</i></button></td>
                  <td className="r">{rank.get(r.id) ?? ""}</td>
                  <td className="n"><Go href={`/models/${r.id}`}><LabLogo lab={r.labId} name={names.get(r.labId)} size={18} /><b>{r.name}</b>{r.open && <IconLockOpen size={14} stroke={1.6} aria-label="Open weights" />}<small>{names.get(r.labId)}</small></Go></td>
                  <td className="s">{r.score != null ? <span className="oa-q" style={{ "--p": `${r.score}%`, "--c": labColor(r.labId) } as CSSProperties}>{r.score.toFixed(1)}<i /></span> : <small>{r.best ? `#${r.best.rank} in ${r.best.name}` : ""}</small>}</td>
                  <td className="num w1">{cost != null ? money(cost) : ""}</td><td className="num w2">{r.speed != null ? rate(r.speed) : ""}</td>
                  <td className="num w2" data-new={rel.fresh || undefined} title={date(r.releaseDate)}>{rel.text}</td><td className="num w3">{r.results}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!shown.length && <p className="oa-none tall">{all ? "No model matches." : ""}</p>}
        {more && <div ref={end} style={{ height: 1 }} />}
      </div>
    </div>
  );
}
