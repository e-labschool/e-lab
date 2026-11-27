import { useEffect, useMemo, useRef, useState } from "react";
import { Repeat } from "lucide-react";
import { buildModel, describe } from "../../lib/model.js";
import { addTicker, ease } from "../../lib/clock.js";
import { newPose } from "../../lib/manip.js";
import { makeDesc } from "../desc.js";
import { Btn, Seg, Hint } from "../parts.jsx";
import Workspace from "../Workspace.jsx";
import CompareTable from "../CompareTable.jsx";
import TwinStage from "../TwinStage.jsx";
import { tautomerFrame } from "../../lib/tautomer.js";

// KETO-ENOL TAUTOMERISM.  Two REAL structures (different graphs: C=O + C-H versus C=C + O-H) with the same heavy-atom skeleton.  The animation moves ONE
// hydrogen from the alpha carbon to the oxygen (or back) and swaps the double bond; it is a picture of the CHANGE BETWEEN two distinct compounds
// (catalysed in practice by acid or base), not a free-floating proton, and not resonance (resonance structures are one structure; these are two).
const PAIRS = { propanone: { keto: "propanone", enol: "prop-1-en-2-ol", label: "Propanone ⇌ prop-1-en-2-ol" }, ethanal: { keto: "ethanal", enol: "ethenol", label: "Ethanal ⇌ ethenol" } };
export default function Tautomer({ ctx }) {
  const { reduced, present, hooks } = ctx; const [pair, setPair] = useState("propanone"); const [form, setForm] = useState("keto"); const [t, setT] = useState(0); const [revealed, setRevealed] = useState(false); const off = useRef(null); const api = useRef(null);
  const P = PAIRS[pair]; const F = useMemo(() => tautomerFrame(P.keto, P.enol), [P]); const show = form === "keto" ? F.keto : F.enol; const descRef = useRef(null);
  const desc = useMemo(() => { const d = makeDesc("t", show, newPose()); descRef.current = d; return d; }, [show]);
  const go = () => { off.current?.(); const target = form === "keto" ? "enol" : "keto"; const from = show; const to = target === "keto" ? F.keto : F.enol; const hf = form === "keto" ? F.hk : F.he; const ht = target === "keto" ? F.hk : F.he; const pm = form === "keto" ? F.pairs.keto2enol : F.pairs.enol2keto;
    if (reduced) { setForm(target); return; } let k = 0;
    off.current = addTicker((dt) => { k += dt / 1.4; const e = ease(k); const o = {}; for (const a of from.graph.atoms) { const dest = a.el === "H" ? to.coords[pm[a.id]] : to.coords[ht[hf.indexOf(a.id)]]; const A = from.coords[a.id]; o[a.id] = [A[0] + (dest[0] - A[0]) * e, A[1] + (dest[1] - A[1]) * e, A[2] + (dest[2] - A[2]) * e]; }
      if (descRef.current) descRef.current.coords = o; api.current?.invalidate?.(); setT(Math.min(1, k)); if (k >= 1) { off.current?.(); off.current = null; setForm(target); setT(0); } }); };
  useEffect(() => { hooks.current = { form: () => form, desc: () => desc, pair: () => pair, api: () => api.current, flip: go, frame: () => F }; return () => { hooks.current = null; }; });
  useEffect(() => () => off.current?.(), []);
  const styles = useMemo(() => ({ t: { atomHalo: new Map([[form === "keto" ? F.migrating : F.migratingTo, "#fb923c"]]) } }), [F, form]);
  const keto = F.keto; const enol = F.enol;
  const infoK = describe(keto.graph); const infoE = describe(enol.graph);
  const rows = [{ label: "Form", cells: [P.keto, P.enol].map((x, i) => `${i ? "enol" : "keto"}: ${x}`) }, { label: "Molecular formula", cells: [infoK.formulaUnicode, infoE.formulaUnicode] }, { label: "Condensed formula", cells: [infoK.condensed, infoE.condensed] },
    { label: "Functional group", cells: [P.keto === "ethanal" ? "aldehyde (C=O)" : "ketone (C=O)", "alkene + alcohol (C=C and O–H)"] }, { label: "What moves", cells: ["H on the alpha carbon", "that H is now on the oxygen; the double bond has moved from C=O to C=C"] }];
  const toolbar = (<><Seg label="Tautomer pair" value={pair} onChange={(v) => { setPair(v); setForm("keto"); }} testId="pair" options={Object.entries(PAIRS).map(([id, p]) => ({ id, label: p.label }))} />
    <Btn icon={Repeat} onClick={go} testId="tautomerise" disabled={t > 0}>{form === "keto" ? "Convert keto → enol" : "Convert enol → keto"}</Btn></>);
  return (<Workspace present={present} toolbar={toolbar} stage={<TwinStage descs={[desc]} linked styles={styles} apiRefs={[api]} reduced={reduced} fitKey={pair} radius={2.6} halfW={3.4} captions={[`${form === "keto" ? "Keto form" : "Enol form"}: ${form === "keto" ? P.keto : P.enol}`]} animating={t > 0} testId="stage" />}
    table={<CompareTable cols={[{ key: "k", head: "Keto form" }, { key: "e", head: "Enol form" }]} rows={rows} caption="Keto and enol tautomers" />}
    question="Which atom moves, and which bond changes position?" revealed={revealed} setRevealed={setRevealed}
    conclusion={<p>Tautomers are <b>different structures</b> that interconvert: one hydrogen changes place (C–H becomes O–H) and the double bond changes position (C=O becomes C=C), so the connectivity changes. They are not resonance forms: resonance structures are alternative drawings of the <i>same</i> electronic structure and no atom moves. Interconversion needs a catalyst (acid or base); for simple carbonyl compounds the keto form is much the more stable.</p>}
    extra={<Hint testId="taut-note">Interconversion is reversible. This animation shows the change between two distinct structures; it is not a mechanism.</Hint>} />);
}
