import { useId, useRef } from "react";
import SymbolToolbar from "./SymbolToolbar.jsx";

export default function FormattedTextField({ label, value, onChange, rows = 4, placeholder }) {
  const textareaRef = useRef(null);
  const id = useId();

  return (
    <div>
      <label htmlFor={id} className="qb-editor-label">{label}</label>
      <SymbolToolbar textareaRef={textareaRef} value={value} onChange={onChange} />
      <textarea
        ref={textareaRef}
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={rows}
        placeholder={placeholder}
        className="qb-editor-field"
      />
    </div>
  );
}
