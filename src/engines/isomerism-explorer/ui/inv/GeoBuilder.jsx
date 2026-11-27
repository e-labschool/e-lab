import { useEffect, useMemo, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { describe } from "../../lib/model.js";
import { dragRotate } from "../../lib/manip.js";
import { BUILDER_GROUPS, BUILDER_PRESETS } from "../../data/geometrical.js";
import { buildAlkene } from "../../lib/alkene.js";
import { stepClock } from "../../lib/clock.js";
import { makeDesc } from "../desc.js";
import { layoutRow } from "../desc.js";
import { Btn, Seg, Hint } from "../parts.jsx";
import Workspace from "../Workspace.jsx";
import CompareTable from "../CompareTable.jsx";
import TwinStage from "../TwinStage.jsx";

// ALKENE BUILDER: choose the two groups on each double-bonded carbon.  Geometrical isomerism is DERIVED: the structure is built as a real graph, both
// arrangements of the groups are embedded in 3D, and they are compared by stereo identity (never inferred from "there is a double bond").
const groupOf = (id) => BUILDER_GROUPS.find((x) => x.id === id);
export default function GeoBuilder({ ctx }) {
  const { reduced, present, hooks } = ctx; const [ids, setIds] = useState(["H", "CH3", "H", "CH3"]); const [tool, setTool] = useState("orbit"); const [revealed, setRevealed] = useState(false); const [tick, setTick] = useState(0); const api = useRef(null);
  const R = useMemo(() => buildAlkene(ids), [ids]);
  const descs = useMemo(() => { const row = layoutRow(R.models); return R.models.map((m, i) => makeDesc(i ? "B" : "A", m, row.poses[i])); }, [R]); const row = useMemo(() => layoutRow(R.models), [R]);
  const drag = useMemo(() => (tool === "rotate" ? { accepts: (p) => descs.some((d) => d.key === p.model), drag: (p, dx, dy, ev, basis) => { const d = descs.find((x) => x.key === p.model); d.pose.quat = dragRotate(d.pose.quat, dx, dy, basis); }, end() { setTick((t) => t + 1); } } : null), [tool, descs]);
  const set = (i, v) => { const n = [...ids]; n[i] = v; setIds(n); }; const preset = BUILDER_PRESETS.find((p) => p.g.join() === ids.join());
  const lbl = (i) => groupOf(ids[i]).label; const endText = (a, b) => (ids[a] === ids[b] ? `two identical groups (${lbl(a)} and ${lbl(b)})` : `two different groups (${lbl(a)} and ${lbl(b)})`);
  useEffect(() => { hooks.current = { kind: "builder", ids: () => ids, setIds, result: () => R, descs: () => descs, api: () => api.current, setTool, advance: stepClock }; return () => { hooks.current = null; }; });
  const info = R.models.map((m) => describe(m.graph));
  const rel = R.rel === "identical" ? "the same compound" : "different compounds (stereoisomers)";
  const sel = (i, label) => (<label className="iso-select" key={i}>{label}<select value={ids[i]} onChange={(e) => set(i, e.target.value)} data-testid={`grp-${i}`}>{BUILDER_GROUPS.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}</select></label>);
  const toolbar = (<>
    <span className="iso-grp"><b>Carbon 1</b>{sel(0, "group a")}{sel(1, "group b")}</span><span className="iso-grp"><b>Carbon 2</b>{sel(2, "group c")}{sel(3, "group d")}</span>
    <label className="iso-select">Examples <select value={preset?.id ?? ""} onChange={(e) => { const p = BUILDER_PRESETS.find((x) => x.id === e.target.value); if (p) setIds([...p.g]); }} data-testid="preset"><option value="">custom</option>{BUILDER_PRESETS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
    <Seg label="Mouse drag" value={tool} onChange={setTool} testId="tool" options={[{ id: "orbit", label: "Orbit camera" }, { id: "rotate", label: "Rotate molecule" }]} />
    <Btn icon={RotateCcw} onClick={() => setIds(["H", "CH3", "H", "CH3"])} testId="builder-reset">Reset</Btn>
  </>);
  const caps = R.models.map((m, i) => (R.possible ? `Arrangement ${i + 1}: ${R.labels[i] ?? "?"}` : `Arrangement ${i + 1}`));
  const stage = (<TwinStage descs={descs} linked styles={{}} apiRefs={[api]} reduced={reduced} fitKey={R.smi} radius={row.halfH + 0.3} halfW={row.halfW} drag={drag} captions={caps} testId="stage" />);
  const table = (<CompareTable testId="builder-table" caption="Alkene builder result" cols={[{ key: "1", head: "Arrangement 1" }, { key: "2", head: "Arrangement 2 (groups on carbon 2 swapped)" }]} rows={[
    { label: "Molecular formula", cells: info.map((x) => x.formulaUnicode) }, { label: "Condensed formula", cells: info.map((x) => x.condensed) },
    { label: "Carbon 1 carries", cells: [endText(0, 1), endText(0, 1)] }, { label: "Carbon 2 carries", cells: [endText(2, 3), endText(2, 3)] },
    { label: "E / Z (CIP)", cells: R.labels.map((x) => x ?? "none") }, { label: "The two arrangements are", cells: [rel, rel] }]} />);
  const verdict = R.possible ? (<Hint testId="verdict"><b data-testid="possible">Geometrical isomerism is possible.</b> Carbon 1 carries {endText(0, 1)} and carbon 2 carries {endText(2, 3)}, so the two arrangements are different compounds ({R.labels[0]} and {R.labels[1]}).</Hint>)
    : (<Hint testId="verdict"><b data-testid="possible">Geometrical isomerism is not possible here.</b> {ids[0] === ids[1] ? `Carbon 1 carries ${endText(0, 1)}` : `Carbon 2 carries ${endText(2, 3)}`}, so swapping places gives the same molecule. A double bond alone is not enough: each double-bonded carbon needs two different groups.</Hint>);
  return (<Workspace present={present} toolbar={toolbar} stage={stage} table={table} question="Choose two groups on each carbon of C=C. When do two different arrangements exist?" revealed={revealed} setRevealed={setRevealed} extra={verdict}
    conclusion={<p>E / Z (cis / trans) isomers exist only when <b>each</b> carbon of the double bond carries two <b>different</b> groups. Ethene, propene, but-1-ene and 2-methylpropene all contain C=C but each has a carbon with two identical groups, so they have no geometrical isomers. But-2-ene does.</p>} />);
}
