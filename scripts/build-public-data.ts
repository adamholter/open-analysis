/**
 * Writes public/data/*.json and src/app/lab-colors.css from data/snapshot.json.gz.
 * Runs before `npm run dev` and `npm run build`; public/data is not committed.
 */
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { benchmarkCharts, benchmarkDirectory, scoreTable, searchIndex, shellCatalog } from "../src/lib/views";
import { allCapabilities, homeCharts, modelDetail, modelsDirectory } from "../src/lib/bars";
import { benchmarkIdsWithResults, benchmarkResults, modelIdsWithResults, snapshot } from "../src/lib/data";

const ROOT = path.resolve(import.meta.dirname, ".."), OUT = path.join(ROOT, "public/data");

/** Priors' lab color; in dark mode one too dark to see on black is mixed toward white. */
function dark(hex: string): string {
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), light = (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;
  const mix = light < 0.2 ? 0.86 : light < 0.36 ? 0.32 : 0;
  return `#${rgb.map((v) => Math.round(v + (255 - v) * mix).toString(16).padStart(2, "0")).join("")}`;
}
function labColors(): string {
  const labs = snapshot().labs, rule = (sel: string, pick: (c: string) => string, only: (c: string) => boolean = () => true) => `${sel}{${labs.filter((l) => only(l.color)).map((l) => `--lab-${l.id}:${pick(l.color)}`).join(";")}}`;
  return `/* Written by scripts/build-public-data.ts from the snapshot's lab colors. */\n${rule(":root", (c) => c.toLowerCase())}\n${rule(':root[data-theme="dark"]', dark, (c) => dark(c) !== c.toLowerCase())}\n`;
}

async function main() {
  await rm(OUT, { recursive: true, force: true });
  for (const d of ["benchmark", "model"]) await mkdir(path.join(OUT, d), { recursive: true });
  const write = async (name: string, data: unknown) => { const json = JSON.stringify(data); await writeFile(path.join(OUT, `${name}.json`), json); return Buffer.byteLength(json); };
  const files: [string, unknown][] = [
    ["catalog", shellCatalog()], ["search", searchIndex()], ["home", homeCharts()], ["caps", allCapabilities()], ["charts", benchmarkCharts()],
    ["scores", scoreTable()], ["models", modelsDirectory().rows], ["benchmarks", benchmarkDirectory()],
  ];
  for (const [name, data] of files) console.log(`public/data/${name}.json ${Math.round((await write(name, data)) / 1024)} KB`);
  for (const [dir, ids, get] of [["benchmark", benchmarkIdsWithResults(), benchmarkResults], ["model", modelIdsWithResults(), (id: string) => modelDetail(id)!.results]] as const) {
    let bytes = 0;
    for (const id of ids) bytes += await write(`${dir}/${id}`, get(id));
    console.log(`public/data/${dir}/ ${ids.length} files, ${Math.round(bytes / 1024)} KB`);
  }
  await writeFile(path.join(ROOT, "src/app/lab-colors.css"), labColors());
}

main().catch((e) => { console.error(e); process.exit(1); });
