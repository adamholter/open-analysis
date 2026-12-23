"use client";
import Link from "next/link";
import { startTransition, useDeferredValue, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { IconAdjustmentsHorizontal, IconArrowUpRight } from "@tabler/icons-react";
import type { BenchDirItem } from "@/lib/views";
import { CATEGORIES, categoryLabel } from "@/lib/categories";
import { loadDirectory, useData } from "@/lib/client-data";
import { date, unitFormats } from "@/lib/format";
import { labColor } from "@/lib/lab-colors";
import { Info, Pop, Seg } from "./chart";
import { CategoryIcon } from "./CategoryIcon";
import { Go } from "./Go";
import { LabLogo } from "./LabLogo";
import { SearchBox } from "./SearchBox";

type Sort = "quality" | "models" | "updated" | "name";
type Tests = "all" | "public" | "partial" | "closed";
const CHUNK = 60, TEST: Record<string, string> = { closed: "Private test set", partial: "Partly public test set", public: "Public test set" };
const QUALITY = "Priors' score for how well a benchmark tells current models apart: headroom, a private test set, recency, grading, size and coverage.";

/** A list to scan, one line each, and beside it a card about the row last pointed at. The first rows come with the page; the rest load after it. */
export function BenchDirectory({ first, total, older }: { first: BenchDirItem[]; total: number; older: number }) {
  const all = useData(loadDirectory);
  const [q, setQ] = useState(""), dq = useDeferredValue(q), [cat, setCat] = useState("all"), [sort, setSort] = useState<Sort>("quality");
  const [tests, setTests] = useState<Tests>("all"), [cost, setCost] = useState(false), [community, setCommunity] = useState(false), [old, setOld] = useState(false);
  useEffect(() => {
    const c = new URLSearchParams(window.location.search).get("c");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the category in the link is only known in the browser
    if (c && CATEGORIES.some((x) => x.id === c)) setCat(c);
  }, []);
  const pick = (c: string) => { setCat(c); window.history.replaceState(window.history.state, "", c === "all" ? window.location.pathname : `?c=${c}`); };

  const items = all ?? first, s = dq.trim().toLowerCase();
  const base = useMemo(() => items.filter((b) => (old || s || (!b.superseded && !b.variantOf)) && (tests === "all" || b.access === tests) && (!cost || b.cost) && (!community || b.community)), [items, old, s, tests, cost, community]);
  const counts = useMemo(() => { const n = new Map<string, number>(); for (const b of base) for (const c of b.categories) n.set(c, (n.get(c) ?? 0) + 1); return n; }, [base]);
  const found = useMemo(() => {
    const words = s.split(/\s+/).filter(Boolean), text = (b: BenchDirItem) => `${b.name} ${b.publisher} ${b.categories.map(categoryLabel).join(" ")} ${b.description}`.toLowerCase();
    const list = base.filter((b) => (cat === "all" || b.categories.includes(cat)) && (!words.length || words.every((w) => text(b).includes(w))));
    const named = (b: BenchDirItem) => Number(words.length > 0 && b.name.toLowerCase().includes(s));
    return list.sort((a, b) => named(b) - named(a) || (sort === "name" ? a.name.localeCompare(b.name) : sort === "models" ? b.models - a.models : sort === "updated" ? (b.updated ?? "").localeCompare(a.updated ?? "") : 0) || Number(!!a.superseded) - Number(!!b.superseded) || b.quality - a.quality);
  }, [base, cat, s, sort]);

  const list = `${cat}|${s}|${sort}|${tests}|${cost}|${community}|${old}`, [drawn, setDrawn] = useState({ list, n: CHUNK });
  if (drawn.list !== list) setDrawn({ list, n: CHUNK });
  const shown = found.slice(0, drawn.n), more = shown.length < found.length, end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!more || !end.current) return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) startTransition(() => setDrawn((d) => ({ ...d, n: d.n + CHUNK }))); }, { rootMargin: "1200px 0px" });
    io.observe(end.current); return () => io.disconnect();
  }, [more, shown.length]);

  // The card waits for the pointer to rest, so crossing rows on the way to it doesn't change it.
  const [at, setAt] = useState<string | null>(null), rest = useRef(0);
  const point = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType !== "mouse") return;
    const id = (e.target as Element).closest<HTMLElement>("[data-id]")?.dataset.id; window.clearTimeout(rest.current);
    if (id) rest.current = window.setTimeout(() => setAt(id), 90);
  };
  const card = found.find((b) => b.id === at) ?? found[0], filters = Number(tests !== "all") + Number(cost) + Number(community) + Number(old);

  return (
    <div className="oa-bdir">
      <div>
        <div className="oa-tools">
          <SearchBox value={q} onChange={setQ} placeholder={`Search ${total} benchmarks`} label="Search benchmarks" />
          <select className="oa-select" aria-label="Category" value={cat} onChange={(e) => pick(e.target.value)}>
            <option value="all">All categories</option>
            {CATEGORIES.filter((c) => counts.has(c.id) || c.id === cat).map((c) => <option key={c.id} value={c.id}>{c.name}{all ? ` (${counts.get(c.id) ?? 0})` : ""}</option>)}
          </select>
          <select className="oa-select" aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            <option value="quality">Best quality</option><option value="models">Most models</option><option value="updated">Recently updated</option><option value="name">A-Z</option>
          </select>
          <Pop label="Filters" className="oa-btn" face={<><IconAdjustmentsHorizontal size={17} stroke={1.6} aria-hidden="true" />{filters || ""}</>}>{() => <>
            <div className="oa-mrow"><span>Test set</span><Seg label="Test set" value={tests} options={[["all", "Any"], ["closed", "Private"], ["partial", "Partial"], ["public", "Public"]]} onChange={setTests} /></div>
            <label className="oa-mitem"><input type="checkbox" checked={cost} onChange={(e) => setCost(e.target.checked)} />Reports cost</label>
            <label className="oa-mitem"><input type="checkbox" checked={community} onChange={(e) => setCommunity(e.target.checked)} />Community</label>
            <label className="oa-mitem"><input type="checkbox" checked={old} onChange={(e) => setOld(e.target.checked)} />Older versions and sub-boards ({older})</label>
          </>}</Pop>
        </div>
        {shown.length ? <>
          <div className="oa-brow oa-bhd" aria-hidden="true"><span /><span>Name</span><span>Top model</span><span>Models</span><span>Quality<Info text={QUALITY} /></span></div>
          <div className="oa-blist" onPointerOver={point} onPointerLeave={() => window.clearTimeout(rest.current)}>
            {shown.map((b) => (
              <Go key={b.id} href={`/benchmarks/${b.id}`} className="oa-brow" data-id={b.id} data-on={b.id === card?.id || undefined}>
                <CategoryIcon id={b.categories[0]} />
                <b>{b.name}{b.superseded && <small>older version</small>}</b>
                <span className="oa-brow-m">{b.top[0] && <><LabLogo lab={b.top[0][2]} size={16} /><span>{b.top[0][1]}</span></>}</span>
                <span>{b.models}</span>
                <span className="oa-q" style={{ "--p": `${b.quality}%` } as CSSProperties}><i /><b>{b.quality}</b></span>
              </Go>
            ))}
          </div>
          {more && <div ref={end} style={{ height: 1 }} />}
        </> : <p className="oa-none tall">{all ? "No benchmark matches." : ""}</p>}
      </div>
      {card && <Card key={card.id} b={card} />}
    </div>
  );
}

function Card({ b }: { b: BenchDirItem }) {
  const f = unitFormats(b.unit), max = f.max ?? Math.max(1e-9, ...b.top.map((t) => t[3]));
  return (
    <aside className="oa-bside" aria-label={b.name}>
      <h2>{b.name}</h2>
      <p><a href={b.url} rel="noreferrer">{b.publisher}<IconArrowUpRight size={14} stroke={1.6} aria-hidden="true" /></a></p>
      <p className="d">{b.description}</p>
      <div className="oa-rb" data-layout="rows"><div className="oa-rb-in">
        {b.top.map(([id, name, lab, v]) => <Go key={id} href={`/models/${id}`} className="oa-rb-i" style={{ "--p": `${Math.max(1.5, Math.min(100, (100 * Math.max(0, v)) / max))}%`, "--c": labColor(lab) } as CSSProperties}><span className="oa-rb-t"><i /><b>{f.value(v)}</b></span><LabLogo lab={lab} size={16} /><span className="oa-rb-n">{name}</span></Go>)}
      </div></div>
      <dl>
        <div><dt>Quality</dt><dd>{b.quality}</dd></div><div><dt>Models</dt><dd>{b.models}</dd></div>
        {b.access && <div><dt>Test set</dt><dd>{TEST[b.access].split(" ").slice(0, -2).join(" ")}</dd></div>}{b.updated && <div><dt>Updated</dt><dd>{date(b.updated).replace(/, \d+$/, "")}</dd></div>}
      </dl>
      <Link href={`/benchmarks/${b.id}`} className="oa-cta">Full leaderboard</Link>
    </aside>
  );
}
