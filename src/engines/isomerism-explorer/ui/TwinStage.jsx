import { useMemo } from "react";
import MolStage from "../scene/MolStage.jsx";
import { separateFit } from "../lib/comparisonEvidence.js";
import { centredView } from "./desc.js";

/** Several molecules in ONE shared camera (linked) or one stage each with independent cameras (unlinked).  Same descriptors either way, so the
 *  molecule state never changes when the student links or unlinks the views. */
export default function TwinStage({ descs, linked = true, styles, apiRefs, labels, testId = "stage", radius = 2.6, halfW = 5.6, fitKey, view, reduced, onAtom, onBond, drag, space, showH, animating, scene3d, captions, cellViews, scenes }) {
  const views = useMemo(() => descs.map(centredView), [descs]);
  const individual = useMemo(() => separateFit(descs, space), [descs, space]);
  const common = { reduced, onAtom, onBond, drag, space, showH, animating, labels, view };
  if (linked || descs.length < 2) return <div className="iso-stagewrap"><MolStage models={descs} styles={styles} apiRef={apiRefs?.[0]} testId={testId} radius={radius} halfW={halfW ?? radius} fitKey={fitKey} scene3d={scene3d} {...common} />{captions && <div className="iso-badges">{captions.map((c, i) => <span className="iso-badge" key={i}>{c}</span>)}</div>}</div>;
  return (<div className="iso-stagewrap iso-twin">{views.map((v, i) => (<div className="iso-twincell" key={v.key}>
    <MolStage models={[v]} styles={styles} apiRef={apiRefs?.[i]} testId={`${testId}-${i + 1}`} radius={scenes?.[i] || cellViews?.[i] ? radius : individual} halfW={scenes?.[i] || cellViews?.[i] ? (halfW ?? radius) : individual} fitKey={`${fitKey}-separate-${space ? "space" : "ball"}`} scene3d={scenes?.[i]} {...common} view={cellViews?.[i] ?? view} />{captions?.[i] && <span className="iso-badge">{captions[i]}</span>}</div>))}</div>);
}
