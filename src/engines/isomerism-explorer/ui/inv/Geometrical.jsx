import GeoRotation from "./GeoRotation.jsx";
import GeoPair from "./GeoPair.jsx";
import GeoBuilder from "./GeoBuilder.jsx";
import GeoEZ from "./GeoEZ.jsx";

/** Geometrical isomerism: the sub-navigation chooses the investigation; each keeps its own single authoritative state. */
export default function Geometrical({ ctx }) {
  const sub = ctx.sub ?? "rotation";
  if (sub === "cistrans") return <GeoPair key="cistrans" ctx={ctx} kind="alkene" />;
  if (sub === "cyclic") return <GeoPair key="cyclic" ctx={ctx} kind="ring" />;
  if (sub === "conditions") return <GeoBuilder key="conditions" ctx={ctx} />;
  if (sub === "ez") return <GeoEZ key="ez" ctx={ctx} />;
  return <GeoRotation key="rotation" ctx={ctx} />;
}
