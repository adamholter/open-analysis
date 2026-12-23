"use client";
import { useState } from "react";
import { labColor } from "@/lib/lab-colors";

export interface RadarSeries { key: string; name: string; labId?: string; tone?: number; values: Record<string, number | undefined> }

/** A name on at most two lines of similar length. */
function twoLines(name: string): string[] {
  const words = name.split(" ");
  if (name.length <= 12 || words.length === 1) return [name];
  let best = [name], width = Infinity;
  for (let i = 1; i < words.length; i++) { const l = [words.slice(0, i).join(" "), words.slice(i).join(" ")], w = Math.max(l[0].length, l[1].length); if (w < width) { width = w; best = l; } }
  return best;
}

/**
 * Capability scores from the center out. A series with no lab is the field median, drawn as a grey area. An axis a model has no score on is
 * skipped, never drawn as zero. With `notes`, each name carries its own line of text; with `onPick`, the names are buttons.
 */
export function Radar({ axes, series, notes, onPick }: { axes: { id: string; name: string }[]; series: RadarSeries[]; notes?: Record<string, string>; onPick?: (id: string) => void }) {
  const [on, setOn] = useState<string | null>(null);
  const used = axes.filter((a) => series.some((s) => s.labId && s.values[a.id] != null)), n = used.length;
  if (n < 3) return null;
  const R = 150, W = 560, H = 400, cx = W / 2, cy = H / 2;
  const top = Math.min(100, Math.ceil(Math.max(...series.flatMap((s) => used.map((a) => s.values[a.id] ?? 0))) / 20) * 20);
  const at = (i: number, v: number) => { const a = -Math.PI / 2 + (2 * Math.PI * i) / n, d = (R * Math.min(top, Math.max(0, v))) / top; return [cx + d * Math.cos(a), cy + d * Math.sin(a)] as const; };
  const line = (s: RadarSeries) => used.flatMap((a, i) => { const v = s.values[a.id]; return v == null ? [] : [at(i, v).map((x) => x.toFixed(1)).join(",")]; }).join(" ");
  const axis = used.find((a) => a.id === on);
  return (
    <div className="oa-radar" onPointerLeave={() => setOn(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Capabilities of ${series.filter((s) => s.labId).map((s) => s.name).join(", ")}`}>
        {[0.25, 0.5, 0.75, 1].map((t) => <circle key={t} className="g" cx={cx} cy={cy} r={R * t} />)}
        {used.map((a, i) => { const [x, y] = at(i, top); return <line key={a.id} className="g" x1={cx} y1={cy} x2={x} y2={y} />; })}
        {series.map((s) => (s.labId
          ? <g key={s.key} style={{ color: labColor(s.labId, s.tone) }}><polygon points={line(s)} fill="currentColor" fillOpacity={series.length > 3 ? 0.04 : 0.09} stroke="currentColor" strokeWidth={2} strokeLinejoin="round" />{used.map((a, i) => { const v = s.values[a.id]; if (v == null) return null; const [x, y] = at(i, v); return <circle key={a.id} cx={x} cy={y} r={on === a.id ? 5 : 3.2} fill="currentColor" />; })}</g>
          : <polygon key={s.key} className="m" points={line(s)} />))}
        {used.map((a, i) => {
          const [dx, dy] = at(i, top), ux = (dx - cx) / R, uy = (dy - cy) / R, lines = twoLines(a.name), note = notes?.[a.id], rows = lines.length + (note ? 1 : 0);
          const x = cx + ux * (R + 16), y = cy + uy * (R + 20) + 4 - ((rows - 1) * 14 * (1 - uy)) / 2, anchor = Math.abs(ux) < 0.15 ? "middle" : ux > 0 ? "start" : "end";
          return (
            <text key={a.id} x={x} y={y} textAnchor={anchor} data-on={on === a.id || undefined} role={onPick && "button"} tabIndex={onPick && 0} onPointerEnter={() => setOn(a.id)} onClick={() => onPick?.(a.id)} onKeyDown={(e) => { if (e.key === "Enter") onPick?.(a.id); }}>
              {lines.map((l, k) => <tspan key={k} x={x} dy={k ? 14 : 0}>{l}</tspan>)}{note && <tspan className="v" x={x} dy={15}>{note}</tspan>}
            </text>
          );
        })}
      </svg>
      {axis && <div className="oa-tip"><b>{axis.name}</b>{series.map((s) => <div key={s.key} className="k"><i style={{ background: s.labId ? labColor(s.labId, s.tone) : "var(--hair-3)" }} />{s.name}<b>{s.values[axis.id]?.toFixed(1) ?? "–"}</b></div>)}</div>}
      <div className="oa-legend">{series.map((s) => <span key={s.key}><i style={{ background: s.labId ? labColor(s.labId, s.tone) : "var(--hair-3)" }} />{s.name}</span>)}</div>
    </div>
  );
}
