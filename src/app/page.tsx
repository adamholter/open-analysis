import { Home } from "@/components/oa/Home";
import { SelectionProvider } from "@/components/oa/Selection";
import { homeData } from "@/lib/bars";
import { date } from "@/lib/format";
import { shellMeta } from "@/lib/views";

export default function Page() {
  const d = homeData(), n = (v: number) => v.toLocaleString("en-US");
  return (
    <main className="oa-main">
      <header className="oa-top">
        <h1>AI model rankings</h1>
        <p>{n(d.stats.models)} models, {n(d.stats.benchmarks)} benchmarks, {n(d.stats.results)} results. Updated {date(d.stats.date)}.</p>
      </header>
      <SelectionProvider meta={shellMeta()}><Home data={d} /></SelectionProvider>
    </main>
  );
}
