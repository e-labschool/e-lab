import { useMemo, useState } from "react";
import { ArrowLeftRight } from "lucide-react";
import { buildModel } from "../../lib/model.js";
import { SUBSTITUENTS, builderSmiles, swapSlots } from "../../lib/optical.js";
import { rsLabel, stereocentres } from "../../lib/stereo.js";
import { Btn } from "../parts.jsx";
import PairLab from "./PairLab.jsx";

// CHIRAL BUILDER: four groups on a central carbon, real 3D geometry from the embedder.  Choose the groups; Generate mirror image; Try superimposition.
// Swapping two groups is a CHANGE OF CONFIGURATION (it makes a different molecule), clearly labelled; turning the model is not.
const PRESETS = [{ id: "a", label: "H, CH₃, OH, Cl", slots: ["H", "CH3", "OH", "Cl"] }, { id: "b", label: "H, CH₃, C₂H₅, OH", slots: ["H", "CH3", "C2H5", "OH"] }, { id: "c", label: "H, F, Cl, Br", slots: ["H", "F", "Cl", "Br"] }, { id: "d", label: "H, CH₃, NH₂, COOH", slots: ["H", "CH3", "NH2", "COOH"] }, { id: "e", label: "H, H, OH, Cl (two the same)", slots: ["H", "H", "OH", "Cl"] }];
export default function OpticalBuild({ ctx }) {
  const [slots, setSlots] = useState(PRESETS[0].slots); const [sign, setSign] = useState("@"); const [pair, setPair] = useState([0, 1]); const [log, setLog] = useState([]); const swaps = log.length;
  const smi = useMemo(() => builderSmiles(slots, sign), [slots, sign]); const model = useMemo(() => buildModel(smi), [smi]);
  const a = useMemo(() => ({ model }), [model]); const b = useMemo(() => ({ model, mirror: true }), [model]);
  const cent = stereocentres(model.graph)[0]; const label = cent ? rsLabel(model.graph, model.coords, cent) : null;
  const set = (i, v) => setSlots((s) => s.map((x, k) => (k === i ? v : x)));
  const swap = () => { const key = `${Math.min(...pair)}-${Math.max(...pair)}`; setSlots((s) => swapSlots(s, pair[0], pair[1])); setLog((l) => (l[l.length - 1] === key ? l.slice(0, -1) : [...l, key])); }; // swapping the same two again undoes the last swap, so the count is back too
  const nm = (id) => SUBSTITUENTS.find((x) => x.id === id).label;
  const lead = (<div className="iso-buildrow" data-testid="builder" role="group" aria-label="Groups on the central carbon">
    {slots.map((sv, i) => (<label className="iso-select" key={i}>Group {i + 1} <select value={sv} onChange={(e) => set(i, e.target.value)} data-testid={`slot-${i}`}>{SUBSTITUENTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select></label>))}
    <span className="iso-pickgroup" role="group" aria-label="Examples"><b>Examples</b>{PRESETS.map((p) => <span key={p.id}><button type="button" className="iso-chip" onClick={() => setSlots(p.slots)} data-testid={`preset-${p.id}`}>{p.label}</button>{" "}</span>)}</span>
    <span className="iso-swap" role="group" aria-label="Swap two groups (changes the configuration)">
      <label className="iso-select">Swap <select value={pair[0]} onChange={(e) => setPair([Number(e.target.value), pair[1]])} data-testid="swap-a">{slots.map((_, i) => <option key={i} value={i}>group {i + 1}</option>)}</select></label>
      <label className="iso-select">with <select value={pair[1]} onChange={(e) => setPair([pair[0], Number(e.target.value)])} data-testid="swap-b">{slots.map((_, i) => <option key={i} value={i}>group {i + 1}</option>)}</select></label>
      <Btn icon={ArrowLeftRight} onClick={swap} disabled={pair[0] === pair[1]} testId="swap" title="Changes the configuration: this is a different molecule, not a rotation of the same one">Swap groups (changes configuration)</Btn></span></div>);
  const same = !cent;
  return (<PairLab ctx={ctx} a={a} b={b} generate toolbarLead={lead} markCentres label={["Built molecule", "Mirror image"]} testKind="build"
    extra={<p className="iso-hint" data-testid="build-status" role="status">{same ? `Two of the four groups are the same (${[...new Set(slots.filter((s, i) => slots.indexOf(s) !== i))].map(nm).join(", ")}), so the centre is not a stereocentre: the mirror image is the same molecule.` : `All four groups differ, so the centre is a stereocentre${label ? ` with configuration ${label}` : ""}: its mirror image is a different molecule (the enantiomer).`}{swaps ? ` Groups swapped ${swaps} time${swaps > 1 ? "s" : ""}: each swap changes the configuration, it is not a rotation.` : ""}</p>}
    question="Choose four groups. Is the centre chiral? Generate the mirror image and try to superimpose it."
    conclusion={<p>A carbon bonded to four different groups is a stereocentre, and the molecule is chiral if it has no other symmetry. Swapping two groups gives the mirror image (the other enantiomer). If two groups are the same, swapping them changes nothing, so there is only one molecule.</p>}
  />);
}
