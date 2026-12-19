import { labLogo } from "@/data/lab-logos";
import { labDot } from "@/lib/lab-colors";

/**
 * Pure server-and-client LabLogo (no "use client" boundary!).
 * Renders crisp local SVG/PNG marks from public/logos with automatic dark-mode flip,
 * and falls back to a CSS-themed initial tile (--l / --d) with zero RSC client-island overhead.
 */
export function LabLogo({ lab, name, size = 18 }: { lab: string; name?: string; size?: number }) {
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
  return (
    <span className="oa-llogo oa-lletter" style={{ ...labDot(lab), width: size, height: size, fontSize: Math.max(9, Math.round(size * 0.56)) }} title={label} aria-hidden="true">
      {initial}
    </span>
  );
}
