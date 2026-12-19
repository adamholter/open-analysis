import type { Metadata } from "next";
import { ModelsTable } from "@/components/oa/ModelsTable";
import { modelsDirectory } from "@/lib/bars";

export const metadata: Metadata = { title: "Models" };

export default function Models() {
  const data = modelsDirectory();
  return (
    <div className="oa-body no-side">
      <main className="oa-main">
        <section className="oa-bhead">
          <h1>Models</h1>
          <p>{data.rows.length} models across {data.labs.length} labs. Filter by lab or open weights, sort by any metric, or check models to compare side by side.</p>
        </section>
        <ModelsTable {...data} />
      </main>
    </div>
  );
}
