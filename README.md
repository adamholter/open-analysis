# Open Analysis

Open-source AI model rankings. One fixed index built from independent public benchmarks plus community benchmarks anyone can add by pull request.

- **Rankings**: the Open Index, cost and speed, 12 capability indexes, and an index you build yourself.
- **Models**: every model with results, by lab, price, speed and release date.
- **Benchmarks**: every benchmark, ordered by quality, each with its full leaderboard.
- **Compare**: up to four models side by side.
- **Community benchmarks**: one folder in `community/` with `benchmark.json` and `results.csv`. See [CONTRIBUTING.md](CONTRIBUTING.md).

Want personal weights, onboarding, and hosted profile pages? Use [Priors](https://mypriors.com), which shares the data contract, scrapers, lab logos, and ranking engine.

## Run it

```sh
git clone https://github.com/adamholter/open-analysis.git
cd open-analysis
npm ci
npm run dev    # http://localhost:48760
```

`npm run data` pulls the newest results from Priors.

## Layout

- `open-index.json`: the Open Index's benchmarks and weights.
- `community/<id>/`: community benchmarks (`src/data/community.ts` validates and merges them).
- `src/engine/`, `src/data/`, `src/onboarding/`, `public/logos/`: shared with [Priors](https://github.com/adamholter/priors), copied by `scripts/sync-priors.sh`.
- `src/lib/`: queries over the snapshot and the loaders for `public/data/*.json`, which `scripts/build-public-data.ts` writes before every build.
- `src/components/oa/`: the interface.
