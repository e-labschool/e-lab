import { LESSONS } from "../../engines/electrophilic-addition/lib/lessons.js";
import { ALL_EXAMPLES } from "../../engines/nucleophilic-substitution/data/examples.js";
import { STAGES } from "../../engines/free-radical-substitution/lib/presets.js";
// The "Start on" choices a simulation slide offers. A simulation without an entry here simply opens on its default screen.
export const SIM_STARTS = {
  "electrophilic-addition": LESSONS.map((l) => ({ id: l.id, label: `${l.group}: ${l.label}` })),
  "nucleophilic-substitution": ALL_EXAMPLES.map((e) => ({ id: e.id, label: e.label })),
  "free-radical-substitution": STAGES.map((s) => ({ id: s.id, label: s.label })),
};
