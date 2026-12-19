# Open Analysis

Open-source sibling of Priors (`~/priors`, mypriors.com): compare AI models across public and community benchmarks with one fixed inspectable index, no accounts, and static generation.

- Synced from live Priors (`origin/main`): `src/data/` (including `columns.ts`, `categories.ts`, `benchmark-facts.ts`, `benchmark-versions.ts`, `lab-logos.ts`, `open-weights.ts`, `subscription.ts`, `task-metrics.ts`, `normalize.ts`, `types.ts`), `src/engine/`, `src/lib/{metrics,formula,url,page-presets,chart-focus,model-slug,benchmark-slug,theme-critical}.ts`, and `public/logos/`.
- Open Analysis UI lives in `src/components/oa/`. Design: crisp shadcn zinc light/dark/system (`globals.css`, Geist + Geist Mono, zero-flash critical CSS, real lab logos).
- Performance architecture: `src/lib/data.ts` builds single-pass O(1) indexed snapshot maps; `RootLayout` ships only the slim `shellCatalog()` (~34 KB); `scripts/build-public-data.ts` generates cached static JSON splits in `public/data/{search,benchmarks,scores,caps}.json` loaded on demand; upright `RankColumns` and SVG charts render immediately on SSR.
- `open-index.json` (v0.2) defines the 10-benchmark Open Index across independent publishers. Community benchmarks live in `community/<id>/` (`benchmark.json` + `results.csv`).
- Commands: `npm run data` refreshes `data/snapshot.json.gz` from Priors' latest GitHub snapshot and regenerates `public/data/*.json`. Run `npm run validate` before handoff. Dev/prod server uses port `48760`.
- Public repo: `github.com/adamholter/open-analysis`.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
