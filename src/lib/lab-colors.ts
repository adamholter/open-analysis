import { ZINC, ZINC_DARK } from "@/lib/oa-theme";

/** A lab's color in light and dark mode, for server-rendered elements (CSS picks one by theme). */
export function labDot(labId: string): React.CSSProperties {
  const light = ZINC.labColors?.[labId] ?? ZINC.labColors?.other ?? "#71717A";
  const dark = ZINC_DARK.labColors?.[labId] ?? ZINC_DARK.labColors?.other ?? "#A1A1AA";
  return { "--l": light, "--d": dark } as React.CSSProperties;
}

export function labHex(labId: string, dark = false): string {
  const map = dark ? ZINC_DARK.labColors : ZINC.labColors;
  return map?.[labId] ?? map?.other ?? (dark ? "#A1A1AA" : "#71717A");
}
