"use client";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { IconArrowRight, IconLock, IconSearch, IconX } from "@tabler/icons-react";
import { CategoryIcon } from "./CategoryIcon";
import { LabLogo } from "./LabLogo";
import { categoryLabel } from "@/lib/categories";
import { loadSearchIndex } from "@/lib/client-data";
import { useLightDismiss } from "@/lib/useLightDismiss";
import type { SearchIndex } from "@/lib/views";
import { SearchBox } from "./SearchBox";

type Item =
  | { kind: "model"; id: string; name: string; labId: string; sub: string }
  | { kind: "bench"; id: string; name: string; sub: string; cat: string; closed?: boolean };

const MAX = 6;

/** Header search over every model and benchmark: a field on a wide screen, a dialog on a phone. The index loads when it is first opened. */
export function GlobalSearch() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const deferredQ = useDeferredValue(q);
  const [open, setOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [at, setAt] = useState(0);
  const [index, setIndex] = useState<SearchIndex | null>(null);
  const root = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null), mobInput = useRef<HTMLInputElement>(null);

  const ensureIndex = useCallback(() => {
    if (!index) loadSearchIndex().then(setIndex).catch(() => {});
  }, [index]);

  useLightDismiss(root, useCallback(() => setOpen(false), []));
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key === "/" && !(t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable))) {
        e.preventDefault();
        ensureIndex();
        if (window.innerWidth <= 640) {
          setMobileOpen(true);
          requestAnimationFrame(() => mobInput.current?.focus());
        } else {
          input.current?.focus();
          setOpen(true);
        }
      } else if (e.key === "Escape" && mobileOpen) {
        setMobileOpen(false);
      }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [ensureIndex, mobileOpen]);

  const { models, benches, nModels, nBenches } = useMemo(() => {
    const s = deferredQ.trim().toLowerCase();
    if (!s || !index) return { models: [] as Item[], benches: [] as Item[], nModels: 0, nBenches: 0 };
    const hit = (...xs: (string | undefined)[]) => xs.some((x) => x?.toLowerCase().includes(s));
    const exactFirst = (name: string, id: string) => {
      const nl = name.toLowerCase();
      if (nl === s || id === s) return 0;
      if (nl.startsWith(s) || id.startsWith(s)) return 1;
      return 2;
    };

    const ms = index.models
      .filter(([id, name, lab]) => hit(name, index.labs[lab], id))
      .sort((a, b) => exactFirst(a[1], a[0]) - exactFirst(b[1], b[0]))
      .map(([id, name, lab, sc]): Item => ({
        kind: "model", id, name, labId: lab,
        sub: `${index.labs[lab] ?? lab}, ${sc >= 0 ? `Open Index ${sc.toFixed(1)}` : `${-sc} benchmarks`}`,
      }));
    const bs = index.benchmarks
      .filter(([id, name, cat, pub]) => hit(name, pub, categoryLabel(cat), id))
      .sort((a, b) => exactFirst(a[1], a[0]) - exactFirst(b[1], b[0]) || (a[5] & 8) - (b[5] & 8) || b[4] - a[4])
      .map(([id, name, cat, pub, cnt, flags]): Item => ({
        kind: "bench", id, name, cat,
        sub: `${pub}, ${cnt} models`,
        closed: Boolean(flags & 2),
      }));
    return { models: ms.slice(0, MAX), benches: bs.slice(0, MAX), nModels: ms.length, nBenches: bs.length };
  }, [deferredQ, index]);

  const items = [...models, ...benches];
  const go = (it: Item) => {
    setOpen(false);
    setMobileOpen(false);
    setQ("");
    router.push(it.kind === "model" ? `/models/${it.id}` : `/benchmarks/${it.id}`);
  };
  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setAt((a) => Math.min(items.length - 1, a + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setAt((a) => Math.max(0, a - 1)); }
    else if (e.key === "Enter" && items[at]) go(items[at]);
    else if (e.key === "Escape") { setOpen(false); setMobileOpen(false); input.current?.blur(); }
  };

  const results = (
    <>
      {items.length ? (
        <>
          {!!models.length && <div className="oa-gsh">Models <small>{nModels}</small></div>}
          {models.map((it, i) => (
            <button key={`m:${it.id}`} type="button" className="oa-gsi" data-on={i === at || undefined} onMouseEnter={() => setAt(i)} onClick={() => go(it)}>
              <LabLogo lab={it.kind === "model" ? it.labId : ""} size={18} />
              <span className="oa-gs-text"><b>{it.name}</b><small>{it.sub}</small></span>
              <IconArrowRight size={13} stroke={1.8} aria-hidden="true" />
            </button>
          ))}
          {!!benches.length && <div className="oa-gsh">Benchmarks <small>{nBenches}</small></div>}
          {benches.map((it, i) => (
            <button key={`b:${it.id}`} type="button" className="oa-gsi" data-on={models.length + i === at || undefined} onMouseEnter={() => setAt(models.length + i)} onClick={() => go(it)}>
              <span className="oa-gicon"><CategoryIcon id={it.kind === "bench" ? it.cat : "other"} size={17} /></span>
              <span className="oa-gs-text">
                <b>
                  {it.name}
                  {it.kind === "bench" && it.closed && <IconLock size={11} stroke={2} className="oa-lock" aria-label="Private test set" />}
                </b>
                <small>{it.sub}</small>
              </span>
              <IconArrowRight size={13} stroke={1.8} aria-hidden="true" />
            </button>
          ))}
        </>
      ) : (
        <p className="oa-gnone">{index ? "Nothing matches." : "Loading…"}</p>
      )}
    </>
  );

  return (
    <>
      <div ref={root} className="oa-gsearch">
        <SearchBox
          ref={input} value={q}
          onChange={(v) => { setQ(v); setAt(0); setOpen(true); ensureIndex(); }}
          onFocus={() => { setOpen(true); ensureIndex(); }}
          onKeyDown={onKey}
          placeholder="Search"
          label="Search models and benchmarks"
          kbd="/"
        />
        {open && q.trim() && (
          <div className="oa-gpop" role="listbox" aria-label="Search results">
            {results}
          </div>
        )}
      </div>

      <button
        type="button"
        className="oa-ibtn oa-mobsearch-btn"
        aria-label="Search models and benchmarks"
        onClick={() => { ensureIndex(); setMobileOpen(true); requestAnimationFrame(() => mobInput.current?.focus()); }}
      >
        <IconSearch size={17} stroke={1.7} />
      </button>

      {mobileOpen && (
        <div className="oa-modal-bg" role="dialog" aria-label="Search models and benchmarks" onClick={(e) => { if (e.target === e.currentTarget) setMobileOpen(false); }}>
          <div className="oa-modal-card">
            <div className="oa-modal-top">
              <SearchBox
                ref={mobInput} value={q}
                onChange={(v) => { setQ(v); setAt(0); ensureIndex(); }}
                onKeyDown={onKey}
                placeholder="Search"
                label="Search models and benchmarks"
                autoFocus
              />
              <button type="button" className="oa-ibtn" aria-label="Close search" onClick={() => setMobileOpen(false)}><IconX size={17} stroke={1.8} /></button>
            </div>
            <div className="oa-modal-body">
              {q.trim() && results}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
