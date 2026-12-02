// "Learn | Explore": ONE compact segmented control (never checkboxes).  Explore is the default of every organic simulation (the teacher's blank canvas).
export const LE_MODES = [{ id: "learn", label: "Learn" }, { id: "explore", label: "Explore" }];
export default function ModeSwitch({ mode, onChange, testId = "le-mode", label = "How to use this simulation" }) {
  return (
    <div className="le-seg" role="radiogroup" aria-label={label} data-testid={testId}>
      {LE_MODES.map((m) => (<button key={m.id} type="button" role="radio" aria-checked={mode === m.id} className={"le-segbtn" + (mode === m.id ? " is-on" : "")} data-testid={`${testId}-${m.id}`} onClick={() => { if (mode !== m.id) onChange(m.id); }}>{m.label}</button>))}
    </div>);
}
