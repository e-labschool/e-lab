import Rotor from "./Rotor.jsx";
import Cyclohexane from "./Cyclohexane.jsx";

/** Conformational isomerism: the sub-navigation chooses ethane, butane or cyclohexane; each keeps its own single authoritative state. */
export default function Conformational({ ctx }) {
  const sub = ctx.sub ?? "ethane";
  if (sub === "cyclohexane") return <Cyclohexane key="cyclohexane" ctx={ctx} />;
  return <Rotor key={sub} ctx={ctx} kind={sub === "butane" ? "butane" : "ethane"} />;
}
