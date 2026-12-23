import { useMemo, useState } from "react";
import { Eye, Plus, Search, ChevronDown, ChevronRight, Loader2 } from "lucide-react";
import { KINDS, groupByTopic, countsByCode, itemsForCode, itemsForCurriculum } from "../../lib/planner/bank.js";
import { SYLLABI, SYLLABUS, searchCodes } from "../../lib/planner/syllabus.js";
import { KIND_STYLE } from "./kinds.js";

export const DRAG_ITEM = "text/elab-bank-item";

function Row({ item, onAdd, onPreview, checked, onCheck }) {
  return (
    <div draggable onDragStart={(e) => { e.dataTransfer.setData(DRAG_ITEM, item.id); e.dataTransfer.effectAllowed = "copy"; }}
      className="flex items-center gap-2 border-t border-[var(--color-line)] bg-[var(--color-paper-raised)] px-3 py-2" data-testid="bank-item" data-kind={item.kind}>
      {onCheck && <button type="button" role="checkbox" aria-checked={!!checked} aria-label={`Select ${item.title}`} data-testid="bank-check" onClick={() => onCheck(item)} className="flex h-11 w-11 shrink-0 items-center justify-center"><span className={`flex h-5 w-5 items-center justify-center rounded border text-xs font-bold ${checked ? "border-[#1d5fd0] bg-[#1d5fd0] text-white" : "border-[var(--color-line)] bg-[var(--color-paper)]"}`}>{checked ? "✓" : ""}</span></button>}
      <span className="rounded px-1.5 py-0.5 text-[10px] font-bold uppercase text-white" style={{ background: KIND_STYLE[item.kind] }}>{item.kind === "Sims" ? "Sim" : item.kind.replace(/s$/, "")}</span>
      <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-[var(--color-ink)]">{item.title}</p>{item.sub && <p className="truncate text-xs text-[var(--color-ink-faint)]">{item.sub}</p>}</div>
      <button type="button" onClick={() => onPreview(item)} aria-label={`Preview ${item.title}`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[var(--color-line)] text-[var(--color-ink-soft)] hover:border-[var(--color-ink)]"><Eye size={17} /></button>
      <button type="button" onClick={() => onAdd(item)} aria-label={`Add ${item.title} to lesson`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#2647C4] text-white"><Plus size={18} /></button>
    </div>
  );
}

/** The teacher's bank. By topic (default): groups headed by the topic title. By syllabus: the Structure/Reactivity tree with codes. */
export default function ResourceBank({ items: allItems, loading, topicCode, selected = null, curriculumId = null, onAdd, onAddMany, onPreview }) {
  const items = useMemo(() => itemsForCurriculum(allItems, curriculumId), [allItems, curriculumId]);
  const [view, setView] = useState("topic"); const [kind, setKind] = useState("All"); const [query, setQuery] = useState("");
  const [onlyMine, setOnlyMine] = useState(true); const [picked, setPicked] = useState({});
  const [sylPick, setSyl] = useState(SYLLABUS.id); const syl = curriculumId ?? sylPick; const [open, setOpen] = useState({}); const [pick, setPick] = useState(null);
  const syllabus = SYLLABI.find((s) => s.id === syl) ?? SYLLABUS;
  const codes = useMemo(() => searchCodes(query, syllabus), [query, syllabus]);
  const hasPick = !!selected?.length; const filterBy = hasPick && onlyMine ? selected : null;
  const groups = useMemo(() => groupByTopic(items, { kind, query, codes, first: topicCode, selected: filterBy }), [items, kind, query, codes, topicCode, filterBy]);
  const pickedItems = Object.values(picked); const check = (it) => setPicked((p) => { const n = { ...p }; if (n[it.id]) delete n[it.id]; else n[it.id] = it; return n; });
  const addPicked = () => { onAddMany?.(pickedItems); setPicked({}); };
  const shownCount = groups.reduce((n, g) => n + g.items.length, 0);
  const counts = useMemo(() => countsByCode(items, { kind }), [items, kind]);
  const searching = !!query.trim() || kind !== "All";
  const isOpen = (key) => open[key] ?? (key === topicCode || searching || (!!filterBy && groups.length <= 4));
  const toggle = (key) => setOpen((o) => ({ ...o, [key]: !isOpen(key) }));
  const seg = (id, label) => <button type="button" onClick={() => setView(id)} aria-pressed={view === id} className={`min-h-[44px] px-4 text-sm font-semibold ${view === id ? "bg-[var(--color-indigo-soft,#eaf1ff)] text-[#1d5fd0]" : "text-[var(--color-ink-soft)]"}`}>{label}</button>;

  return (
    <aside className="flex flex-col gap-2.5" data-testid="bank" aria-label="Resource bank">
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex overflow-hidden rounded-lg border border-[var(--color-line)]" role="group" aria-label="Browse by">{seg("topic", "By topic")}{seg("syllabus", "By syllabus")}</div>
        {view === "syllabus" && !curriculumId && <select aria-label="Syllabus" value={syl} onChange={(e) => setSyl(e.target.value)} className="elab-ui-field elab-ui-filter min-h-[44px] rounded-lg border border-[var(--color-line)] bg-[var(--color-paper)] px-2 text-sm">{SYLLABI.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select>}
      </div>
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Type">
        {["All", ...KINDS].map((k) => <button key={k} type="button" role="tab" aria-selected={kind === k} onClick={() => setKind(k)} className={`min-h-[44px] rounded-lg border px-3 text-sm font-semibold ${kind === k ? "border-[#1d5fd0] bg-[#eaf1ff] text-[#1d5fd0]" : "border-[var(--color-line)] text-[var(--color-ink-soft)]"}`}>{k}</button>)}
      </div>
      <label className="flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--color-line)] bg-[var(--color-paper)] px-3">
        <Search size={16} className="text-[var(--color-ink-faint)]" />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search topic, title or code (e.g. R3.1)" aria-label="Search the bank" className="w-full bg-transparent text-sm outline-none" />
      </label>

      {hasPick && (
        <label className="flex min-h-[44px] items-center gap-2 rounded-lg bg-[#eaf6f1] px-3 text-sm text-[#085041]" data-testid="only-mine">
          <input type="checkbox" checked={onlyMine} onChange={(e) => setOnlyMine(e.target.checked)} className="h-5 w-5" /> Only my topics<span className="ml-auto text-xs font-semibold">{onlyMine ? `${shownCount} found` : "showing everything"}</span>
        </label>)}

      {loading && <p className="flex items-center gap-2 text-sm text-[var(--color-ink-faint)]"><Loader2 size={14} className="animate-spin" /> Loading the bank…</p>}

      {view === "topic" ? (
        <div className="flex flex-col gap-2" data-testid="bank-topics">
          {!loading && groups.length === 0 && <p className="rounded-lg border border-dashed border-[var(--color-line)] p-4 text-sm text-[var(--color-ink-faint)]">{items.length === 0 ? "Nothing in the bank yet. Slides, worksheets and labs appear here once they are added in the admin console." : "Nothing matches. Try another type or clear the search."}</p>}
          {groups.map((g) => (
            <section key={g.key} className="overflow-hidden rounded-xl border border-[var(--color-line)]" data-testid="bank-group" data-code={g.code ?? ""}>
              <button type="button" onClick={() => toggle(g.key)} aria-expanded={isOpen(g.key)} className="flex min-h-[44px] w-full items-center gap-2 bg-[var(--color-paper)] px-3 text-left">
                {isOpen(g.key) ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                <span className="font-bold text-[var(--color-ink)]">{g.title}</span>
                {g.code && <span className="rounded-md bg-[#e0ecff] px-1.5 py-0.5 text-[11px] font-bold text-[#0c447c]">{g.code}</span>}
                {g.code === topicCode && <span className="rounded-md bg-[#d8f2e4] px-1.5 py-0.5 text-[11px] font-bold text-[#085041]">This lesson</span>}
                <span className="ml-auto text-xs font-semibold text-[var(--color-ink-faint)]">{g.items.length} resource{g.items.length === 1 ? "" : "s"}</span>
              </button>
              {isOpen(g.key) && g.items.map((it) => <Row key={it.id} item={it} onAdd={onAdd} onPreview={onPreview} checked={!!picked[it.id]} onCheck={onAddMany ? check : null} />)}
            </section>))}
        </div>
      ) : (
        <div className="flex flex-col gap-1" data-testid="bank-syllabus">
          {syllabus.sections.map((s) => (
            <div key={s.label}>
              <p className="mt-2 text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--color-ink-faint)]">{s.label}</p>
              {s.units.map((u) => {
                const subs = u.subtopics.filter((st) => !codes || codes.includes(st.code)); if (codes && subs.length === 0) return null;
                const uOpen = open["u" + u.code] ?? (!!codes || (topicCode && topicCode.startsWith(u.code + ".")));
                return (
                  <div key={u.code}>
                    <button type="button" onClick={() => setOpen((o) => ({ ...o, ["u" + u.code]: !uOpen }))} aria-expanded={uOpen} className="flex min-h-[44px] w-full items-center gap-2 rounded-lg px-2 text-left hover:bg-black/5">
                      {uOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}<span className="text-sm font-bold text-[var(--color-ink)]">{u.code} {u.title}</span>
                      <span className="ml-auto text-xs text-[var(--color-ink-faint)]">{counts[u.code] ?? 0}</span>
                    </button>
                    {uOpen && subs.map((st) => { const here = itemsForCode(items, st.code, { kind }); const sel = pick === st.code || (!!codes && codes.length === 1);
                      return (
                        <div key={st.code} className="ml-5">
                          <button type="button" onClick={() => setPick(pick === st.code ? null : st.code)} aria-expanded={sel} data-testid="syl-sub" className={`flex min-h-[44px] w-full items-center gap-2 rounded-lg px-2 text-left text-sm ${sel ? "bg-[#eaf1ff] font-bold text-[#1d5fd0]" : "text-[var(--color-ink)] hover:bg-black/5"}`}>
                            <span className="font-semibold">{st.code}</span><span className="truncate">{st.title}</span><span className="ml-auto text-xs text-[var(--color-ink-faint)]">{counts[st.code] ?? 0}</span>
                          </button>
                          {sel && <div className="mb-1 overflow-hidden rounded-xl border border-[var(--color-line)]">{here.length ? here.map((it) => <Row key={it.id} item={it} onAdd={onAdd} onPreview={onPreview} />) : <p className="px-3 py-2 text-xs text-[var(--color-ink-faint)]">Nothing here yet.</p>}</div>}
                        </div>); })}
                  </div>); })}
            </div>))}
        </div>
      )}
      {pickedItems.length > 0 && (
        <div className="sticky bottom-2 z-10 flex items-center gap-2 rounded-xl bg-[#14335f] p-2 pl-4 text-white shadow-lg" data-testid="add-selected-bar">
          <span className="text-sm font-semibold">{pickedItems.length} selected</span>
          <button type="button" onClick={() => setPicked({})} className="ml-auto min-h-[44px] px-3 text-sm underline">Clear</button>
          <button type="button" onClick={addPicked} data-testid="add-selected" className="min-h-[44px] rounded-lg bg-white px-4 text-sm font-bold text-[#14335f]">Add {pickedItems.length} to lesson</button>
        </div>)}
    </aside>
  );
}
