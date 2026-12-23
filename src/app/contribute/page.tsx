import type { Metadata } from "next";
import Link from "next/link";
import { CopyBlock } from "@/components/oa/CopyBlock";
import { REPO } from "@/lib/site";
import { CATEGORIES } from "@/lib/categories";

export const metadata: Metadata = { title: "Add a benchmark" };

const SUBMITTABLE = CATEGORIES.filter((c) => !["composite", "cost", "speed", "reliability"].includes(c.id));

const PROMPT = `Add my benchmark to Open Analysis as a community benchmark.

Repository: ${REPO}
Read CONTRIBUTING.md and look at community/hearing-bench/ as a complete example before starting.

My benchmark:
- Name: <name>
- Public page explaining the tasks and scoring: <url>
- Maintainer: <name>
- What a model does and how it is scored: <one or two sentences>
- Results: <paste a table, attach a file, or give a link>

Steps:
1. Fork and clone the repo, then run \`npm install\`.
2. Pick a lowercase id with letters, digits, and dashes (for example "my-bench") and create community/<id>/.
3. Write community/<id>/benchmark.json:
   {
     "id": "<id>",
     "name": "<display name>",
     "description": "<what models do and how answers are scored>",
     "url": "<public page>",
     "maintainer": "<maintainer name>",
     "category": "<one of: ${SUBMITTABLE.map((c) => c.id).join(", ")}>",
     "unit": "<percent | score | elo | usd | seconds | count>",
     "higherIsBetter": true,
     "lastUpdated": "<YYYY-MM-DD>"
   }
   - "id" must match the folder name.
   - unit "score" requires "scale": { "min": <min>, "max": <max> }.
   - Optional "costNote": how cost_usd was priced.
4. Write community/<id>/results.csv with this header:
   model,effort,score,cost_usd,duration_sec,harness,source_url
   - model: canonical model id (from /models/<id>); common names also match.
   - effort: none, minimal, low, medium, high, xhigh, or max. Leave blank if unset.
   - score: required. cost_usd and duration_sec are per task, optional, non-negative.
   - One row per model and effort. Complete runs only. No re-uploads of other leaderboards.
5. Run \`npm run check:community\` and fix every reported error until it exits 0.
6. Open a pull request titled "Add <name> benchmark" noting the public page, harness, dates, and any omitted models.

Do not edit open-index.json; joining the Open Index is a separate pull request.`;

export default function Contribute() {
  return (
    <main className="oa-main">
      <section className="oa-top">
        <h1>Add a benchmark</h1>
        <p>Paste this into your coding agent and fill in the five lines at the top.</p>
      </section>
      <CopyBlock text={PROMPT} />
      <article className="oa-prose">
        <h2>Rules</h2>
        <ul>
          <li>The tasks and scoring need a public page.</li>
          <li>Submit results you ran or publish yourself, not copies of other leaderboards.</li>
          <li>Joining the <Link href="/methodology#index">Open Index</Link> is a separate pull request.</li>
        </ul>
        <p>To add one by hand, follow <a href={`${REPO}/blob/main/CONTRIBUTING.md`}>CONTRIBUTING.md</a> and copy <a href={`${REPO}/tree/main/community/hearing-bench`}>hearing-bench</a>.</p>
      </article>
    </main>
  );
}
