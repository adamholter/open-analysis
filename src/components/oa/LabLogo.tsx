import { labLogo } from "@/data/lab-logos";
import { labColor } from "@/lib/lab-colors";

/** A lab's logo from public/logos, or its initial on the lab's color. */
export function LabLogo({ lab, name, size = 18 }: { lab: string; name?: string; size?: number }) {
  const entry = labLogo(lab), label = name ?? entry?.name ?? lab;
  if (entry?.file) return (
    <span className="oa-llogo" style={{ width: size, height: size }} data-dark={entry.dark || undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element -- tiny local marks */}
      <img src={`/logos/${entry.file}`} alt="" width={size} height={size} decoding="async" />
    </span>
  );
  return <span className="oa-llogo oa-lletter" style={{ background: labColor(lab), width: size, height: size, fontSize: Math.round(size * 0.58) }} aria-hidden="true">{(label.trim()[0] ?? "?").toUpperCase()}</span>;
}
