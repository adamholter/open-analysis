"use client";
import { preload } from "react-dom";
import { labLogo } from "@/data/lab-logos";

/** Preload lab logos eagerly on the client so visible rows paint with zero pop-in. */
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
