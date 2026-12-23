"use client";
import { useMemo, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { labColor } from "@/lib/lab-colors";
import { LabLogo } from "./LabLogo";
import { Go } from "./Go";
import { levelName, levelText, setHover, useHover, type Bar, type Sort } from "./chart";
import { useSelection } from "./Selection";

/** Equal shown values share a place, written "=3". */
export function places(values: string[]): string[] {
  const first = new Map<string, number>(), count = new Map<string, number>();
  values.forEach((v, i) => { if (!first.has(v)) first.set(v, i + 1); count.set(v, (count.get(v) ?? 0) + 1); });
  return values.map((v) => `${count.get(v)! > 1 ? "=" : ""}${first.get(v)}`);
}

const COLS = 14;
/**
 * Ranked models as bars, each a link to its model. `cols` stands them upright, or lists them with full names on a phone and past `COLS` bars; `rows` is the small version for cards.
 * It is plain HTML with the bar's length in `--p`, so the server draws it and nothing moves when the page wakes up.
 */
export function RankBars({ bars, format, layout = "cols", max, empty = "No model matches the selection." }: { bars: Bar[]; format: (v: number) => string; layout?: "cols" | "rows"; max?: number; empty?: ReactNode }) {
  const hov = useHover(), [tip, setTip] = useState<{ x: number; b: Bar } | null>(null);
  const place = useMemo(() => places(bars.map((b) => format(b.value))), [bars, format]);
  const top = max ?? Math.max(1e-9, ...bars.map((b) => b.value));
  if (!bars.length) return <p className="oa-none">{empty}</p>;
  const long = layout === "cols" && bars.length > COLS, cols = layout === "cols" && !long;
  const point = (e: PointerEvent<HTMLElement>, b: Bar) => {
    if (e.pointerType !== "mouse") return;
    setHover(b.modelId);
    if (!cols) return;
    const r = e.currentTarget.closest(".oa-rb")!.getBoundingClientRect();
    setTip({ x: Math.min(e.clientX - r.left + 14, r.width - 220), b });
  };
  return (
    <div className="oa-rb" data-layout={long ? "list" : layout} data-hov={(hov && bars.some((b) => b.modelId === hov)) || undefined} onPointerLeave={() => { setHover(null); setTip(null); }}>
      <div className="oa-rb-in">
        {bars.map((b, i) => (
          <Go key={b.key} href={`/models/${b.modelId}`} className="oa-rb-i" data-on={hov === b.modelId || undefined} style={{ "--p": `${Math.max(1.5, Math.min(100, (100 * Math.max(0, b.value)) / top)).toFixed(1)}%`, "--c": labColor(b.labId) } as CSSProperties} onPointerEnter={(e) => point(e, b)} onPointerMove={cols ? (e) => point(e, b) : undefined}>
            <span className="oa-rb-t"><i /><b>{format(b.value)}</b></span>
            <span className="oa-rb-r">{place[i]}</span>
            <LabLogo lab={b.labId} size={layout === "cols" ? 20 : 16} />
            <span className="oa-rb-n">{b.name}{(levelText(b.effort) || b.note) && <small>{[levelText(b.effort), b.note].filter(Boolean).join(" · ")}</small>}</span>
          </Go>
        ))}
      </div>
      {tip && <div className="oa-tip" style={{ left: Math.max(4, tip.x) }}><b>{tip.b.name}</b>{levelText(tip.b.effort) && ` ${levelName(tip.b.effort)}`}<div>{format(tip.b.value)}</div>{tip.b.tip && <div>{tip.b.tip}</div>}</div>}
    </div>
  );
}

const TOP = 12;
/** The bars the selection leaves: best level per model, the top 12 unless all are asked for, in the chosen order. */
export function useBars(all: Bar[], higher: boolean, sort: Sort) {
  const sel = useSelection();
  return useMemo(() => {
    const better = (a: Bar, b: Bar) => (a.pick != null && b.pick != null ? a.pick > b.pick : higher ? a.value > b.value : a.value < b.value);
    const kept = sel.rows(all, better).slice().sort((a, b) => (better(a, b) ? -1 : better(b, a) ? 1 : 0));
    const bars = sel.bars === "all" ? kept : kept.slice(0, TOP), byValue = (a: Bar, b: Bar) => (higher ? b.value - a.value : a.value - b.value);
    bars.sort(sort === "name" ? (a, b) => a.name.localeCompare(b.name) || byValue(a, b) : sort === "date" ? (a, b) => (b.releaseDate ?? "").localeCompare(a.releaseDate ?? "") || byValue(a, b) : byValue);
    return { bars, total: kept.length };
  }, [all, higher, sel, sort]);
}

export function ShowAll({ total }: { total: number }) {
  const sel = useSelection();
  if (total <= TOP) return null;
  return <button type="button" className="oa-more" onClick={() => sel.set({ bars: sel.bars === "all" ? "top" : "all" })}>{sel.bars === "all" ? `Show top ${TOP}` : `Show all ${total}`}</button>;
}
