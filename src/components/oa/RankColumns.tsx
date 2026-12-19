"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { LabLogo } from "./LabLogo";
import { warmLabLogos } from "./warm-logos";
import { effortName } from "./ModelPicker";
import { useLabColor } from "./palette";
import { ChartCard, levelText, saveCsv, Settings, useBars, useHover, setHover, type Bar, type BarSettings } from "./Bars";
import { useSelection } from "./Selection";

/** Tie labels matching Priors: identical displayed scores share `=rank`. */
function tieLabels(bars: Bar[], format: (v: number) => string): string[] {
  const texts = bars.map((b) => format(b.value));
  const counts = new Map<string, number>();
  for (const t of texts) counts.set(t, (counts.get(t) ?? 0) + 1);
  const firstAt = new Map<string, number>();
  return texts.map((t, i) => {
    if (!firstAt.has(t)) firstAt.set(t, i + 1);
    const rk = firstAt.get(t)!;
    return (counts.get(t) ?? 0) > 1 ? `=${rk}` : `${rk}`;
  });
}

/** High-DPI PNG poster export for upright ranking columns. */
function exportColumnsPng(bars: Bar[], title: string, format: (v: number) => string, labColor: (id: string) => string, maxVal: number) {
  if (!bars.length) return;
  const dark = document.documentElement.dataset.theme === "dark";
  const bg = dark ? "#09090B" : "#FFFFFF";
  const ink = dark ? "#FAFAFA" : "#09090B";
  const grey = dark ? "#A1A1AA" : "#71717A";
  const hair = dark ? "#27272A" : "#E4E4E7";
  const colW = Math.max(76, Math.min(104, Math.floor(960 / bars.length)));
  const padX = 28, topY = 64, plotH = 220, footH = 82;
  const w = Math.max(520, padX * 2 + bars.length * colW);
  const h = topY + plotH + footH;
  const c = document.createElement("canvas");
  c.width = w * 2; c.height = h * 2;
  const g = c.getContext("2d")!;
  g.scale(2, 2);
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = ink; g.font = "600 17px Geist, Inter, system-ui, sans-serif"; g.fillText(title, padX, 32);
  g.strokeStyle = hair; g.lineWidth = 1; g.beginPath(); g.moveTo(padX, topY + plotH); g.lineTo(w - padX, topY + plotH); g.stroke();
  const ranks = tieLabels(bars, format);
  bars.forEach((b, i) => {
    const cx = padX + colW * (i + 0.5);
    const bw = Math.min(54, colW * 0.62);
    const bh = Math.max(4, (Math.max(0, b.value) / (maxVal || 1)) * (plotH - 28));
    const by = topY + plotH - bh;
    g.fillStyle = labColor(b.labId);
    g.beginPath();
    g.roundRect(cx - bw / 2, by, bw, bh, [3, 3, 0, 0]);
    g.fill();
    g.fillStyle = ink; g.font = "600 12px Geist, Inter, system-ui, sans-serif"; g.textAlign = "center";
    g.fillText(format(b.value), cx, by - 7);
    g.fillStyle = grey; g.font = "500 10.5px Geist, Inter, system-ui, sans-serif";
    g.fillText(ranks[i], cx, topY + plotH + 16);
    g.fillStyle = ink; g.font = "500 11px Geist, Inter, system-ui, sans-serif";
    const words = b.name.split(" "), mid = Math.ceil(words.length / 2);
    const l1 = words.length > 2 ? words.slice(0, mid).join(" ") : b.name;
    const l2 = words.length > 2 ? words.slice(mid).join(" ") : "";
    g.fillText(l1.slice(0, 14), cx, topY + plotH + 34);
    if (l2) g.fillText(l2.slice(0, 14), cx, topY + plotH + 48);
    const lvl = levelText(b.effort);
    if (lvl) { g.fillStyle = grey; g.font = "400 10px Geist, Inter, system-ui, sans-serif"; g.fillText(lvl, cx, topY + plotH + (l2 ? 62 : 48)); }
  });
  c.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
}

/**
 * Priors-inspired upright clickable ranking columns: paints immediately in SSR HTML (zero blank-box flash!),
 * real lab logos, tie ranks, balanced full names (never truncated with "..."), and cross-chart hover spotlight.
 */
export function RankColumns({ bars, format, vals = true, empty, max: cap }: {
  bars: Bar[];
  format: (v: number) => string;
  vals?: boolean;
  empty?: ReactNode;
  max?: number;
}) {
  const labColor = useLabColor();
  const hov = useHover();
  const [tip, setTip] = useState<{ left: number; b: Bar } | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => { warmLabLogos(bars.slice(0, 16).map((b) => b.labId)); }, [bars]);

  const ranks = useMemo(() => tieLabels(bars, format), [bars, format]);
  const topVal = Math.max(1, ...bars.map((b) => b.value));
  // Scale columns cleanly to fill the plot height (relative to leader, matching Priors' RankColumns).
  const scaleMax = cap ? Math.min(cap, topVal * 1.04) : topVal * 1.04;
  const anyHov = !!(hov && bars.some((b) => b.modelId === hov));

  if (!bars.length) {
    return <div className="oa-chempty" style={{ height: 300 }}>{empty ?? "No model matches the selection."}</div>;
  }

  return (
    <div ref={box} className="oa-rc-wrap" onMouseLeave={() => { setHover(null); setTip(null); }}>
      <div className="oa-rc-scroll">
        <div className="oa-rc-track" data-hov={anyHov || undefined} style={{ "--cols": bars.length } as React.CSSProperties}>
          {bars.map((b, i) => {
            const pct = Math.max(4, Math.min(100, (Math.max(0, b.value) / scaleMax) * 100));
            const lvl = levelText(b.effort);
            const on = hov === b.modelId;
            return (
              <Link
                key={b.key}
                href={`/models/${b.modelId}`}
                className="oa-rc-col"
                data-on={on || undefined}
                data-fade={b.fade || undefined}
                onMouseEnter={(e) => {
                  setHover(b.modelId);
                  const r = box.current?.getBoundingClientRect();
                  if (r) setTip({ left: Math.min(Math.max(8, e.clientX - r.left + 14), Math.max(8, r.width - 230)), b });
                }}
                onMouseMove={(e) => {
                  const r = box.current?.getBoundingClientRect();
                  if (r) setTip({ left: Math.min(Math.max(8, e.clientX - r.left + 14), Math.max(8, r.width - 230)), b });
                }}
              >
                <span className="oa-rc-plot">
                  <span className="oa-rc-barwrap" style={{ height: `${pct}%` }}>
                    {vals && <span className="oa-rc-val">{format(b.value)}</span>}
                    {b.note && <span className="oa-rc-cov">{b.note}</span>}
                    <i className="oa-rc-bar" style={{ background: labColor(b.labId) }} />
                  </span>
                </span>
                <span className="oa-rc-foot">
                  <span className="oa-rc-rk">{ranks[i]}</span>
                  <LabLogo lab={b.labId} size={20} />
                  <span className="oa-rc-name">{b.name}</span>
                  {lvl && <span className="oa-rc-lvl">{lvl}</span>}
                </span>
              </Link>
            );
          })}
        </div>
      </div>
      {tip && (
        <div className="oa-tip" style={{ left: tip.left, top: 12 }}>
          <b>{tip.b.name}</b>{levelText(tip.b.effort) && <span> · {effortName(tip.b.effort)}</span>}
          <div>{format(tip.b.value)}</div>
          {tip.b.tip?.map((t) => <div key={t} className="oa-tipsub">{t}</div>)}
        </div>
      )}
    </div>
  );
}

/** Complete ranking columns card (Open Index & Capability indexes) with shared model picker, PNG/CSV export, and settings. */
export function RankCard({ id, title, desc, info, rows, format, max, valueName = "Score", extra, empty, models = true }: {
  id?: string;
  title: string;
  desc?: ReactNode;
  info?: string;
  rows: Bar[];
  format: (v: number) => string;
  max?: number;
  valueName?: string;
  extra?: ReactNode;
  empty?: ReactNode;
  models?: boolean;
}) {
  const labColor = useLabColor();
  const sel = useSelection();
  const defaults: BarSettings = { vals: true, sort: "value", log: false };
  const [settings, setSettings] = useState<BarSettings>(defaults);
  const { bars, total } = useBars(rows, "higher", { settings });
  const topVal = Math.max(1, ...bars.map((b) => b.value));
  const scaleMax = max ? Math.min(max, topVal * 1.04) : topVal * 1.04;

  return (
    <ChartCard
      id={id} title={title} desc={desc} info={info} extra={extra} models={models}
      onPng={() => exportColumnsPng(bars, title, format, labColor, scaleMax)}
      onCsv={() => saveCsv(title, ["rank", "model", "reasoning level", valueName], bars.map((b, i) => [i + 1, b.name, b.effort, b.value]))}
      settings={<Settings title={title} settings={settings} onChange={setSettings} canLog={false} defaults={defaults} sortBest="Best first" />}
    >
      <RankColumns bars={bars} format={format} vals={settings.vals} max={max} empty={empty} />
      {total > bars.length && sel.bars !== "all" && (
        <div className="oa-rc-more">
          <span>Showing top {bars.length} of {total} selected models.</span>
          <button type="button" className="oa-link" onClick={() => sel.set({ bars: "all" })}>Show all {total}</button>
        </div>
      )}
      {sel.bars === "all" && total > 12 && (
        <div className="oa-rc-more">
          <span>Showing all {bars.length} models.</span>
          <button type="button" className="oa-link" onClick={() => sel.set({ bars: "top" })}>Show top 12</button>
        </div>
      )}
    </ChartCard>
  );
}
