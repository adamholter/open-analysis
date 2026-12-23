import type { Metadata } from "next";
import { ModelsTable } from "@/components/oa/ModelsTable";
import { modelsDirectory } from "@/lib/bars";

export const metadata: Metadata = { title: "Models" };

export default function Models() {
  const { rows, labs, asOf } = modelsDirectory();
  return (
    <main className="oa-main">
      <header className="oa-top"><h1>Models</h1></header>
      <ModelsTable first={rows.filter((r) => r.score != null)} labs={labs} total={rows.length} asOf={asOf} />
    </main>
  );
}
