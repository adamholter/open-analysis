"use client";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { IconCheck, IconChevronDown, IconRotate, IconSelector, IconX } from "@tabler/icons-react";
import { LabLogo } from "./LabLogo";
import { labColor } from "@/lib/lab-colors";
import { Seg, levelName } from "./chart";
import { reasoningEffortChips } from "@/lib/filters";
import type { CatModel } from "@/lib/views";
import { useLightDismiss } from "@/lib/useLightDismiss";
import { PRESETS, SAVED_KEY, WINDOWS, tickOnly, useSelection, type SelState } from "./Selection";
import { SearchBox } from "./SearchBox";

type Check = "on" | "off" | "mixed";

function Box({ state, color }: { state: Check; color?: string }) {
  return <i className="oa-cb" data-state={state} aria-hidden="true" style={color ? { "--c": color } as React.CSSProperties : undefined}>{state === "on" && <IconCheck size={11} stroke={3} />}</i>;
}

function FilterRow({ label, value, help, active, open, onToggle, onClear, children }: {
  label: string; value: string; help: string; active: boolean; open: boolean; onToggle: () => void; onClear: () => void; children: ReactNode;
}) {
  return (
    <>
      <div className="oa-prow2" title={help}>
        <span className="oa-pl">{label}</span>
        <button type="button" className="oa-dchip" data-active={active || undefined} aria-expanded={open} onClick={onToggle}>
          <span>{value}</span>
          <IconChevronDown size={13} stroke={1.8} aria-hidden="true" />
        </button>
        {active
          ? <button type="button" className="oa-px" onClick={onClear} title={`Reset ${label.toLowerCase()}`} aria-label={`Reset ${label.toLowerCase()}`}><IconX size={12} stroke={2} /></button>
          : <span className="oa-px" />}
      </div>
      {open && <div className="oa-pdrop">{children}</div>}
    </>
  );
}

function PickerPanel({ onClose, within, maxHeight, align, above }: {
  onClose: () => void; within: React.RefObject<HTMLElement | null>; maxHeight: number; align: "left" | "right"; above: boolean;
}) {
  const sel = useSelection();
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [open, setOpen] = useState<string | null>(null);
  const [savedNote, setSavedNote] = useState(false);
  const dismiss = useCallback(() => onClose(), [onClose]);
  useLightDismiss(within, dismiss);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose]);

  const { catalog } = sel;
  const labName = useMemo(() => new Map(catalog.labs.map((l) => [l.id, l.name])), [catalog.labs]);
  const labs = useMemo(() => catalog.labs.filter((l) => catalog.models.some((m) => m.labId === l.id)), [catalog]);
  const efforts = useMemo(() => reasoningEffortChips([...new Set(catalog.models.flatMap((m) => m.efforts))]), [catalog.models]);
  const q = deferredQuery.trim().toLowerCase();
  const recent = useCallback((m: CatModel) => !m.releaseDate || m.releaseDate >= sel.cutoff, [sel.cutoff]);
  const inList = useMemo(() => catalog.models.filter((m) => sel.passes(m)), [catalog.models, sel]);
  const hidden = catalog.models.length - inList.length;
  const shown = useMemo(() =>
    inList
      .filter((m) => !q || m.name.toLowerCase().includes(q) || (labName.get(m.labId) ?? "").toLowerCase().includes(q))
      .sort((a, b) => Number(recent(b)) - Number(recent(a)) || (b.score ?? -1) - (a.score ?? -1) || b.results - a.results),
    [inList, q, labName, recent],
  );
  const stateOf = (m: CatModel): Check => {
    if (!sel.ticked(m)) return "off";
    const on = m.efforts.filter((e) => sel.effortOn(m.id, e)).length;
    const allowed = m.efforts.filter((e) => !sel.effortsOff.includes(e) || sel.effortOn(m.id, e)).length;
    return on === 0 ? "off" : on >= allowed ? "on" : "mixed";
  };
  const toggle = (k: string) => setOpen(open === k ? null : k);
  const months = (n: number) => (n === 12 ? "Last year" : `Last ${n} months`);
  const labsOn = labs.length - sel.labsOff.length;
  const effOn = efforts.filter((e) => !sel.effortsOff.includes(e)).length;
  const allModels = !sel.preset && sel.shown.length === catalog.models.length;
  const applyPreset = (id: string) => {
    if (sel.preset === id) { sel.reset(); return; }
    const p = PRESETS.find((x) => x.id === id)!, picked = p.pick(catalog.models, catalog.asOf);
    if (!picked) { setSavedNote(true); return; }
    sel.set(tickOnly(sel, picked, id));
  };
  const save = () => { try { localStorage.setItem(SAVED_KEY, JSON.stringify(sel.shown.map((m) => m.id))); setSavedNote(false); } catch { /* private mode */ } };
  const patch = (p: Partial<SelState>) => sel.set(p);

  return (
    <div className="oa-picker" data-align={align} data-above={above || undefined} role="dialog" aria-label="Choose models" style={{ maxHeight }}>
      <div className="oa-ppad"><SearchBox value={query} onChange={setQuery} placeholder="Search models or labs" label="Search models" autoFocus /></div>
      <div className="oa-pscroll">
        <section className="oa-pblk">
          <FilterRow label="Lab" value={sel.labsOff.length ? `${labsOn} of ${labs.length} labs` : "All labs"} help="Include models from the selected labs." active={!!sel.labsOff.length} open={open === "lab"} onToggle={() => toggle("lab")} onClear={() => patch({ labsOff: [] })}>
            <div className="oa-pchips">
              {labs.map((l) => {
                const on = !sel.labsOff.includes(l.id);
                return (
                  <button key={l.id} type="button" aria-pressed={on} onClick={() => patch({ labsOff: on ? [...sel.labsOff, l.id] : sel.labsOff.filter((x) => x !== l.id) })}>
                    <LabLogo lab={l.id} name={l.name} size={13} />{l.name}
                  </button>
                );
              })}
            </div>
          </FilterRow>
          <FilterRow label="Released" value={months(sel.months)} help="Models released in this window are selected by default. Older models stay available in the list." active={sel.months !== 3} open={open === "rel"} onToggle={() => toggle("rel")} onClear={() => patch({ months: 3 })}>
            <Seg label="Release window" value={sel.months} options={WINDOWS.map((n) => [n, n === 12 ? "1 year" : `${n} months`])} onChange={(n) => patch({ months: n })} />
          </FilterRow>
          <FilterRow label="Reasoning" value={effOn === efforts.length ? "All levels" : `${effOn} of ${efforts.length} levels`} help="Allowed reasoning levels. Each model displays its best allowed level." active={sel.effortsOff.join(",") !== "none"} open={open === "eff"} onToggle={() => toggle("eff")} onClear={() => patch({ effortsOff: ["none"] })}>
            <div className="oa-pchips">{efforts.map((e) => <button key={e} type="button" aria-pressed={!sel.effortsOff.includes(e)} onClick={() => sel.toggleEffort(e)}>{e === "none" ? "None" : levelName(e)}</button>)}</div>
          </FilterRow>
          <div className="oa-prow2">
            <span className="oa-pl">Show</span>
            <Seg label="Levels shown" value={sel.levels} options={[["best", "Best level"], ["all", "Every level"]]} onChange={(v) => patch({ levels: v })} />
          </div>
          <FilterRow label="Weights" value={{ all: "All", open: "Open only", closed: "Closed only" }[sel.weights]} help="Open weights can be downloaded and self-hosted." active={sel.weights !== "all"} open={open === "wts"} onToggle={() => toggle("wts")} onClear={() => patch({ weights: "all" })}>
            <Seg label="Weights" value={sel.weights} options={[["all", "All"], ["open", "Open"], ["closed", "Closed"]]} onChange={(w) => patch({ weights: w })} />
          </FilterRow>
          <FilterRow label="Coverage" value={sel.cov > 1 ? `${sel.cov}+ of ${catalog.indexSize}` : "Any"} help={`Hide models measured on fewer than this many of the ${catalog.indexSize} Open Index benchmarks.`} active={sel.cov > 1} open={open === "cov"} onToggle={() => toggle("cov")} onClear={() => patch({ cov: 1 })}>
            <Seg label="Minimum coverage" value={sel.cov} options={[1, Math.ceil(catalog.indexSize / 2), catalog.indexSize - 2, catalog.indexSize - 1, catalog.indexSize].filter((n, i, a) => a.indexOf(n) === i).map((n) => [n, n === 1 ? "Any" : `${n}+`])} onChange={(n) => patch({ cov: n })} />
          </FilterRow>
        </section>

        <section className="oa-pblk">
          <div className="oa-qline" role="group" aria-label="Quick select">
            <button type="button" aria-pressed={allModels} title={`All ${catalog.models.length} models`} onClick={() => sel.set(tickOnly(sel, catalog.models, null))}>All</button>
            {PRESETS.map((p) => <button key={p.id} type="button" aria-pressed={sel.preset === p.id} title={p.description} onClick={() => applyPreset(p.id)}>{p.name}</button>)}
            <button type="button" className="oa-qsave" onClick={save} title="Save selected models in this browser">Save</button>
          </div>
          {savedNote && <p className="oa-pnote">Nothing saved yet. Select models first, then click Save.</p>}
        </section>

        <section className="oa-pblk">
          <h4>Models <small><b>{sel.shown.length}</b> of {catalog.models.length}{hidden ? ` · ${hidden} filtered out` : ""}</small></h4>
          <div className="oa-plist">
            {shown.map((m) => {
              const st = stateOf(m);
              return (
                <div key={m.id} className="oa-pgroup">
                  <button type="button" role="checkbox" aria-checked={st === "mixed" ? "mixed" : st === "on"} className="oa-pmodel" data-state={st} onClick={() => sel.setModels([m], st !== "on")}>
                    <Box state={st} color={labColor(m.labId)} />
                    <LabLogo lab={m.labId} name={labName.get(m.labId)} size={15} />
                    <span>{m.name}</span>
                    <small>{labName.get(m.labId) ?? m.labId}{recent(m) ? "" : " · older"}</small>
                  </button>
                  {m.efforts.length > 1 && m.efforts.map((e) => {
                    const on = sel.ticked(m) && sel.effortOn(m.id, e);
                    return (
                      <button key={e} type="button" role="checkbox" aria-checked={on} className="oa-pmodel" data-level="1" data-state={on ? "on" : "off"} onClick={() => sel.toggleVariant(m.id, e)}>
                        <Box state={on ? "on" : "off"} color={labColor(m.labId)} />
                        <span>{levelName(e)}</span>
                      </button>
                    );
                  })}
                </div>
              );
            })}
            {!shown.length && <p className="oa-pnote">{q ? `No models match "${query}".` : "All models are hidden by filters."}</p>}
          </div>
        </section>
      </div>
      <div className="oa-pfoot">
        <button type="button" onClick={() => sel.setModels(shown, false)} disabled={!shown.length}>{q ? "Clear matches" : "Clear"}</button>
        <button type="button" onClick={() => sel.setModels(shown, true)} disabled={!shown.length}>{q ? `Select ${shown.length}` : "Select all"}</button>
        <button type="button" onClick={sel.reset} disabled={sel.isDefault}><IconRotate size={13} stroke={1.8} aria-hidden="true" />Reset</button>
      </div>
    </div>
  );
}

export function ModelsButton({ align = "right", onOpen }: { align?: "left" | "right"; onOpen?: () => void }) {
  const sel = useSelection();
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState({ maxHeight: 560, above: false });
  const close = useCallback(() => setOpen(false), []);
  const root = useRef<HTMLDivElement>(null), btn = useRef<HTMLButtonElement>(null);
  const toggle = () => {
    if (open) { setOpen(false); return; }
    const r = btn.current!.getBoundingClientRect(), header = 64;
    const below = window.innerHeight - r.bottom - 18, over = r.top - header - 18;
    const above = below < 420 && over > below;
    setPlace({ maxHeight: Math.max(280, Math.min(640, above ? over : below)), above });
    onOpen?.();
    setOpen(true);
  };
  return (
    <div ref={root} className="oa-pwrap">
      <button ref={btn} type="button" className="oa-pbtn" aria-expanded={open} aria-haspopup="dialog" onClick={toggle} title="Choose the models in every chart">
        <span>Models <b>{sel.shownCount}</b></span>
        <IconSelector size={14} stroke={1.7} aria-hidden="true" />
      </button>
      {open && <PickerPanel onClose={close} within={root} maxHeight={place.maxHeight} above={place.above} align={align} />}
    </div>
  );
}
