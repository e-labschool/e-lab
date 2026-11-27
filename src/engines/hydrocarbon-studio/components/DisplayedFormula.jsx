import { useMemo } from "react";
import { layoutFormula } from "../lib/layout2D.js";
import FormulaSvg from "./FormulaSvg.jsx";

/** FULLY DISPLAYED formula: every atom, every bond, correct orders, generated as SVG from the graph (never text art). */
export default function DisplayedFormula({ graph, naming, hl, onAtom, onBond, label = "Fully displayed formula" }) {
  const layout = useMemo(() => layoutFormula(graph, "displayed", naming), [graph, naming]);
  if (!graph.atoms.length) return <p className="hc-empty">Nothing to draw yet.</p>;
  return <FormulaSvg layout={layout} graph={graph} hl={hl} onAtom={onAtom} onBond={onBond} testPrefix="disp" title={label} labelled />;
}
