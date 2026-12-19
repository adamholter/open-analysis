# Open Analysis

Open-source AI model rankings. One fixed index built from independent public benchmarks plus community benchmarks anyone can add by pull request.

- **Overview**: the Open Index (upright ranking columns with lab logos), cost and time per task (API list prices and subscription plans), output speed and latency, 12 capability indexes, custom index builder, public benchmark cards, and community benchmarks.
- **Models**: lab sidebar directory with open-weights filtering, cost comparison, and side-by-side model selection.
- **Benchmarks**: category directory with verified public/partial/private test-set facts, version history, and sub-board switching.
- **Compare**: side-by-side capability radar, key numbers, and largest benchmark gaps.
- **Community benchmarks**: one folder in `community/` with `benchmark.json` and `results.csv`. See [CONTRIBUTING.md](CONTRIBUTING.md).

Want personal weights, onboarding, and hosted profile pages? Use [Priors](https://mypriors.com), which shares the data contract, scrapers, lab logos, and ranking engine.

## Run it

```sh
git clone https://github.com/adamholter/open-analysis.git
cd open-analysis
npm ci
npm run dev    # http://localhost:48760
```

Refresh the snapshot and static JSON splits from Priors with `npm run data`.

## Layout

- `open-index.json`: fixed Open Index components and weights.
- `community/<id>/`: community benchmarks (`src/data/community.ts` validates and merges them).
- `src/engine/`, `src/data/`, `public/logos/`: synced from [Priors](https://github.com/adamholter/priors).
- `src/lib/{data,views,bars,client-data}.ts`: O(1) indexed snapshot queries, view builders, and on-demand static JSON loaders (`public/data/*.json`).
- `src/components/oa/`: Zinc light/dark UI, `RankColumns`, `LabLogo`, `Bars`, `Scatter`, `Radar`, `ModelPicker`, `ModelsTable`, `ModelDetail`, `BenchDirectory`, `Compare`, `GlobalSearch`.
