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
    <div className="oa-body no-side">
      <main className="oa-main">
        <section className="oa-bhead">
          <h1>Add a benchmark</h1>
          <p>A community benchmark is one folder with two files: metadata in JSON and results in CSV. Paste the prompt below into your coding agent, fill in the five lines at the top, and open a pull request.</p>
        </section>
        <CopyBlock text={PROMPT} />
        <article className="oa-prose">
          <h2>Files required</h2>
          <p><code>community/&lt;id&gt;/benchmark.json</code> defines the benchmark; <code>community/&lt;id&gt;/results.csv</code> holds one row per model and reasoning level. See <a href={`${REPO}/blob/main/CONTRIBUTING.md`}>CONTRIBUTING.md</a> and <a href={`${REPO}/tree/main/community/hearing-bench`}>community/hearing-bench</a> for a working example.</p>
          <h3>Categories</h3>
          <p>{SUBMITTABLE.map((c) => `${c.id} (${c.name})`).join(", ")}.</p>
          <h2>Review rules</h2>
          <ul>
            <li>A public page explaining the tasks and grading, linked in <code>url</code>.</li>
            <li>Original results you ran or publish yourself. No copies of other leaderboards.</li>
            <li>Automated CI checks every pull request; once merged, the benchmark appears across the site with a Community badge.</li>
            <li>Joining the Open Index is a separate pull request to <code>open-index.json</code>.</li>
          </ul>
          <p>Adding by hand? Run <code>npm install</code> and <code>npm run check:community</code> locally. <Link href="/methodology#community">Read the methodology</Link>.</p>
        </article>
      </main>
    </div>
  );
}
