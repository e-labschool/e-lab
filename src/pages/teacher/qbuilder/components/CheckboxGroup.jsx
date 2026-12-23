// Controlled native checkboxes: label activation and keyboard access without
// simulating checkbox behavior with nested buttons.
export default function CheckboxGroup({ title, options, selected, onChange, counts }) {
  return (
    <fieldset className="qb-filter-section">
      <legend>{title}</legend>
      {options.map((opt) => {
        const value = typeof opt === "string" ? opt : opt.id;
        const label = typeof opt === "string" ? opt : opt.label;
        const checked = selected.includes(value);
        return (
          <label key={value} className="qb-filter-row">
            <input type="checkbox" className="qb-check" checked={checked} onChange={() => onChange(checked ? selected.filter((v) => v !== value) : [...selected, value])} />
            <span className="flex-1">{label}</span>
            {counts?.[value] != null && <span className="text-xs tabular-nums text-[var(--color-ink-faint)]">{counts[value]}</span>}
          </label>
        );
      })}
    </fieldset>
  );
}
