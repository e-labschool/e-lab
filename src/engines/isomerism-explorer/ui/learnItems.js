// The Learn list: ONE example / investigation per button in a fixed order (structural first, then stereoisomerism); topics with sub-examples list each of them.
import { NAV } from "./nav.js";

const rows = (items, group) => items.flatMap((it) => (it.subs ? it.subs.map((s) => ({ id: `${it.id}-${s.id}`, inv: it.id, topic: s.id, label: s.label, group: `${it.label}` })) : [{ id: it.id, inv: it.id, topic: null, label: it.label, sub2: it.sub, group }]));
export const LEARN_ITEMS = [
  ...rows(NAV.structural.items, "Structural isomerism"), ...rows(NAV.structural.further.items, "Further exploration (structural)"), ...rows(NAV.stereo.items, "Stereoisomerism"),
].map(({ sub2, ...r }) => ({ ...r, sub: sub2 }));
export const PENDING = NAV.stereo.pending;
export const itemIndex = (inv, sub) => LEARN_ITEMS.findIndex((x) => x.inv === inv && (x.topic ?? null) === (sub ?? null));
