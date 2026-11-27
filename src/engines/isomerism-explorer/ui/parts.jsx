import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";

export function Btn({ children, onClick, on = false, disabled = false, title, label, icon: Icon, testId, className = "", ...rest }) {
  return (<button type="button" className={`iso-btn${on ? " is-on" : ""} ${className}`} onClick={onClick} disabled={disabled} title={title} aria-label={label} aria-pressed={on ? true : undefined} data-testid={testId} {...rest}>
    {Icon && <Icon size={15} aria-hidden="true" />}{children != null && <span>{children}</span>}</button>);
}
/** Segmented single-choice control (radiogroup). */
export function Seg({ value, onChange, options, label, testId }) {
  return (<div className="iso-seg" role="radiogroup" aria-label={label} data-testid={testId}>{options.map((o) => (
    <button key={o.id} type="button" role="radio" aria-checked={value === o.id} className={"iso-segbtn" + (value === o.id ? " is-on" : "")} disabled={o.disabled} title={o.title} data-testid={testId ? `${testId}-${o.id}` : undefined} onClick={() => onChange(o.id)}>{o.label}</button>))}</div>);
}
export function Toggle({ checked, onChange, children, testId, disabled }) {
  const id = useId(); return (<label className={"iso-toggle" + (checked ? " is-on" : "")} htmlFor={id}><input id={id} type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} data-testid={testId} /><span>{children}</span></label>);
}
/** A small popover (Help / More info).  Escape closes it; focus moves into it and returns to the opener. */
export function Popover({ title, children, onClose, testId }) {
  const ref = useRef(null);
  useEffect(() => { const prev = document.activeElement; ref.current?.focus(); const esc = (e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }; document.addEventListener("keydown", esc, true); return () => { document.removeEventListener("keydown", esc, true); prev?.focus?.(); }; }, [onClose]);
  return (<div className="iso-pop" role="dialog" aria-label={title} data-testid={testId} ref={ref} tabIndex={-1}>
    <div className="iso-pop-head"><h3>{title}</h3><button type="button" className="iso-iconbtn" onClick={onClose} aria-label={`Close ${title}`}><X size={16} aria-hidden="true" /></button></div><div className="iso-pop-body">{children}</div></div>);
}
export const Hint = ({ children, testId }) => <p className="iso-hint" data-testid={testId} role="status">{children}</p>;
