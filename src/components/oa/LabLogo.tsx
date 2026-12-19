"use client";
import { preload } from "react-dom";
import { labLogo } from "@/data/lab-logos";
import { useLabColor } from "./palette";

/** Preload lab logos eagerly so visible rows paint with zero pop-in. */
export function warmLabLogos(labIds: string[]) {
  if (typeof window === "undefined") return;
  const seen = new Set<string>();
  for (const id of labIds) {
    const entry = labLogo(id);
    if (!entry?.file || seen.has(entry.file)) continue;
    seen.add(entry.file);
    try { preload(`/logos/${entry.file}`, { as: "image" }); } catch { /* ignore */ }
  }
}

/**
 * Crisp lab logo from public/logos (synced from Priors), flipping dark marks automatically in dark mode.
 * Falls back to a compact initial tile when a lab has no asset.
 */
export function LabLogo({ lab, name, size = 18 }: { lab: string; name?: string; size?: number }) {
  const labColor = useLabColor();
  const entry = labLogo(lab);
  const label = name ?? entry?.name ?? lab;
  if (entry?.file) {
    return (
      <span className="oa-llogo" style={{ width: size, height: size }} data-dark-mode={entry.dark || undefined} title={label}>
        {/* eslint-disable-next-line @next/next/no-img-element -- tiny local static SVG/PNG marks */}
        <img src={`/logos/${entry.file}`} alt="" width={size} height={size} loading="eager" decoding="sync" aria-hidden="true" />
      </span>
    );
  }
  const initial = (label.trim()[0] ?? "?").toUpperCase();
  const bg = labColor(lab);
  return (
    <span className="oa-llogo oa-lletter" style={{ width: size, height: size, fontSize: Math.max(9, Math.round(size * 0.56)), background: bg }} title={label} aria-hidden="true">
      {initial}
    </span>
  );
}
