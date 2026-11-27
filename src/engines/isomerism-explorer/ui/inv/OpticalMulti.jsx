import { useMemo, useState } from "react";
import { EXAMPLES } from "../../data/examples.js";
import { chiralitySummary, descriptor, enumerateStereo, mirrorCoords, stereoVerdict, variant } from "../../lib/optical.js";
import { parseSmiles } from "../../lib/smiles.js";
import { rsLabel, stereocentres } from "../../lib/stereo.js";
import { Btn, Seg } from "../parts.jsx";
import CompareTable from "../CompareTable.jsx";
import PairLab from "./PairLab.jsx";

// SEVERAL STEREOCENTRES.  Pick a compound; every stereoisomer is generated from its graph (2^n is only an UPPER limit: the actual count is found by comparing stereo identities).
// Molecule 1 and molecule 2 each have a per-centre configuration selector: changing a centre is a CHANGE OF CONFIGURATION (a different stereoisomer), not a rotation.
// The relationship (identical / enantiomers / diastereomers) comes from connectivity + configuration + symmetry, never from a failed overlay.
const FAMILIES = [{ id: "2,3-dichlorobutane-A", label: "2,3-Dichlorobutane" }, { id: "tartaric-A", label: "Tartaric acid" }, { id: "aldopentose", label: "Open-chain aldopentose (3 centres)" }];
const REL = { identical: "identical (the same stereoisomer)", enantiomers: "enantiomers (non-superimposable mirror images)", diastereomers: "diastereomers (stereoisomers that are not mirror images)", constitutional: "not stereoisomers (different connectivity)" };
const nOf = (id) => stereocentres(parseSmiles(EXAMPLES[id].smi).graph).length; const allOf = (id) => new Set(Array.from({ length: nOf(id) }, (_, i) => i));
export default function OpticalMulti({ ctx }) {
  const [fid, setFid] = useState(FAMILIES[0].id); const entry = EXAMPLES[fid]; const smi = entry.smi; const fam = useMemo(() => enumerateStereo(smi), [smi]); const n = fam.n;
  const [f1, setF1] = useState(() => new Set()); const [f2, setF2] = useState(() => allOf(FAMILIES[0].id)); const [mode, setMode] = useState("choose");
  const m1 = useMemo(() => ({ ...variant(smi, f1), entry }), [smi, f1, entry]); const m2raw = useMemo(() => ({ ...variant(smi, f2), entry }), [smi, f2, entry]);
  const a = useMemo(() => ({ model: m1 }), [m1]); const b = useMemo(() => (mode === "mirror" ? { model: m1, mirror: true } : { model: m2raw }), [mode, m1, m2raw]);
  const pick = (setF, cur, i) => setF(new Set(cur.has(i) ? [...cur].filter((x) => x !== i) : [...cur, i]));
  const cents = stereocentres(m1.graph); const lab1 = cents.map((c) => rsLabel(m1.graph, m1.coords, c)); const lab2 = cents.map((c) => rsLabel(m2raw.graph, m2raw.coords, c));
  const locants = cents.map((c) => entry.loc?.[m1.graph.atoms.filter((x) => x.el !== "H").findIndex((x) => x.id === c)]);
  const shown = mode === "mirror" ? stereoVerdict(m1.graph, m1.coords, m1.graph, mirrorCoords(m1.coords)).relation : stereoVerdict(m1.graph, m1.coords, m2raw.graph, m2raw.coords).relation; const chir1 = chiralitySummary(m1.graph, m1.coords).chirality;
  const sel = (set, setF, who) => (<span className="iso-centresel" role="group" aria-label={`Configuration of each stereocentre of ${who}`}>{cents.map((c, i) => { const l = rsLabel((who === "molecule 1" ? m1 : m2raw).graph, (who === "molecule 1" ? m1 : m2raw).coords, c); return (<Btn key={c} onClick={() => pick(setF, set, i)} testId={`${who === "molecule 1" ? "c1" : "c2"}-${i}`} label={`Centre ${i + 1} of ${who} is ${l}. Switch it (changes configuration).`} title="Changes the configuration of this centre: a different stereoisomer, not a rotation">{`C${locants[i] ?? i + 1}: ${l}`}</Btn>); })}</span>);
  const lead = (<div className="iso-multi" data-testid="multi-controls">
    <label className="iso-select">Compound <select value={fid} onChange={(e) => { const v2 = e.target.value; setFid(v2); setF1(new Set()); setF2(allOf(v2)); setMode("choose"); }} data-testid="family">{FAMILIES.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}</select></label>
    <span className="iso-centrerow"><b>Molecule 1</b> {sel(f1, setF1, "molecule 1")}</span>
    <Seg label="Molecule 2 is" value={mode} onChange={setMode} testId="second-mode" options={[{ id: "choose", label: "Chosen configuration" }, { id: "mirror", label: "Mirror image of 1" }]} />
    {mode === "choose" && <span className="iso-centrerow"><b>Molecule 2</b> {sel(f2, setF2, "molecule 2")}</span>}</div>);
  const table = (<CompareTable testId="multi-table" caption="Every stereoisomer of this compound" cols={[{ key: "c", head: "Chirality" }, { key: "e", head: "Enantiomer" }]} rows={fam.list.map((e) => ({ label: descriptor(e.labels, locants), cells: [e.chirality === "chiral" ? "chiral" : e.chirality === "meso" ? "meso (achiral)" : "achiral", e.enantiomer != null ? descriptor(fam.list[e.enantiomer].labels, locants) : "none: its own mirror image"] }))} />);
  const extra = (<><p className="iso-hint" data-testid="multi-relation" role="status" title="Switching a centre changes the configuration (R to S): a different stereoisomer, not a rotation"><b>Molecule 1 {descriptor(lab1, locants)} and molecule 2 {mode === "mirror" ? descriptor(lab1.map((l) => (l === "R" ? "S" : "R")), locants) + " (its mirror image)" : descriptor(lab2, locants)}:</b> {REL[shown]}.{" "}
    {shown === "identical" && chir1 === "meso" && mode === "mirror" ? "Meso: the stereocentres cancel (internal mirror plane), so it is achiral." : ""}</p>
    <p className="iso-hint" data-testid="multi-count" role="status"><b>Counting:</b> {n} stereocentre{n === 1 ? "" : "s"}, so at most 2<sup>{n}</sup> = {fam.upper} stereoisomers. Actual number: {fam.actual} ({fam.chiral} chiral{fam.meso ? `, ${fam.meso} meso` : ""}). 2<sup>n</sup> is only an upper limit: {fam.actual < fam.upper ? "symmetry makes some combinations identical." : "no symmetry reduces it here."} <span className="iso-note" data-testid="config-note">The C buttons change a centre between R and S: a change of configuration, not a rotation.</span></p></>);
  return (<PairLab ctx={ctx} a={a} b={b} generate={false} initialView="free" toolbarLead={lead} markCentres hideHint hideCentreInfo tableOverride={table} label={["Molecule 1", "Molecule 2"]} testKind="multi" extra={extra}
    question="Choose a configuration for each centre of the two molecules. How are the two related? Then try to superimpose them."
    conclusion={<p>Two stereoisomers are enantiomers when every stereocentre is inverted, diastereomers when only some are, and identical when none are (after allowing for symmetry). A meso compound has stereocentres but is identical to its mirror image because of an internal mirror plane. With n stereocentres there can be up to 2<sup>n</sup> stereoisomers; symmetry can make the actual number smaller.</p>} />);
}
