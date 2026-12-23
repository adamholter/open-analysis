# Open Analysis

Open-source sibling of Priors (`~/priors`, mypriors.com): compare AI models across public and community benchmarks with one fixed inspectable index, no accounts, and static generation.

- **Shared with Priors**: `src/data/`, `src/engine/`, `src/onboarding/{quality,focus,defaults}.ts`, a few files in `src/lib/` (`formula`, `url`, `metrics`, `chart-focus`, `plan-resets-view`, slugs) and `public/logos/`. Don't edit them here. `scripts/sync-priors.sh` copies them from Priors' `origin/main`; `src/data/types.ts` keeps three extra community fields.
- **Data**: `npm run data` pulls the newest snapshot from Priors' `data-live` branch into `data/snapshot.json.gz`. `scripts/build-public-data.ts` (runs before `dev` and `build`) writes `public/data/*.json`, one file per model and per benchmark, and `src/app/lab-colors.css`. `public/data` is not in Git.
- **Speed**: a page ships only what its first view shows. Everything else comes from `public/data` through the loaders in `src/lib/client-data.ts` (`useData(loader, when)`; the loader must be stable). Lists link with `Go`, which prefetches on hover. Lab colors are CSS variables (`labColor(id)`), so the server draws both themes.
- **UI**: `src/components/oa/`, styles in `src/app/globals.css`, Geist, zinc light and dark. `chart.tsx` holds shared chart parts, `RankBars` the ranked bars, `Scatter` the cost charts, `Leaderboard` a benchmark's results. No scroll boxes inside pages, no sideways scroll, no badges, and as few words as possible.
- `open-index.json` (v0.2) defines the 10-benchmark Open Index. Community benchmarks live in `community/<id>/` (`benchmark.json` and `results.csv`). Benchmarks are ordered by Priors' quality score (`qualityScores()` in `src/lib/views.ts`).
- Run `npm run validate` before handoff. The local server uses port `48760`.
- Public repo: `github.com/adamholter/open-analysis`.

<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
