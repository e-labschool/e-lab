// Explicit opt-in only: focus hides a known, independently recoverable panel.
// Existing built-in presentation modes (organic studios) remain unchanged.
// No scientific model, graph data, or user setting is modified by this map.
const dashboard = [
  "vsepr-explorer-3d", "collision-theory-visualizer", "mixture-separation-explorer",
  "ideal-gas-simulation", "gas-laws-explorer", "bonding-visualizer",
  "hybridisation-explorer", "intermolecular-forces-visualiser",
];
const electrochem = ["fuel-cell", "electrolytic-cell", "voltaic-cell", "redox-basics", "displacement-lab"];
export const FOCUS_LAYOUTS = Object.freeze({
  ...Object.fromEntries(dashboard.map(id => [id, "dashboard"])),
  ...Object.fromEntries(electrochem.map(id => [id, "electrochem"])),
  "spectroscopy-studio": "spectroscopy",
  "wave-explorer": "wave",
  "orbital-explorer": "orbital",
  "particle-model-visualizer": "particles",
});
export const getFocusLayout = id => FOCUS_LAYOUTS[id] ?? null;
