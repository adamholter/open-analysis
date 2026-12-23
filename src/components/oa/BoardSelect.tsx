"use client";
import { useRouter } from "next/navigation";

/** Goes to another version or sub-board of a benchmark. */
export function BoardSelect({ label, at, options }: { label: string; at: string; options: [string, string][] }) {
  const router = useRouter();
  return <label>{label}<select className="oa-select" value={at} onChange={(e) => router.push(`/benchmarks/${encodeURIComponent(e.target.value)}`)}>{options.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>;
}
