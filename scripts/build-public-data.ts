/**
 * Writes the slim static JSON splits to public/data/*.json from data/snapshot.json.gz.
 * Run automatically by `npm run data` and `prebuild` so static HTML stays tiny (<150 KB).
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { benchmarkCharts, scoreTable, searchIndex, shellCatalog } from "../src/lib/views";
import { allCapabilities } from "../src/lib/bars";

const OUT = path.resolve(import.meta.dirname, "../public/data");

async function main() {
  await mkdir(OUT, { recursive: true });
  const files: [string, unknown][] = [
    ["catalog.json", shellCatalog()],
    ["search.json", searchIndex()],
    ["benchmarks.json", benchmarkCharts()],
    ["scores.json", scoreTable()],
    ["caps.json", allCapabilities()],
  ];
  for (const [name, data] of files) {
    const json = JSON.stringify(data);
    await writeFile(path.join(OUT, name), json, "utf8");
    console.log(`wrote public/data/${name} (${Math.round(Buffer.byteLength(json) / 1024)} KB)`);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
