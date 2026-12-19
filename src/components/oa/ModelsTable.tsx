"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { IconArrowDown, IconArrowUp, IconCheck, IconLockOpen } from "@tabler/icons-react";
import { LabLogo } from "./LabLogo";
import { warmLabLogos } from "./warm-logos";
import { useLabColor } from "./palette";
import type { ModelRow } from "@/lib/bars";
import { age, date, money, rate } from "@/lib/format";
import { SearchBox } from "./SearchBox";

type Key = "name" | "release" | "score" | "cost" | "speed" | "results";
const PAGE_SIZE = 80;

/**
 * Priors-inspired Models directory: left lab sidebar rail with real logos & counts,
 * compact filter bar, one-line rows with proportional score bars, compare checkboxes, and incremental rendering.
 */
export function ModelsTable({ rows, labs, indexSize, asOf }: {
  rows: ModelRow[];
  labs: { id: string; name: string }[];
  indexSize: number;
  asOf: string;
}) {
  const router = useRouter();
  const labColor = useLabColor();
  const [q, setQ] = useState("");
  const deferredQ = useDeferredValue(q);
  const [sort, setSort] = useState<{ k: Key; dir: 1 | -1 }>({ k: "score", dir: -1 });
  const [lab, setLab] = useState("all");
  const [tier, setTier] = useState<"ranked" | "all">("ranked");
  const [openOnly, setOpenOnly] = useState(false);
  const [basis, setBasis] = useState<"api" | "sub">("api");
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [limit, setLimit] = useState(PAGE_SIZE);

  const labName = useMemo(() => new Map(labs.map((l) => [l.id, l.name])), [labs]);
  const s = deferredQ.trim().toLowerCase();

  // Base filtered set (ignoring lab & tier) for lab rail counts.
  const base = useMemo(() => rows.filter((r) => {
    if (openOnly && r.open !== true) return false;
    if (s && !`${r.name} ${labName.get(r.labId) ?? r.labId} ${r.id}`.toLowerCase().includes(s)) return false;
    return true;
  }), [rows, openOnly, s, labName]);

  // Lab rail counts: [rankedCount, totalCount] per lab, sorted by ranked count then total.
  const labStats = useMemo(() => {
    const map = new Map<string, { ranked: number; total: number }>();
    for (const r of base) {
      const cur = map.get(r.labId) ?? { ranked: 0, total: 0 };
      cur.total++;
      if (r.score != null) cur.ranked++;
      map.set(r.labId, cur);
    }
    return labs
      .filter((l) => map.has(l.id))
      .map((l) => ({ ...l, ...map.get(l.id)! }))
      .sort((a, b) => b.ranked - a.ranked || b.total - a.total || a.name.localeCompare(b.name));
  }, [base, labs]);

  const rankedTotal = useMemo(() => base.filter((r) => r.score != null).length, [base]);
  const hasSub = useMemo(() => rows.some((r) => r.costSub != null), [rows]);

  const costOf = (r: ModelRow) => (basis === "sub" ? (r.costSub ?? r.cost) : r.cost);

  const shown = useMemo(() => {
    const val = (r: ModelRow, k: Key): number | string | undefined => {
      if (k === "name") return r.name.toLowerCase();
      if (k === "release") return r.releaseDate;
      if (k === "score") return r.score;
      if (k === "cost") return costOf(r);
      if (k === "speed") return r.speed;
      return r.results;
    };
    const searching = s.length > 0;
    return base
      .filter((r) => (lab === "all" || r.labId === lab) && (searching || tier === "all" || r.score != null))
      .sort((a, b) => {
        const x = val(a, sort.k), y = val(b, sort.k);
        if (x == null && y == null) return b.results - a.results;
        if (x == null) return 1;
        if (y == null) return -1;
        return (x < y ? -1 : x > y ? 1 : 0) * sort.dir;
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- costOf tracks basis
  }, [base, lab, tier, s, sort, basis]);

  useEffect(() => { warmLabLogos(labStats.slice(0, 20).map((l) => l.id)); }, [labStats]);

  const topScore = Math.max(1, ...rows.map((r) => r.score ?? 0));
  const toggleCompare = (id: string) => setCompareIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 4 ? [...prev, id] : prev));

  const th = (k: Key, label: string, num = false) => (
    <th key={k} className={num ? "num" : undefined} aria-sort={sort.k === k ? (sort.dir > 0 ? "ascending" : "descending") : undefined}>
      <button type="button" className="oa-thsort" onClick={() => setSort(sort.k === k ? { k, dir: (sort.dir * -1) as 1 | -1 } : { k, dir: k === "name" || k === "cost" ? 1 : -1 })}>
        {label}{sort.k === k && (sort.dir > 0 ? <IconArrowUp size={12} stroke={2} /> : <IconArrowDown size={12} stroke={2} />)}
      </button>
    </th>
  );

  return (
    <div className="oa-dir">
      <aside className="oa-dir-rail" aria-label="Filter by lab">
        <button type="button" className="oa-rail-item" aria-current={lab === "all" || undefined} onClick={() => { setLab("all"); setLimit(PAGE_SIZE); }}>
          <span>All labs</span>
          <small>{rankedTotal}/{base.length}</small>
        </button>
        {labStats.map((l) => (
          <button key={l.id} type="button" className="oa-rail-item" aria-current={lab === l.id || undefined} onClick={() => { setLab(l.id); setLimit(PAGE_SIZE); }}>
            <LabLogo lab={l.id} name={l.name} size={17} />
            <span className="oa-trunc">{l.name}</span>
            <small>{l.ranked}/{l.total}</small>
          </button>
        ))}
      </aside>

      <div className="oa-dir-main">
        <div className="oa-dir-search">
          <SearchBox value={q} onChange={(v) => { setQ(v); setLimit(PAGE_SIZE); }} placeholder="Search models or labs" label="Search models" />
          <select aria-label="Lab" className="oa-select oa-mob-lab" value={lab} onChange={(e) => { setLab(e.target.value); setLimit(PAGE_SIZE); }}>
            <option value="all">All labs ({base.length})</option>
            {labStats.map((l) => <option key={l.id} value={l.id}>{l.name} ({l.ranked}/{l.total})</option>)}
          </select>
        </div>

        <div className="oa-dir-tools">
          {!s && (
            <div className="oa-seg" role="group" aria-label="Show models">
              <button type="button" aria-pressed={tier === "ranked"} onClick={() => { setTier("ranked"); setLimit(PAGE_SIZE); }}>Ranked <small>{rankedTotal}</small></button>
              <button type="button" aria-pressed={tier === "all"} onClick={() => { setTier("all"); setLimit(PAGE_SIZE); }}>All <small>{base.length}</small></button>
            </div>
          )}
          <button type="button" className="oa-fchip" aria-pressed={openOnly} onClick={() => { setOpenOnly(!openOnly); setLimit(PAGE_SIZE); }}>
            <IconLockOpen size={14} stroke={1.7} aria-hidden="true" />Open weights
          </button>
          {hasSub && (
            <div className="oa-seg" role="group" aria-label="Cost pricing basis">
              <button type="button" aria-pressed={basis === "api"} onClick={() => setBasis("api")}>API cost</button>
              <button type="button" aria-pressed={basis === "sub"} onClick={() => setBasis("sub")}>Subscription</button>
            </div>
          )}
          <span className="oa-muted oa-dir-count">
            {compareIds.length >= 2 ? (
              <button type="button" className="oa-cta sm" onClick={() => router.push(`/compare?c=${compareIds.map(encodeURIComponent).join(",")}`)}>
                Compare {compareIds.length} models
              </button>
            ) : compareIds.length === 1 ? (
              <>Pick 1 more to compare <button type="button" className="oa-link" onClick={() => setCompareIds([])}>Clear</button></>
            ) : (
              `${shown.length} models`
            )}
          </span>
        </div>

        <div className="oa-card oa-mt">
          <div className="oa-scroll">
            <table className="oa-table oa-mtable">
              <thead>
                <tr>
                  <th style={{ width: 32 }} aria-label="Select to compare" />
                  <th style={{ width: 36 }}>#</th>
                  {th("name", "Model")}
                  {th("score", "Open Index", true)}
                  {th("cost", basis === "sub" ? "Sub / task" : "API / task", true)}
                  {th("speed", "Speed", true)}
                  {th("release", "Released", true)}
                  {th("results", "Benchmarks", true)}
                </tr>
              </thead>
              <tbody>
                {shown.slice(0, limit).map((r, i) => {
                  const picked = compareIds.includes(r.id);
                  const rel = age(r.releaseDate, asOf);
                  const cost = costOf(r);
                  return (
                    <tr key={r.id}>
                      <td>
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={picked}
                          aria-label={`Compare ${r.name}`}
                          className="oa-rowcb"
                          data-on={picked || undefined}
                          disabled={!picked && compareIds.length >= 4}
                          onClick={() => toggleCompare(r.id)}
                        >
                          {picked && <IconCheck size={11} stroke={3} />}
                        </button>
                      </td>
                      <td className="oa-muted">{r.score != null ? i + 1 : "–"}</td>
                      <td>
                        <Link href={`/models/${r.id}`} className="oa-mname">
                          <LabLogo lab={r.labId} name={labName.get(r.labId)} size={18} />
                          <span className="oa-mname-t">
                            <b>{r.name}{r.open && <IconLockOpen size={12} stroke={1.8} className="oa-open-i" title="Open weights" />}</b>
                            <small>{labName.get(r.labId) ?? r.labId}{r.paramsB ? ` · ${r.paramsB >= 1000 ? `${+(r.paramsB / 1000).toFixed(1)}T` : `${Math.round(r.paramsB)}B`}` : ""}</small>
                          </span>
                        </Link>
                      </td>
                      <td className="num">
                        {r.score != null ? (
                          <span className="oa-ibar" title={`Measured on ${r.measured} of ${indexSize} index benchmarks`}>
                            <b>{r.score.toFixed(1)}</b>
                            <span className="oa-itrack"><i style={{ width: `${(100 * r.score) / topScore}%`, background: labColor(r.labId) }} /></span>
                          </span>
                        ) : (
                          <span className="oa-muted">{r.best ? `${r.best.name} #${r.best.rank}` : "–"}</span>
                        )}
                      </td>
                      <td className="num">{cost != null ? money(cost) : "–"}</td>
                      <td className="num">{r.speed != null ? `${rate(r.speed)} t/s` : "–"}</td>
                      <td className={`num ${rel.fresh ? "oa-fresh" : "oa-muted"}`} title={date(r.releaseDate)}>{rel.text}</td>
                      <td className="num">{r.results}</td>
                    </tr>
                  );
                })}
                {!shown.length && (
                  <tr>
                    <td colSpan={8} className="oa-muted" style={{ padding: 24, textAlign: "center" }}>
                      No models match. <button type="button" className="oa-link" onClick={() => { setQ(""); setLab("all"); setOpenOnly(false); setTier("all"); }}>Clear filters</button>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {shown.length > limit && (
          <div className="oa-center">
            <button type="button" className="oa-btn" onClick={() => setLimit((l) => l + PAGE_SIZE)}>
              Show more ({limit} of {shown.length})
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
