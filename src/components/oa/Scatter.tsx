"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { labColor } from "@/lib/lab-colors";
import { levelName, levelText, linearTicks, logTicks, setHover, useHover } from "./chart";

export interface Point { key: string; modelId: string; name: string; labId: string; effort: string; x: number; y: number; tone?: number }
interface Box { x: number; y: number; w: number; h: number }
interface Label { x: number; y: number; anchor: "start" | "end" | "middle"; text: string }

/** The points nothing beats: no other is both cheaper (or faster) and better. */
export function frontier(pts: Point[]) {
  const out: Point[] = []; let best = -Infinity;
  for (const p of pts.slice().sort((a, b) => a.x - b.x || b.y - a.y)) if (p.y > best) { out.push(p); best = p.y; }
  return out;
}

const hit = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const PAD = { l: 44, r: 16, t: 14, b: 44 };
/** Two round-ish ends around the data, so a log axis isn't half empty. */
const snap = (v: number, up: boolean) => { const p = 10 ** Math.floor(Math.log10(v)), s = [1, 2, 3, 5, 10].map((k) => k * p); return up ? s.find((t) => t >= v * 0.999)! : s.filter((t) => t <= v * 1.001).pop()!; };

/** Score against cost or time, with the frontier drawn and names placed clear of the dots, the line and each other. `focus` names only those models. */
export function Scatter({ points, xName, yName, formatX, formatY = (v) => v.toFixed(1), axisY = (v) => String(+v.toPrecision(6)), height = 440, svgRef, focus }: {
  points: Point[]; xName: string; yName: string; formatX: (v: number) => string; formatY?: (v: number) => string; axisY?: (v: number) => string; height?: number; svgRef?: React.RefObject<SVGSVGElement | null>; focus?: string[];
}) {
  const router = useRouter(), box = useRef<HTMLDivElement>(null), [measured, setMeasured] = useState(0), hov = useHover(), [tip, setTip] = useState<Point | null>(null);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setMeasured(Math.round(e.contentRect.width)));
    ro.observe(el); return () => ro.disconnect();
  }, []);
  const w = measured || 1180;
  const g = useMemo(() => {
    if (!points.length) return null;
    const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
    const xlo = snap(Math.min(...xs) * 0.92, false), xhi = snap(Math.max(...xs) * 1.08, true);
    const span = Math.max(...ys) - Math.min(...ys) || 1, step = linearTicks(span)[1] || 1;
    const ylo = Math.max(0, Math.floor((Math.min(...ys) - span * 0.04) / step) * step), yhi = Math.ceil((Math.max(...ys) + span * 0.04) / step) * step;
    const X = (v: number) => PAD.l + ((w - PAD.l - PAD.r) * Math.log10(v / xlo)) / (Math.log10(xhi / xlo) || 1);
    const Y = (v: number) => PAD.t + (height - PAD.t - PAD.b) * (1 - (v - ylo) / (yhi - ylo || 1));
    const front = frontier(points), keys = new Set(front.map((p) => p.key));
    // Names go where nothing is: dots and the frontier line first claim their space, then the frontier's names, then the best of the rest.
    const dot = (p: Point): Box => ({ x: X(p.x) - 6, y: Y(p.y) - 6, w: 12, h: 12 });
    const taken = points.map(dot), named = points.filter((p) => focus?.includes(p.modelId)).map(dot);
    for (let i = 1; i < front.length; i++) {
      const [ax, ay, bx, by] = [X(front[i - 1].x), Y(front[i - 1].y), X(front[i].x), Y(front[i].y)], n = Math.ceil(Math.hypot(bx - ax, by - ay) / 5);
      for (let k = 0; k <= n; k++) taken.push({ x: ax + ((bx - ax) * k) / n - 1.5, y: ay + ((by - ay) * k) / n - 1.5, w: 3, h: 3 });
    }
    const labels = new Map<string, Label>();
    for (const p of points.slice().sort((a, b) => Number(focus?.includes(b.modelId) ?? 0) - Number(focus?.includes(a.modelId) ?? 0) || Number(keys.has(b.key)) - Number(keys.has(a.key)) || b.y - a.y)) {
      if (focus && !focus.includes(p.modelId)) continue;
      const text = [p.name, levelText(p.effort)].filter(Boolean).join(" "), tw = text.length * 6.3 + 2, cx = X(p.x), cy = Y(p.y);
      const at = (x: number, y: number, anchor: Label["anchor"]): [Label, Box] => [{ x, y, anchor, text }, { x: anchor === "start" ? x : anchor === "end" ? x - tw : x - tw / 2, y: y - 11, w: tw, h: 14 }];
      const spots = [at(cx - 9, cy - 7, "end"), at(cx - 10, cy + 4, "end"), at(cx, cy - 11, "middle"), at(cx + 10, cy + 4, "start"), at(cx + 8, cy + 15, "start"), at(cx, cy + 20, "middle"), at(cx - 8, cy + 16, "end"), at(cx + 9, cy - 7, "start")]
        .filter(([, b]) => b.x >= PAD.l + 2 && b.x + b.w <= w - 2 && b.y >= 0 && b.y + b.h <= height - PAD.b);
      // A model in focus always gets its name, over the faded dots if it has to.
      const free = spots.find(([, b]) => !taken.some((q) => hit(b, q))) ?? (focus && spots.find(([, b]) => !named.some((q) => hit(b, q))));
      if (free) { taken.push(free[1]); named.push(free[1]); labels.set(p.key, free[0]); }
    }
    return { X, Y, xt: logTicks(xlo, xhi), yt: linearTicks(yhi, ylo).filter((t) => t >= ylo), front, keys, labels };
  }, [points, w, height, focus]);

  if (!g) return <p className="oa-none">No model matches the selection.</p>;
  const { X, Y, xt, yt, front, keys, labels } = g, x1 = w - PAD.r, y1 = height - PAD.b;
  const every = Math.ceil(xt.length / Math.max(3, Math.floor(w / 70)));
  return (
    <div ref={box} className="oa-scatter" style={{ height }} onPointerLeave={() => { setTip(null); setHover(null); }}>
      <svg ref={svgRef} width="100%" height={height} viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" role="img" aria-label={`${yName} against ${xName}`} data-hov={hov && points.some((p) => p.modelId === hov) ? "" : undefined}>
        {yt.map((t) => <g key={t}><line className="g" x1={PAD.l} x2={x1} y1={Y(t)} y2={Y(t)} /><text className="t" x={PAD.l - 8} y={Y(t) + 4} textAnchor="end">{axisY(t)}</text></g>)}
        {xt.map((t, i) => i % every === 0 && <text key={t} className="t" x={X(t)} y={y1 + 18} textAnchor="middle">{formatX(t)}</text>)}
        <text className="a" x={(PAD.l + x1) / 2} y={height - 6} textAnchor="middle">{xName}</text>
        <text className="a" x={12} y={(PAD.t + y1) / 2} textAnchor="middle" transform={`rotate(-90 12 ${(PAD.t + y1) / 2})`}>{yName}</text>
        {front.length > 1 && <polyline className="f" points={front.map((p) => `${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join(" ")} />}
        {points.map((p) => {
          const l = labels.get(p.key), dim = focus && !focus.includes(p.modelId);
          return (
            <g key={p.key} className="p" data-on={hov === p.modelId || undefined} data-dim={dim || undefined} onClick={() => router.push(`/models/${p.modelId}`)} onPointerEnter={() => { setHover(p.modelId); setTip(p); }}>
              <circle cx={X(p.x)} cy={Y(p.y)} r={13} fill="transparent" />
              <circle cx={X(p.x)} cy={Y(p.y)} r={keys.has(p.key) || (focus && !dim) ? 6 : 4.5} style={{ fill: labColor(p.labId, p.tone) }} />
              {l && <text className="n" x={l.x} y={l.y} textAnchor={l.anchor}>{l.text}</text>}
            </g>
          );
        })}
      </svg>
      {tip && (
        <div className="oa-tip" style={{ left: Math.min(X(tip.x) + 14, w - 220), top: Math.max(4, Y(tip.y) - 12) }}>
          <b>{tip.name}</b>{levelText(tip.effort) && ` ${levelName(tip.effort)}`}<div>{yName} {formatY(tip.y)}</div><div>{xName} {formatX(tip.x)}</div>
        </div>
      )}
    </div>
  );
}
