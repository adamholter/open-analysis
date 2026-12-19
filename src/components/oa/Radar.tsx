"use client";
import { useState } from "react";
import { useLabColor } from "./palette";

export interface RadarSeries {
  key: string;
  name: string;
  labId: string;
  values: Record<string, number | undefined>;
  dashed?: boolean;
  neutral?: boolean;
}

/** Wrap a category name into at most two clean lines so axis labels never clip or collide. */
function wrapLabel(name: string, maxChars = 13): string[] {
  if (name.length <= maxChars) return [name];
  const words = name.split(/\s+/);
  if (words.length === 1) return [name];
  let best = 1, bestDiff = Infinity;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(" "), b = words.slice(i).join(" ");
    const diff = Math.abs(a.length - b.length) + Math.max(0, Math.max(a.length, b.length) - maxChars) * 2;
    if (diff < bestDiff) { bestDiff = diff; best = i; }
  }
  return [words.slice(0, best).join(" "), words.slice(best).join(" ")];
}

/**
 * Capability radar: wrapped axis labels that never clip, missing axes skipped cleanly (never drawn as zero),
 * optional field median reference ring, and hover readout per axis.
 */
export function Radar({ axes, series, size = 340, labels = true }: {
  axes: { id: string; name: string }[];
  series: RadarSeries[];
  size?: number;
  labels?: boolean;
}) {
  const labColor = useLabColor();
  const [hovAxis, setHovAxis] = useState<string | null>(null);
  // Keep only axes where at least one non-neutral series has a real value (avoids empty dead spokes).
  const active = axes.filter((ax) => series.some((s) => !s.neutral && s.values[ax.id] != null));
  const usedAxes = active.length >= 3 ? active : axes;
  const n = usedAxes.length;
  if (n < 3) return null;

  const wrapped = usedAxes.map((ax) => wrapLabel(ax.name));
  const longest = Math.max(...wrapped.flat().map((l) => l.length));
  const padX = labels ? Math.max(76, Math.min(118, longest * 6.4 + 14)) : 12;
  const padY = labels ? 36 : 12;
  const r = Math.max(64, Math.round(size / 2 - padY));
  const width = Math.round(r * 2 + padX * 2);
  const height = Math.round(r * 2 + padY * 2);
  const cx = width / 2, cy = height / 2;

  const at = (i: number, v: number): [number, number] => {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
    const d = (r * Math.max(0, Math.min(100, v))) / 100;
    return [cx + d * Math.cos(a), cy + d * Math.sin(a)];
  };

  /** Build closed path across ONLY the measured axes (skipping undefined axes cleanly instead of dipping to 0). */
  const polyPoints = (s: RadarSeries) => {
    const pts: { x: number; y: number; i: number; v: number }[] = [];
    usedAxes.forEach((ax, i) => {
      const v = s.values[ax.id];
      if (v != null && Number.isFinite(v)) {
        const [x, y] = at(i, v);
        pts.push({ x, y, i, v });
      }
    });
    return pts;
  };

  const hov = hovAxis ? usedAxes.find((a) => a.id === hovAxis) : null;

  return (
    <div className="oa-radar-wrap" onMouseLeave={() => setHovAxis(null)}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="oa-svg oa-radar" role="img" aria-label={`Capability radar: ${series.filter((s) => !s.neutral).map((s) => s.name).join(", ")}`}>
        {[25, 50, 75, 100].map((t) => (
          <g key={t}>
            <polygon className="oa-grid" fill="none" points={usedAxes.map((_, i) => at(i, t).join(",")).join(" ")} />
            {labels && t < 100 && <text className="oa-note" x={cx + 4} y={cy - (r * t) / 100 + 3} textAnchor="start">{t}</text>}
          </g>
        ))}
        {usedAxes.map((ax, i) => {
          const [x, y] = at(i, 100);
          const [lx, ly] = at(i, 114);
          const anchor = Math.abs(lx - cx) < 10 ? "middle" : lx > cx ? "start" : "end";
          const lines = wrapped[i];
          const topY = ly - ((lines.length - 1) * 12) / 2 + 4;
          const isHov = hovAxis === ax.id;
          return (
            <g key={ax.id} className="oa-rspoke" data-on={isHov || undefined} onMouseEnter={() => setHovAxis(ax.id)}>
              <line className="oa-grid" x1={cx} y1={cy} x2={x} y2={y} strokeOpacity={isHov ? 1 : 0.7} />
              {labels && (
                <text className={isHov ? "oa-rlabel on" : "oa-rlabel"} x={lx} y={topY} textAnchor={anchor}>
                  {lines.map((ln, k) => <tspan key={k} x={lx} dy={k === 0 ? 0 : 12.5}>{ln}</tspan>)}
                </text>
              )}
            </g>
          );
        })}
        {series.map((s) => {
          const pts = polyPoints(s);
          if (pts.length < 3) return null;
          const c = s.neutral ? "var(--grey)" : labColor(s.labId);
          return (
            <g key={s.key}>
              <polygon
                points={pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ")}
                fill={s.neutral ? "none" : c}
                fillOpacity={s.neutral ? 0 : 0.14}
                stroke={c}
                strokeWidth={s.neutral ? 1.3 : 2}
                strokeDasharray={s.dashed || s.neutral ? "4 3" : undefined}
                strokeOpacity={s.neutral ? 0.65 : 1}
              />
              {!s.neutral && pts.map((p) => (
                <circle key={p.i} cx={p.x} cy={p.y} r={hovAxis === usedAxes[p.i].id ? 4.5 : 3} fill={c} onMouseEnter={() => setHovAxis(usedAxes[p.i].id)} />
              ))}
            </g>
          );
        })}
      </svg>
      {hov && (
        <div className="oa-rtip">
          <b>{hov.name}</b>
          {series.map((s) => {
            const v = s.values[hov.id];
            return (
              <span key={s.key} className="oa-rtip-row">
                <i style={{ background: s.neutral ? "var(--grey)" : labColor(s.labId) }} />
                <span>{s.name}</span>
                <b>{v != null ? v.toFixed(1) : "–"}</b>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
