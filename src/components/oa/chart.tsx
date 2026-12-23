"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { IconDots, IconInfoCircle, IconLink, IconPhoto, IconTable } from "@tabler/icons-react";
import { useLightDismiss } from "@/lib/useLightDismiss";

/** One bar: a model at one level. `pick` decides which level stands for the model when it isn't the value itself. */
export interface Bar {
  key: string; modelId: string; name: string; labId: string; effort: string; value: number; releaseDate?: string;
  tip?: string; note?: string; pick?: number;
}

/* ---------- hover: one model lights up in every chart ---------- */
let hovered: string | null = null;
const listeners = new Set<() => void>();
export function setHover(id: string | null) { if (hovered !== id) { hovered = id; listeners.forEach((l) => l()); } }
export const useHover = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => hovered, () => null);

/* ---------- scales ---------- */
const STEPS = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10], TICK_STEPS = [1, 2, 2.5, 5, 10];
export function niceMax(v: number) {
  if (!(v > 0)) return 1;
  const p = 10 ** Math.floor(Math.log10(v)), n = v / p;
  return (STEPS.find((s) => s >= n - 1e-9) ?? 10) * p;
}
export function linearTicks(max: number, min = 0) {
  const raw = (max - min) / 4, p = 10 ** Math.floor(Math.log10(raw)), step = (TICK_STEPS.find((s) => s * p >= raw - 1e-9) ?? 10) * p;
  const out: number[] = [];
  for (let t = Math.ceil(min / step) * step; t <= max + step * 1e-6; t += step) out.push(+t.toPrecision(10));
  return out;
}
export function logTicks(lo: number, hi: number) {
  const out: number[] = [], ks = hi / lo > 1000 ? [1] : [1, 2, 5];
  for (let p = 10 ** Math.floor(Math.log10(lo)); p <= hi; p *= 10) for (const k of ks) { const t = +(p * k).toPrecision(3); if (t >= lo * 0.999 && t <= hi * 1.001) out.push(t); }
  return out;
}

/* ---------- text ---------- */
const LEVEL: Record<string, string> = { none: "No reasoning", minimal: "Minimal", low: "Low", medium: "Medium", high: "High", xhigh: "Xhigh", max: "Max", default: "Default" };
export const levelName = (e: string) => LEVEL[e] ?? e;
/** The level as shown next to a model's name; nothing when the publisher names none. */
export const levelText = (e: string) => (e === "default" ? "" : e === "none" ? "no reasoning" : e);

/* ---------- export ---------- */
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
function download(name: string, blob: Blob) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
/** Text that starts like a formula gets a leading quote, so a spreadsheet shows it instead of running it. */
const cell = (v: string | number | undefined) => {
  if (v == null || typeof v === "number") return String(v ?? "");
  const t = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[",\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};
export function saveCsv(title: string, header: string[], rows: (string | number | undefined)[][]) {
  download(`${slug(title)}.csv`, new Blob([[header, ...rows].map((r) => r.map(cell).join(",")).join("\n")], { type: "text/csv" }));
}
/** A 2x PNG with the title on top; `draw` paints below it in the page's own colors. */
function savePng(title: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, css: (v: string) => string) => void) {
  const cs = getComputedStyle(document.documentElement), css = (v: string) => (v.startsWith("var(") ? cs.getPropertyValue(v.slice(4).split(/[,)]/)[0]).trim() : v);
  const c = document.createElement("canvas"); c.width = w * 2; c.height = h * 2;
  const g = c.getContext("2d")!; g.scale(2, 2);
  g.fillStyle = css("var(--bg)"); g.fillRect(0, 0, w, h);
  g.fillStyle = css("var(--ink)"); g.font = `600 17px ${getComputedStyle(document.body).fontFamily}`; g.fillText(title, 24, 34);
  draw(g, css);
  c.toBlob((b) => b && download(`${slug(title)}.png`, b));
}
export function barsPng(title: string, bars: Bar[], format: (v: number) => string, color: (lab: string) => string) {
  const family = getComputedStyle(document.body).fontFamily, col = Math.max(84, Math.min(110, 1080 / bars.length)), w = Math.max(560, 48 + bars.length * col), plot = 250, top = 60, max = Math.max(...bars.map((b) => b.value), 1e-9);
  savePng(title, w, top + plot + 76, (g, css) => {
    g.textAlign = "center";
    bars.forEach((b, i) => {
      const x = 24 + col * (i + 0.5), h = Math.max(3, (Math.max(0, b.value) / max) * (plot - 22)), y = top + plot - h, bw = Math.min(58, col * 0.62);
      g.fillStyle = css(color(b.labId)); g.beginPath(); g.roundRect(x - bw / 2, y, bw, h, [4, 4, 0, 0]); g.fill();
      g.fillStyle = css("var(--ink)"); g.font = `600 13px ${family}`; g.fillText(format(b.value), x, y - 7);
      g.font = `500 11.5px ${family}`;
      const words = b.name.split(" "), lines = [""];
      for (const word of words) { const next = `${lines[lines.length - 1]} ${word}`.trim(); if (g.measureText(next).width <= col - 6 || !lines[lines.length - 1]) lines[lines.length - 1] = next; else lines.push(word); }
      lines.slice(0, 2).forEach((l, k) => g.fillText(l, x, top + plot + 20 + k * 14, col - 4));
      g.fillStyle = css("var(--grey)"); g.font = `400 11px ${family}`; g.fillText(levelText(b.effort), x, top + plot + 20 + Math.min(2, lines.length) * 14 + 2);
    });
    g.fillStyle = css("var(--ink)"); g.fillRect(24, top + plot, w - 48, 1);
  });
}
export function svgPng(title: string, svg: SVGSVGElement | null) {
  if (!svg) return;
  const clone = svg.cloneNode(true) as SVGSVGElement, src = svg.querySelectorAll("*"), dst = clone.querySelectorAll("*");
  src.forEach((el, i) => { const cs = getComputedStyle(el); for (const p of ["fill", "stroke", "opacity", "font-size", "font-weight", "font-family", "stroke-dasharray", "stroke-width", "paint-order"]) (dst[i] as SVGElement).style.setProperty(p, cs.getPropertyValue(p)); });
  const { width: w, height: h } = svg.viewBox.baseVal;
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg"); clone.setAttribute("width", String(w)); clone.setAttribute("height", String(h));
  const img = new Image();
  img.onload = () => savePng(title, w + 24, h + 56, (g) => g.drawImage(img, 12, 48));
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(clone))}`;
}

/* ---------- controls ---------- */
export function Seg<T extends string | number | boolean>({ value, options, onChange, label }: { value: T; options: (readonly [T, string, string?])[]; onChange: (v: T) => void; label: string }) {
  return <div className="oa-seg" role="group" aria-label={label}>{options.map(([v, name, title]) => <button key={String(v)} type="button" aria-pressed={value === v} title={title} onClick={() => onChange(v)}>{name}</button>)}</div>;
}

export function Info({ text }: { text: string }) {
  return <span className="oa-info" tabIndex={0} aria-label={text} data-tip={text}><IconInfoCircle size={15} stroke={1.6} aria-hidden="true" /></span>;
}

/** A button and the panel it opens; a click outside or Escape closes it. */
export function Pop({ label, face, className = "oa-ibtn", panel = "oa-menu", align = "right", onOpen, children }: {
  label: string; face: ReactNode; className?: string; panel?: string; align?: "left" | "right"; onOpen?: () => void; children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), [setOpen]);
  useLightDismiss(root, close);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [open, close]);
  return (
    <div ref={root} className="oa-pop">
      <button type="button" className={className} aria-label={label} title={label} aria-expanded={open} aria-haspopup="dialog" onClick={() => { if (!open) onOpen?.(); setOpen(!open); }}>{face}</button>
      {open && <div className={panel} data-align={align} role="dialog" aria-label={label}>{children(close)}</div>}
    </div>
  );
}

export type Sort = "value" | "name" | "date";
/** Everything a chart can do besides being read: its order, a link to it, and downloads. */
export function ChartMenu({ id, title, sort, onSort, onPng, onCsv, children }: { id?: string; title: string; sort?: Sort; onSort?: (s: Sort) => void; onPng?: () => void; onCsv?: () => void; children?: ReactNode }) {
  const [copied, setCopied] = useState(false);
  const link = () => {
    const url = new URL(window.location.href); if (id) url.hash = id;
    navigator.clipboard?.writeText(url.toString()).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1400); }, () => {});
  };
  return (
    <Pop label={`${title} options`} face={<IconDots size={18} stroke={1.7} aria-hidden="true" />}>{(close) => <>
      {onSort && <div className="oa-mrow"><span>Sort</span><Seg label="Sort" value={sort!} options={[["value", "Best"], ["date", "Newest"], ["name", "A-Z"]]} onChange={onSort} /></div>}
      {children}
      {id && <button type="button" className="oa-mitem" onClick={link}><IconLink size={16} stroke={1.6} aria-hidden="true" />{copied ? "Copied" : "Copy link"}</button>}
      {onPng && <button type="button" className="oa-mitem" onClick={() => { onPng(); close(); }}><IconPhoto size={16} stroke={1.6} aria-hidden="true" />Download PNG</button>}
      {onCsv && <button type="button" className="oa-mitem" onClick={() => { onCsv(); close(); }}><IconTable size={16} stroke={1.6} aria-hidden="true" />Download CSV</button>}
    </>}</Pop>
  );
}
