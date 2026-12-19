"use client";
import Link from "next/link";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { IconLock, IconLockOpen } from "@tabler/icons-react";
import { LabLogo } from "./LabLogo";
import { warmLabLogos } from "./warm-logos";
import type { BenchDirItem } from "@/lib/views";
import { CATEGORIES, categoryDescription, categoryLabel } from "@/lib/categories";
import { date } from "@/lib/format";
import { SearchBox } from "./SearchBox";

type Origin = "all" | "publishers" | "community";
type Tasks = "all" | "public" | "partial" | "closed";
type SortBy = "models" | "name" | "updated";
const PAGE_SIZE = 60;

/**
 * Priors-inspired Benchmarks directory: category sidebar rail with real multi-category counts,
 * verified test-set badges, top model with LabLogo, older/sub-board toggle, and incremental rendering.
 */
export function BenchDirectory({ items }: { items: BenchDirItem[] }) {
  const [q, setQ] = useState("");
  const deferredQ = useDeferredValue(q);
  const [cat, setCat] = useState("all");
  const [origin, setOrigin] = useState<Origin>("all");
  const [tasks, setTasks] = useState<Tasks>("all");
  const [hasCost, setHasCost] = useState(false);
  const [showOlder, setShowOlder] = useState(false);
  const [sort, setSort] = useState<SortBy>("models");
  const [limit, setLimit] = useState(PAGE_SIZE);

  const s = deferredQ.trim().toLowerCase();

  // Items matching non-category filters (drives category rail counts).
  const base = useMemo(() => items.filter((b) => {
    if (!showOlder && !s && (b.superseded || b.variantOf)) return false;
    if (origin === "publishers" && b.community) return false;
    if (origin === "community" && !b.community) return false;
    if (tasks !== "all" && b.access !== tasks) return false;
    if (hasCost && !b.cost) return false;
    if (s && !`${b.name} ${b.description} ${b.publisher} ${b.host} ${b.categories.map(categoryLabel).join(" ")}`.toLowerCase().includes(s)) return false;
    return true;
  }), [items, showOlder, origin, tasks, hasCost, s]);

  const catCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const b of base) for (const c of b.categories) counts.set(c, (counts.get(c) ?? 0) + 1);
    return CATEGORIES.filter((c) => counts.has(c.id)).map((c) => ({ ...c, count: counts.get(c.id)! }));
  }, [base]);

  const shown = useMemo(() => {
    const list = base.filter((b) => cat === "all" || b.categories.includes(cat));
    if (sort === "name") return list.slice().sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "updated") return list.slice().sort((a, b) => (b.updated ?? "").localeCompare(a.updated ?? "") || b.models - a.models);
    return list;
  }, [base, cat, sort]);

  useEffect(() => {
    warmLabLogos(shown.slice(0, 24).map((b) => b.leader?.labId ?? "").filter(Boolean));
  }, [shown]);

  const hiddenExtras = useMemo(() => items.filter((b) => b.superseded || b.variantOf).length, [items]);
  const activeFilters = origin !== "all" || tasks !== "all" || hasCost || cat !== "all" || q.trim() !== "";

  return (
    <div className="oa-dir">
      <aside className="oa-dir-rail" aria-label="Filter by category">
        <button type="button" className="oa-rail-item" aria-current={cat === "all" || undefined} onClick={() => { setCat("all"); setLimit(PAGE_SIZE); }}>
          <span>All benchmarks</span>
          <small>{base.length}</small>
        </button>
        {catCounts.map((c) => (
          <button key={c.id} type="button" className="oa-rail-item" aria-current={cat === c.id || undefined} title={c.blurb} onClick={() => { setCat(c.id); setLimit(PAGE_SIZE); }}>
            <span className="oa-trunc">{c.name}</span>
            <small>{c.count}</small>
          </button>
        ))}
      </aside>

      <div className="oa-dir-main">
        <div className="oa-dir-search">
          <SearchBox value={q} onChange={(v) => { setQ(v); setLimit(PAGE_SIZE); }} placeholder="Search benchmarks, publishers, or what they measure" label="Search benchmarks" />
          <select aria-label="Category" className="oa-select oa-mob-lab" value={cat} onChange={(e) => { setCat(e.target.value); setLimit(PAGE_SIZE); }}>
            <option value="all">All categories ({base.length})</option>
            {catCounts.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.count})</option>)}
          </select>
        </div>

        <div className="oa-dir-tools">
          <div className="oa-seg" role="group" aria-label="Source">
            <button type="button" aria-pressed={origin === "all"} onClick={() => { setOrigin("all"); setLimit(PAGE_SIZE); }}>All</button>
            <button type="button" aria-pressed={origin === "publishers"} onClick={() => { setOrigin("publishers"); setLimit(PAGE_SIZE); }}>Publishers</button>
            <button type="button" aria-pressed={origin === "community"} onClick={() => { setOrigin("community"); setLimit(PAGE_SIZE); }}>Community</button>
          </div>
          <select className="oa-select sm" aria-label="Test set visibility" value={tasks} onChange={(e) => { setTasks(e.target.value as Tasks); setLimit(PAGE_SIZE); }}>
            <option value="all">All test sets</option>
            <option value="closed">Private test set</option>
            <option value="partial">Partial test set</option>
            <option value="public">Public test set</option>
          </select>
          <select className="oa-select sm" aria-label="Sort benchmarks" value={sort} onChange={(e) => setSort(e.target.value as SortBy)}>
            <option value="models">Most models</option>
            <option value="updated">Recently updated</option>
            <option value="name">A-Z</option>
          </select>
          <label className="oa-check"><input type="checkbox" checked={hasCost} onChange={(e) => { setHasCost(e.target.checked); setLimit(PAGE_SIZE); }} />Has cost</label>
          <label className="oa-check"><input type="checkbox" checked={showOlder} onChange={(e) => { setShowOlder(e.target.checked); setLimit(PAGE_SIZE); }} />Older &amp; sub-boards ({hiddenExtras})</label>
          <span className="oa-muted oa-dir-count">
            {shown.length} benchmarks
            {activeFilters && <> · <button type="button" className="oa-link" onClick={() => { setQ(""); setCat("all"); setOrigin("all"); setTasks("all"); setHasCost(false); }}>Clear</button></>}
          </span>
        </div>

        {cat !== "all" && <p className="oa-muted" style={{ fontSize: 13 }}>{categoryDescription(cat)}</p>}

        <div className="oa-card oa-mt">
          <div className="oa-bdir-list">
            {shown.slice(0, limit).map((b) => (
              <Link key={b.id} href={`/benchmarks/${b.id}`} className="oa-bdir-row">
                <div className="oa-bdir-info">
                  <div className="oa-bdir-title">
                    <b>{b.name}</b>
                    {b.inIndex && <span className="oa-badge oa-badge-inv">Open Index</span>}
                    {b.community && <span className="oa-badge">Community</span>}
                    {b.superseded && <span className="oa-badge">Older</span>}
                    {b.splits ? <span className="oa-badge">{b.splits} splits</span> : null}
                  </div>
                  <p className="oa-bdir-desc">{b.description}</p>
                  <div className="oa-bdir-meta">
                    <span>{b.publisher}</span>
                    <span>{b.categories.map(categoryLabel).join(" · ")}</span>
                    {b.access === "closed" && <span className="oa-bdir-tag"><IconLock size={11} stroke={2} aria-hidden="true" />Private</span>}
                    {b.access === "partial" && <span className="oa-bdir-tag"><IconLock size={11} stroke={2} aria-hidden="true" />Partial</span>}
                    {b.access === "public" && <span className="oa-bdir-tag"><IconLockOpen size={11} stroke={2} aria-hidden="true" />Public</span>}
                    {b.updated && <span>Updated {date(b.updated)}</span>}
                  </div>
                </div>
                <div className="oa-bdir-stats">
                  {b.leader && (
                    <span className="oa-bdir-leader" title={`Top model: ${b.leader.name}`}>
                      <LabLogo lab={b.leader.labId} size={16} />
                      <span className="oa-trunc">{b.leader.name}</span>
                    </span>
                  )}
                  <span className="oa-bdir-models">{b.models} <small>models</small></span>
                </div>
              </Link>
            ))}
            {!shown.length && <p className="oa-muted" style={{ padding: 24, textAlign: "center" }}>No benchmarks match.</p>}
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
