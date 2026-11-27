import { useEffect, useMemo, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { buildModel, displayName } from "../../lib/model.js";
import { analyseCentre, chiralitySummary, ligandBranches } from "../../lib/optical.js";
import { rsLabel, stereocentres } from "../../lib/stereo.js";
import { dragRotate } from "../../lib/manip.js";
import { stepClock } from "../../lib/clock.js";
import { makeDesc } from "../desc.js";
import { Btn, Hint, Toggle } from "../parts.jsx";
import CompareTable from "../CompareTable.jsx";
import Workspace from "../Workspace.jsx";
import TwinStage from "../TwinStage.jsx";
import PairLab from "./PairLab.jsx";
import OpticalBuild from "./OpticalBuild.jsx";
import OpticalRS from "./OpticalRS.jsx";
import OpticalMulti from "./OpticalMulti.jsx";
import OpticalActivity from "./OpticalActivity.jsx";

// OPTICAL ISOMERISM AND CHIRALITY.  The sub-navigation chooses the investigation; every one reads real 3D coordinates (lib/optical.js) and decides chirality from the
// stereo identity of the molecule, never from a failed attempt to superimpose arbitrary conformers.
export const MIRROR_SETS = [
  { id: "achiral", label: "Achiral", items: [{ id: "methane", label: "Methane" }, { id: "dichloromethane", label: "Dichloromethane" }, { id: "propan-2-ol", label: "Propan-2-ol" }, { id: "tetra-repeated", label: "Tetrahedral model, repeated group" }] },
  { id: "chiral", label: "Chiral", items: [{ id: "tetra-different", label: "Tetrahedral model, four different groups" }, { id: "CHFClBr-R", label: "CHFClBr" }, { id: "butan-2-ol-R", label: "Butan-2-ol" }, { id: "2-chlorobutane-R", label: "2-Chlorobutane" }, { id: "2-bromobutane-R", label: "2-Bromobutane" }, { id: "lactic-S", label: "Lactic acid" }, { id: "alanine-S", label: "Alanine" }] },
];
const PICKS = MIRROR_SETS.flatMap((s) => s.items);

function MirrorLab({ ctx }) {
  const [id, setId] = useState("butan-2-ol-R"); const model = useMemo(() => buildModel(id), [id]); const a = useMemo(() => ({ model }), [model]); const b = useMemo(() => ({ model, mirror: true }), [model]);
  const sum = chiralitySummary(model.graph, model.coords); const chiral = sum.chirality === "chiral";
  const lead = (<label className="iso-select" data-testid="mirror-picks">Molecule <select value={id} onChange={(e) => setId(e.target.value)} data-testid="mirror-example">{MIRROR_SETS.map((g) => <optgroup key={g.id} label={g.label}>{g.items.map((it) => <option key={it.id} value={it.id}>{it.label}</option>)}</optgroup>)}</select></label>);
  return (<PairLab ctx={ctx} a={a} b={b} generate toolbarLead={lead} markCentres label={["Original", "Mirror image"]} testKind="mirror"
    question="Can the mirror image be placed exactly on top of the original by rotating it? Try Overlay View, then Try superimposition."
    conclusion={<p>{chiral ? "A molecule with a stereocentre bonded to four different groups cannot be superimposed on its mirror image: the two are enantiomers, a pair of non-superimposable mirror images. Rotating the whole molecule or turning it about single bonds never turns one into the other, because that would need a reflection." : "This molecule can be placed on its mirror image: it is achiral. Where the first attempt does not match, only the shape (conformation) differs, and turning about single bonds fixes it. A molecule is chiral only if it is not identical to its mirror image."} {sum.text}</p>}
  />);
}

/** Click a carbon: highlight the whole branch behind each of its four bonds and decide whether it is a stereocentre by comparing the branches. */
const BRANCH_COL = ["#ef4444", "#f59e0b", "#22c55e", "#a855f7"];
const CENTRE_SET = [{ id: "butan-2-ol-R", label: "Butan-2-ol" }, { id: "propan-2-ol", label: "Propan-2-ol" }, { id: "2-chlorobutane-R", label: "2-Chlorobutane" }, { id: "3-methylhexane", label: "3-Methylhexane" }, { id: "lactic-S", label: "Lactic acid" }, { id: "alanine-S", label: "Alanine" }, { id: "2,3-dichlorobutane-C", label: "meso-2,3-Dichlorobutane" }, { id: "tartaric-C", label: "meso-Tartaric acid" }, { id: "tartaric-A", label: "Tartaric acid (R,R)" }];
function CentresLab({ ctx }) {
  const { present, hooks, reduced } = ctx; const [id, setId] = useState("butan-2-ol-R"); const model = useMemo(() => buildModel(id), [id]); const g = model.graph; const desc = useMemo(() => makeDesc("c", model), [model]);
  const [sel, setSel] = useState(null); const [show, setShow] = useState(false); const [revealed, setRevealed] = useState(false); const [, setTick] = useState(0); const api = useRef(null);
  useEffect(() => { setSel(null); }, [id]);
  const an = useMemo(() => (sel ? analyseCentre(g, sel) : null), [g, sel]); const sum = useMemo(() => chiralitySummary(g, model.coords), [g, model]); const all = useMemo(() => stereocentres(g), [g]);
  const styles = useMemo(() => { const ah = new Map(); if (show) for (const c of all) ah.set(c, "#a78bfa"); if (an) { an.ligands.forEach((l, i) => { for (const x of l.atoms) ah.set(x, BRANCH_COL[i % 4]); }); ah.set(an.id, "#38bdf8"); } return { c: { atomHalo: ah } }; }, [an, show, all]);
  const drag = useMemo(() => ({ accepts: () => false }), []); void drag;
  const onAtom = (aid) => { const at = g.atoms.find((x) => x.id === aid); if (at?.el === "C") setSel(aid); };
  useEffect(() => { hooks.current = { kind: "centres", example: () => id, setExample: setId, select: setSel, selected: () => sel, analysis: () => an, summary: () => sum, showAll: setShow, desc: () => desc, advance: stepClock, api: () => api.current, onAtom }; return () => { hooks.current = null; }; });
  const toolbar = (<>
    <label className="iso-select" data-testid="centre-picks">Molecule <select value={id} onChange={(e) => setId(e.target.value)} data-testid="centre-example">{CENTRE_SET.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select></label>
    <span className="iso-pickgroup" role="group" aria-label="Choose a carbon (keyboard alternative to clicking)"><b>Carbon</b>{g.atoms.filter((x) => x.el === "C").map((x, i) => <span key={x.id}><button type="button" className={"iso-chip" + (sel === x.id ? " is-on" : "")} aria-pressed={sel === x.id} onClick={() => setSel(x.id)} data-testid={`carbon-btn-${i}`}>{i + 1}</button>{" "}</span>)}</span>
    <Toggle checked={show} onChange={setShow} testId="show-centres">Mark every stereocentre</Toggle>
    <Btn icon={RotateCcw} onClick={() => { setSel(null); api.current?.reset?.(); }} testId="reset">Reset</Btn>
  </>);
  const stage = (<TwinStage descs={[desc]} linked styles={styles} apiRefs={[api]} reduced={reduced} fitKey={id} radius={Math.max(2.6, Math.max(...Object.values(model.coords).map((p) => Math.hypot(...p))) + 0.6)} halfW={Math.max(3.4, Math.max(...Object.values(model.coords).map((p) => Math.abs(p[0]))) + 1.2)} onAtom={onAtom} captions={[displayName(model, { stereo: false }) ?? id]} testId="stage" />);
  const rows = an ? an.ligands.map((l, i) => ({ label: `Group ${i + 1}`, cells: [<span key="s"><i className="iso-swatch" style={{ background: BRANCH_COL[i % 4] }} aria-hidden="true" /> {l.formula}</span>, l.name, `${l.atoms.size} atom${l.atoms.size > 1 ? "s" : ""}${l.ring ? " (linked in a ring)" : ""}`] })) : [];
  const table = (<CompareTable testId="centre-table" caption="The four groups on the selected carbon" cols={[{ key: "f", head: "Group (whole branch)" }, { key: "n", head: "Name" }, { key: "s", head: "Size" }]} rows={rows.length ? rows : [{ label: "Select a carbon", cells: ["—", "—", "—"] }]} />);
  const lbl = (c) => rsLabel(g, model.coords, c);
  return (<Workspace present={present} toolbar={toolbar} stage={stage} table={table} question="Click a carbon atom. Are the four groups on it all different? Remember that a group means the whole branch, not just the atom attached to the carbon." revealed={revealed} setRevealed={setRevealed}
    extra={<>{an ? <Hint testId="centre-verdict"><b className={an.stereo ? "iso-ok" : "iso-bad"}>{an.stereo ? "Stereocentre. " : "Not a stereocentre. "}</b>{an.reason}{an.stereo ? ` Its configuration in this model is ${lbl(an.id) ?? "undecided"}.` : ""}</Hint> : <Hint testId="centre-verdict">Click any carbon in the model. Its four branches are shaded in four colours.</Hint>}
      <Hint testId="centre-summary"><b>{show || revealed ? `${all.length} stereocentre${all.length === 1 ? "" : "s"}. ` : ""}</b>{show || revealed ? sum.text : "Mark every stereocentre to check your answers."}</Hint></>}
    conclusion={<p>A stereocentre is a carbon bonded to four different groups. Compare the groups by following each branch outwards, not by looking only at the first atom. A molecule with one stereocentre is always chiral. A molecule with several stereocentres is not necessarily chiral: in a meso compound the stereocentres cancel because the molecule has an internal mirror plane, so it is identical to its mirror image.</p>}
  />);
}
void ligandBranches; void dragRotate;

const SUBS = { mirror: MirrorLab, centres: CentresLab, build: OpticalBuild, rs: OpticalRS, multi: OpticalMulti, activity: OpticalActivity };
export default function Optical({ ctx }) {
  const sub = ctx.sub ?? "mirror"; const Lab = SUBS[sub] ?? MirrorLab; return <Lab key={sub} ctx={ctx} />;
}
export { PICKS };
