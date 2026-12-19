/** Client-safe number and date formats for charts and tables. */
export const score = (v: number) => v.toFixed(1);
export const money = (v: number) => (v === 0 ? "free" : `$${v < 0.01 ? +v.toPrecision(2) : v.toFixed(v < 0.1 ? 3 : 2)}`);
export const moneyAxis = (v: number) => (v === 0 ? "$0" : `$${v < 0.01 ? +v.toPrecision(1) : +v.toFixed(v < 10 ? 2 : 0)}`);
export const secs = (v: number) => (v >= 1000 ? `${+(v / 1000).toFixed(1)}k s` : `${v < 10 ? +v.toFixed(2) : v < 100 ? +v.toFixed(1) : Math.round(v)}s`);
export const rate = (v: number) => `${Math.round(v)}`;
export const date = (d?: string) => (d ? new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : "–");

/** Compact relative release age (e.g. 8d, 2mo, 1y), matching Priors' directory ledger. */
export function age(d?: string, asOf?: string): { text: string; fresh: boolean } {
  if (!d) return { text: "–", fresh: false };
  const ref = asOf ? Date.parse(`${asOf}T00:00:00Z`) : Date.now();
  const t = Date.parse(`${d}T00:00:00Z`);
  if (!Number.isFinite(t) || !Number.isFinite(ref)) return { text: "–", fresh: false };
  const days = Math.max(0, Math.round((ref - t) / 86400000));
  if (days === 0) return { text: "today", fresh: true };
  if (days < 30) return { text: `${days}d`, fresh: days <= 14 };
  if (days < 365) return { text: `${Math.round(days / 30)}mo`, fresh: false };
  return { text: `${+(days / 365).toFixed(1)}y`, fresh: false };
}

/** Value and axis formats for a benchmark's unit. */
export function unitFormats(unit: string): { value: (v: number) => string; axis: (v: number) => string; max?: number } {
  if (unit === "percent") return { value: (v) => v.toFixed(1), axis: (v) => `${v}%`, max: 100 };
  if (unit === "usd") return { value: money, axis: moneyAxis };
  if (unit === "seconds") return { value: secs, axis: secs };
  return {
    value: (v) => (Math.abs(v) >= 100 ? Math.round(v).toLocaleString("en-US") : v.toFixed(1)),
    axis: (v) => (Math.abs(v) >= 1000 ? `${+(v / 1000).toFixed(1)}k` : `${+v.toFixed(2)}`),
  };
}
