import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Lightbulb, Check, SkipForward, Eye, MoveHorizontal } from "lucide-react";
import Diagram from "./Diagram.jsx";
import { Btn, Seg, Popover } from "./parts.jsx";
import { useKept } from "./view.js";
import { pseudoAn } from "./common.jsx";
import { EXPLORER, explorerById, explorerChain } from "../lib/library.js";
import { classifySelection, selectionAtoms, selectionSegments, unitText, condensedOf, classifyType, reconstruct, graphKey, libraryName } from "../lib/repeat.js";
import { parse } from "../lib/chem.js";
import { ADDITION } from "../lib/addition.js";
import { CONDENSATION } from "../lib/condensation.js";

// REPEATING UNIT EXPLORER.  Four activities; every answer is checked against the STRUCTURE (connectivity and periodicity of the chain), never against a stored picture:
//   mark the repeating unit with two draggable brackets | monomer -> polymer | polymer -> monomer | identify the polymerisation type.
const ACTS = [{ id: "mark", label: "Mark the repeating unit" }, { id: "m2p", label: "Monomer → Polymer" }, { id: "p2m", label: "Polymer → Monomer" }, { id: "type", label: "Identify the type" }];
const LEVELS = [{ id: "foundation", label: "Level 1" }, { id: "intermediate", label: "Level 2" }, { id: "advanced", label: "Level 3" }];
const poolOf = (level) => { const upto = ["foundation", "intermediate", "advanced"].indexOf(level); return EXPLORER.filter((p) => ["foundation", "intermediate", "advanced"].indexOf(p.level) <= upto && (level === "advanced" ? p.level === "advanced" || p.kind === "addition" : true)); };
const levelPool = (level) => EXPLORER.filter((p) => p.level === level); void poolOf;
const STATUS = { correct: ["ok", "A complete repeating unit"], smallest: ["ok", "Smallest repeating pattern"], conventional: ["ok", "Conventional repeating unit"], multiple: ["warn", "More than one unit"], incomplete: ["warn", "Incomplete unit"], empty: ["warn", "Empty selection"], short: ["warn", "Chain too short"], invalid: ["warn", "Outside the chain"] };
const monoGraphs = new Map(); const monoG = (smiles) => { if (!monoGraphs.has(smiles)) monoGraphs.set(smiles, parse(smiles)); return monoGraphs.get(smiles); };
const keyOf = (smiles) => graphKey(monoG(smiles));
const shuffle = (arr, seed) => { const a = [...arr]; let s = seed * 9301 + 49297; for (let i = a.length - 1; i > 0; i -= 1) { s = (s * 9301 + 49297) % 233280; const j = Math.floor((s / 233280) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const MonoCard = ({ smiles, name, on, onClick, testId }) => { const g = monoG(smiles); const first = g.atoms.find((a) => a.el !== "H")?.id; return (
  <button type="button" className={"ps-optcard" + (on ? " is-on" : "")} aria-pressed={on} onClick={onClick} data-testid={testId}><Diagram graph={g} an={pseudoAn(g, first)} style="skeletal" testId={`${testId}-pic`} title={name} /><span>{name}</span></button>); };

export default function RepeatTab({ ctx }) {
  const { store } = ctx;
  const [act, setAct] = useKept(store, "rep.act", "mark"); const [level, setLevel] = useKept(store, "rep.level", "foundation"); const [ix, setIx] = useKept(store, "rep.ix", 0);
  const [style, setStyle] = useKept(store, "rep.style", "skeletal"); const [br, setBr] = useKept(store, "rep.br", null); const [res, setRes] = useState(null); const [sel, setSel] = useState([]); const [hint, setHint] = useState(0); const [reveal, setReveal] = useState(false); const [tried, setTried] = useState({ n: 0, ok: 0 }); const [info, setInfo] = useState(false);
  const pool = levelPool(level); const P = pool[ix % pool.length]; const C = explorerChain(P.id); const an = C.an; const g = C.graph;
  const cuts = an.bridges.length; const def = { conv: P.conv, phase: P.phase ?? null };
  const startBr = useMemo(() => { const mid = Math.max(1, Math.floor(cuts / 2) - 1); return { a: Math.max(0, mid - 1), b: Math.min(cuts - 1, mid + 1) }; }, [cuts]);
  const cur = br && br.id === P.id ? br : { id: P.id, ...startBr };
  const reset = () => { setRes(null); setSel([]); setHint(0); setReveal(false); setBr(null); };
  useEffect(() => { reset(); }, [act, level, ix]); // eslint-disable-line react-hooks/exhaustive-deps
  const base = (prev) => (prev && prev.id === P.id ? prev : { id: P.id, ...startBr });
  const moveBr = (which, k) => { setBr((prev) => { const c = base(prev); const a = which === "L" ? Math.max(0, Math.min(k, c.b - 1)) : c.a; const b = which === "R" ? Math.min(cuts - 1, Math.max(k, c.a + 1)) : c.b; return { id: P.id, a, b }; }); setRes(null); };
  const slide = (d) => { setBr((prev) => { const c = base(prev); const L = c.b - c.a; const a = Math.max(0, Math.min(cuts - 1 - L, c.a + d)); return { id: P.id, a, b: a + L }; }); setRes(null); };
  const checkMark = () => { const r = classifySelection(g, an, cur.a, cur.b, def); setRes(r); setTried((t) => ({ n: t.n + 1, ok: t.ok + (r.accepted ? 1 : 0) })); };
  const showAnswer = () => { const p0 = an.period ?? 1; const ph = (((P.phase ?? 0) % p0) + p0) % p0; const a = Math.min(cuts - 1 - P.conv, ph === 0 ? p0 : ph); setBr({ id: P.id, a, b: a + P.conv }); setRes(classifySelection(g, an, a, a + P.conv, def)); setReveal(true); };
  // ---- the other three activities ---------------------------------------------------------------------------------------------------------------------------------------
  const rec = useMemo(() => reconstruct(g, an), [g, an]); const type = useMemo(() => classifyType(g, an), [g, an]);
  const optsM2P = useMemo(() => { const others = pool.length >= 4 ? pool.filter((p) => p.id !== P.id) : EXPLORER.filter((p) => p.id !== P.id && p.kind === P.kind); return shuffle([P, ...shuffle(others, ix + 3).slice(0, 3)], ix + 1); }, [P, ix, level]); // eslint-disable-line react-hooks/exhaustive-deps
  const optsP2M = useMemo(() => { const correct = rec.monomers.map((m) => ({ smiles: m.smiles ?? null, key: graphKey(m.graph), graph: m.graph, name: m.name })); const lib = P.kind === "addition" ? ADDITION : CONDENSATION; const dis = shuffle(lib.filter((m) => !correct.some((c) => c.key === keyOf(m.smiles))), ix + 5).slice(0, P.kind === "addition" ? 3 : 4).map((m) => ({ key: keyOf(m.smiles), smiles: m.smiles, name: m.name })); return shuffle([...correct.map((c) => ({ key: c.key, smiles: null, graph: c.graph, name: c.name ?? "monomer" })), ...dis], ix + 2); }, [rec, P, ix]);
  const toggleSel = (k) => { setSel((s) => (s.includes(k) ? s.filter((x) => x !== k) : P.kind === "addition" || act === "m2p" || act === "type" ? [k] : [...s, k])); setRes(null); };
  const checkChoice = () => {
    if (!sel.length) { setRes({ correct: false, messages: ["Choose an answer first, then press Check."] }); return; }
    let r;
    if (act === "m2p") { const ok = sel[0] === P.id; const chosen = explorerById(sel[0]); r = ok ? { correct: true, messages: [`Correct: ${P.name} is made from ${P.monomers.join(" and ")}.`, P.kind === "addition" ? "The C=C double bond of each monomer opens and becomes part of the single-bond backbone; no atom is lost." : `The monomers join through ${P.linkage} links and ${P.small} is released each time.`] } : { correct: false, messages: [`That chain is ${chosen.name}, made from ${chosen.monomers.join(" and ")}.`, `Compare the backbone and the side groups with those of ${P.monomers.join(" and ")}.`] }; }
    else if (act === "p2m") { const want = new Set(optsP2M.filter((o) => rec.monomers.some((m) => graphKey(m.graph) === o.key)).map((o) => o.key)); const got = new Set(sel); const ok = want.size === got.size && [...want].every((k) => got.has(k)); const missing = [...want].filter((k) => !got.has(k)).length; const extra = [...got].filter((k) => !want.has(k)).length;
      r = ok ? { correct: true, messages: ["Correct.", ...rec.steps] } : { correct: false, messages: [extra ? "One of your choices is not a monomer of this chain." : "", missing ? "A monomer is still missing: a condensation polymer here comes from two different monomers." : "", ...(rec.type === "addition" ? ["Hint: turn the backbone C–C single bond of one unit back into C=C."] : ["Hint: cut each ester / amide link and restore –OH on the acid side and –H on the alcohol / amine side."])].filter(Boolean) }; }
    else { const ok = sel[0] === type.type; r = ok ? { correct: true, messages: [type.why, type.type === "condensation" ? `Each link releases ${type.small}.` : "No small molecule is lost.", type.note] } : { correct: false, messages: [type.type === "addition" ? "Look at the backbone: it is only carbon atoms joined by single bonds and there is no ester or amide link." : "Look for an ester or amide link, –C(=O)–O– or –C(=O)–NH–, inside the backbone."] }; }
    setRes(r); setTried((t) => ({ n: t.n + 1, ok: t.ok + (r.correct ? 1 : 0) })); setReveal(r.correct);
  };
  const next = () => setIx((i) => (i + 1) % pool.length);
  const brackets = act === "mark" ? [{ id: "L", cut: cur.a, side: "L", label: "Left bracket: drag along the chain", colour: "#0f766e" }, { id: "R", cut: cur.b, side: "R", sub: "n", label: "Right bracket: drag along the chain", colour: "#0f766e" }] : [];
  const tint = useMemo(() => { if (act !== "mark") return null; const m = new Map(); for (const id of selectionAtoms(an, cur.a, cur.b)) m.set(id, "#5eead4"); return m; }, [act, an, cur.a, cur.b]);
  const segs = act === "mark" ? selectionSegments(an, cur.a, cur.b) : [];
  const status = res && act === "mark" ? STATUS[res.status] ?? ["warn", res.status] : null;
  const mark = act === "mark";
  useEffect(() => { ctx.test.repeat = { act, setAct, level, setLevel, ix, setIx, P: () => P, br: () => cur, moveBr, slide, check: checkMark, checkChoice, res: () => res, sel: () => sel, toggleSel, hint: () => hint, setHint, tried: () => tried, next, showAnswer, an: () => an, graph: () => g, rec: () => rec, type: () => type, optsM2P: () => optsM2P, optsP2M: () => optsP2M, cuts: () => cuts, setStyle }; });
  return (
    <div className="ps-tabbody" data-testid="tab-repeat">
      <div className="ps-toolbar" data-testid="toolbar-repeat">
        <Seg value={act} onChange={setAct} label="Activity" testId="rep-act" options={ACTS} />
        <Seg value={level} onChange={setLevel} label="Level" testId="rep-level" options={LEVELS} />
        <span className="ps-spacer" />
        <Btn icon={ChevronRight} onClick={next} testId="rep-next" label="Next polymer" className="ps-big44">Next polymer</Btn>
        {ctx.optionsBtn && null}
      </div>
      <main className="ps-main ps-rmain" data-testid="ps-main">
        <section className="ps-rcol" aria-label="Task">
          <h3 className="ps-rtitle" data-testid="rep-title">{mark ? "Mark one repeating unit" : act === "m2p" ? "Which polymer do these monomers make?" : act === "p2m" ? "Which monomer(s) made this polymer?" : "Is this an addition or a condensation polymer?"}</h3>
          <p className="ps-small">{mark ? "Drag the two brackets (or use the arrow buttons) so that the part between them is the unit that repeats. Press Check." : act === "p2m" ? "Choose every monomer that this chain is made from." : act === "m2p" ? "Choose the chain these monomers make." : "Decide from the structure of the backbone."}</p>
          {act === "m2p" && <div className="ps-monos" data-testid="rep-monos">{P.monomers.map((n) => { const m = [...ADDITION, ...CONDENSATION].find((x) => x.name.startsWith(n.replace(/ \(.*/, "")) || n.startsWith(x.name.replace(/ \(.*/, ""))); return m ? <div key={n} className="ps-optcard is-static"><Diagram graph={monoG(m.smiles)} an={pseudoAn(monoG(m.smiles), monoG(m.smiles).atoms.find((a) => a.el !== "H").id)} style="skeletal" testId="rep-mono" title={n} /><span>{n}</span></div> : <span key={n}>{n}</span>; })}</div>}
          {act !== "m2p" && (
            <div className="ps-rchain" data-testid="rep-chain">
              <Diagram graph={g} an={an} style={style} brackets={brackets} tint={tint} onBracketDrag={mark ? moveBr : null} testId="rep-diagram" title={`Chain of ${P.name}`} />
            </div>)}
          {act === "m2p" && <div className="ps-optgrid" data-testid="rep-options">{optsM2P.map((o, i) => { const c = explorerChain(o.id); return (<button key={o.id} type="button" className={"ps-optcard" + (sel[0] === o.id ? " is-on" : "")} aria-pressed={sel[0] === o.id} onClick={() => toggleSel(o.id)} data-testid={`opt-${o.id}`}><Diagram graph={c.graph} an={c.an} style="skeletal" testId={`opt-pic-${o.id}`} title={`Polymer ${"ABCD"[i]}`} /><span>{"ABCD"[i]}</span></button>); })}</div>}
          {act === "p2m" && <div className="ps-optgrid" data-testid="rep-options">{optsP2M.map((o, i) => <MonoCard key={`${o.key}${i}`} smiles={o.smiles ?? "C"} name={o.name} on={sel.includes(o.key)} onClick={() => toggleSel(o.key)} testId={`opt-m${i}`} />)}</div>}
          {act === "type" && <div className="ps-typebtns" role="radiogroup" aria-label="Polymerisation type">{["addition", "condensation"].map((t) => <button key={t} type="button" role="radio" aria-checked={sel[0] === t} className={"ps-bigopt" + (sel[0] === t ? " is-on" : "")} onClick={() => toggleSel(t)} data-testid={`type-${t}`}>{t === "addition" ? "Addition polymer" : "Condensation polymer"}</button>)}</div>}
        </section>
        <aside className="ps-rside" aria-label="Controls and feedback">
          {mark && (<div className="ps-bracketctl" data-testid="bracket-controls">
            <div className="ps-brow"><span className="ps-steplabel">Left bracket</span><Btn icon={ChevronLeft} onClick={() => moveBr("L", cur.a - 1)} testId="bl-minus" label="Move the left bracket one bond left" className="ps-big44 ps-icononly" /><Btn icon={ChevronRight} onClick={() => moveBr("L", cur.a + 1)} testId="bl-plus" label="Move the left bracket one bond right" className="ps-big44 ps-icononly" /></div>
            <div className="ps-brow"><span className="ps-steplabel">Right bracket</span><Btn icon={ChevronLeft} onClick={() => moveBr("R", cur.b - 1)} testId="br-minus" label="Move the right bracket one bond left" className="ps-big44 ps-icononly" /><Btn icon={ChevronRight} onClick={() => moveBr("R", cur.b + 1)} testId="br-plus" label="Move the right bracket one bond right" className="ps-big44 ps-icononly" /></div>
            <div className="ps-brow"><span className="ps-steplabel">Slide both</span><Btn icon={MoveHorizontal} onClick={() => slide(-1)} testId="slide-minus" label="Slide the selection left" className="ps-big44">Left</Btn><Btn icon={MoveHorizontal} onClick={() => slide(1)} testId="slide-plus" label="Slide the selection right" className="ps-big44">Right</Btn></div>
            <p className="ps-small" data-testid="sel-text">Between the brackets: <b>{segs.length ? `[–${segs.map((s) => segText(g, s)).join("–")}–]ₙ` : "nothing"}</b> · {cur.b - cur.a} backbone position{cur.b - cur.a === 1 ? "" : "s"}</p>
            <Seg value={style} onChange={setStyle} label="Drawing" testId="rep-style" options={[{ id: "skeletal", label: "Skeletal" }, { id: "displayed", label: "Displayed" }]} /></div>)}
          <div className="ps-rbtns">
            <Btn icon={Check} onClick={mark ? checkMark : checkChoice} testId="rep-check" className="ps-big44 ps-primary" label="Check my answer">Check</Btn>
            <Btn icon={Lightbulb} onClick={() => setHint((h) => Math.min(3, h + 1))} testId="rep-hint" className="ps-big44" label="Show a hint">Hint</Btn>
            <Btn icon={Eye} onClick={mark ? showAnswer : () => setReveal(true)} testId="rep-reveal" className="ps-big44" label="Show the answer">Show answer</Btn>
            <Btn icon={SkipForward} onClick={next} testId="rep-next2" className="ps-big44" label="Next polymer">Next</Btn></div>
          {hint > 0 && <ul className="ps-hints" data-testid="rep-hints">
            {mark ? [`The chain is built from a pattern that repeats every ${an.period ?? "?"} backbone position${an.period === 1 ? "" : "s"}.`, `The conventional unit (the one made from the monomer) has ${P.conv} backbone positions.`, "Count backbone atoms only; side groups belong to the backbone atom they hang from."].slice(0, hint).map((t) => <li key={t}>{t}</li>)
              : act === "type" ? ["Look only at the backbone atoms.", "An –O– or –NH– between carbons next to C=O is an ester or amide link.", "No such link and only C–C single bonds means addition."].slice(0, hint).map((t) => <li key={t}>{t}</li>)
                : act === "p2m" ? (rec.steps ?? []).slice(0, hint).map((t) => <li key={t}>{t}</li>) : [`The monomers are ${P.monomers.join(" and ")}.`].map((t) => <li key={t}>{t}</li>)}</ul>}
          <div className={"ps-feedback" + (res ? (res.accepted || res.correct ? " is-ok" : " is-warn") : "")} role="status" aria-live="polite" data-testid="rep-feedback">
            {status && <b className="ps-status" data-status={res.status} data-testid="rep-status">{status[1]}</b>}
            {res ? <ul>{res.messages.filter(Boolean).map((m) => <li key={m}>{m}</li>)}</ul> : <p className="ps-small">Your feedback appears here after you press Check.</p>}
            {mark && res?.accepted && <p className="ps-unitline" data-testid="unit-text">{unitText(g, segs)}</p>}
            {reveal && act === "p2m" && <p data-testid="rep-answer">Monomer{rec.monomers.length > 1 ? "s" : ""}: {rec.monomers.map((m) => m.name ?? libraryName(m.graph) ?? "monomer").join(" and ")}</p>}
            {reveal && act === "m2p" && <p data-testid="rep-answer">Polymer: {P.name} · repeat unit {P.unit}</p>}
            {reveal && act === "type" && <p data-testid="rep-answer">{type.type === "condensation" ? "Condensation" : "Addition"} polymer.</p>}
          </div>
          <p className="ps-small" data-testid="rep-score">Tried {tried.n} · correct {tried.ok}</p>
          <p className="ps-small">{P.name} · {condensedOf(g, an)}</p>
        </aside>
      </main>
    </div>);
}
import { segText } from "../lib/repeat.js";
