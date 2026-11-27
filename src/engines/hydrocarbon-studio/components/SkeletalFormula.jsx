import { useMemo } from "react";
import { layoutFormula } from "../lib/layout2D.js";
import { condensedFormula } from "../lib/condensed.js";
import { formulaText, atomCounts } from "../lib/formulaGenerator.js";
import FormulaSvg from "./FormulaSvg.jsx";

/** SKELETAL (line-angle) formula: carbons are vertices and ends, hydrogens on carbon omitted. A single carbon gets an explicit label. */
export default function SkeletalFormula({ graph, naming, hl, onAtom, onBond }) {
  const layout = useMemo(() => layoutFormula(graph, "skeletal", naming), [graph, naming]);
  if (!graph.atoms.length) return <p className="hc-empty">Nothing to draw yet.</p>;
  if (layout.singleCarbon) {
    const cond = condensedFormula(graph, naming);
    return <div className="hc-skel-single" data-testid="skel-single"><span className="hc-skel-lbl">{cond.available ? cond.plain : formulaText(atomCounts(graph))}</span><small>One carbon: there are no bonds between carbons to draw, so the atom is labelled instead of showing an empty skeleton.</small></div>;
  }
  return <FormulaSvg layout={layout} graph={graph} hl={hl} onAtom={onAtom} onBond={onBond} testPrefix="skel" title="Skeletal formula" labelled={false} />;
}
