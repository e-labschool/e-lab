import { useCallback, useMemo, useState } from "react";
import { buildOverlay, EMPTY_OVERLAY } from "../components/overlays.js";

// State of the naming guide: which step is open and which highlight layers are on.  Steps switch layers on cumulatively; the student can
// still toggle every layer by hand.
export const STEP_LAYERS = [
  { parent: true, subs: false, multi: false, numbering: false },
  { parent: true, subs: false, multi: false, numbering: true },
  { parent: true, subs: true, multi: false, numbering: true },
  { parent: true, subs: true, multi: true, numbering: true },
  { parent: true, subs: true, multi: true, numbering: true },
];
export const NO_LAYERS = Object.freeze({ parent: false, subs: false, multi: false, numbering: false });

export default function useGuide() {
  const [show, setShow] = useState(NO_LAYERS); const [flip, setFlip] = useState(false); const [step, setStepRaw] = useState(0); const [open, setOpen] = useState(false);
  const setStep = useCallback((i) => { setStepRaw(i); setShow(STEP_LAYERS[Math.max(0, Math.min(STEP_LAYERS.length - 1, i))]); }, []);
  const toggle = useCallback((k) => setShow((s) => ({ ...s, [k]: !s[k] })), []);
  const start = useCallback(() => { setOpen(true); setStep(0); setFlip(false); }, [setStep]);
  const close = useCallback(() => { setOpen(false); setShow(NO_LAYERS); setFlip(false); }, []);
  return { show, setShow, toggle, flip, setFlip, step, setStep, open, setOpen, start, close };
}
export function useOverlay(graph, naming, guide) {
  return useMemo(() => (naming?.supported && (guide.show.parent || guide.show.subs || guide.show.multi || guide.show.numbering) ? buildOverlay(graph, naming, guide.show, guide.flip) : EMPTY_OVERLAY), [graph, naming, guide.show, guide.flip]);
}
