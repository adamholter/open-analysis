#!/usr/bin/env bash
# Copy the shared Priors modules (data, engine, slugs, logos) from a Priors checkout's origin/main.
# Usage: scripts/sync-priors.sh [path to priors checkout]. Afterwards: npm run data && npm run validate.
set -euo pipefail
cd "$(dirname "$0")/.."
priors="${1:-$HOME/priors}"
git -C "$priors" fetch -q origin main
show() { git -C "$priors" show "origin/main:$1"; }
has() { git -C "$priors" cat-file -e "origin/main:$1" 2>/dev/null; }

# Files Open Analysis owns even though Priors has one at the same path.
own=" src/data/types.ts src/lib/metrics.test.ts "

for f in $(git ls-files src/data src/engine src/onboarding src/lib); do
  [[ "$own" == *" $f "* ]] && continue
  has "$f" || continue
  show "$f" > "$f.new" && mv "$f.new" "$f"
done
for f in $(git -C "$priors" ls-tree -r --name-only origin/main public/logos); do
  show "$f" > "$f.new" && mv "$f.new" "$f"
done

# types.ts carries three extra Benchmark fields for community/ benchmarks, and no Playwright type (CI has no Playwright).
show src/data/types.ts | python3 -c '
import sys
s = sys.stdin.read().replace("(page: import(\"playwright\").Page)", "(page: unknown)")
end = s.index("\n}", s.index("export interface Benchmark {"))
extra = "\n  /** Community benchmarks live in community/<id>/ and are maintained by their authors. */\n  community?: boolean;\n  maintainer?: string;\n  costNote?: string;"
sys.stdout.write(s[:end] + extra + s[end:])' > src/data/types.ts.new && mv src/data/types.ts.new src/data/types.ts
git status --short src public
