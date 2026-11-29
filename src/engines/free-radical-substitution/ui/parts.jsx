import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
export function Btn({ children, onClick, on = false, disabled = false, title, label, icon: Icon, testId, className = "", ...rest }) {
  return (<button type="button" className={`fr-btn${on ? " is-on" : ""} ${className}`} onClick={onClick} disabled={disabled} title={title ?? label} aria-label={label} aria-pressed={on ? true : undefined} data-testid={testId} {...rest}>{Icon && <Icon size={15} aria-hidden="true" />}{children != null && <span>{children}</span>}</button>);
}
export function Seg({ value, onChange, options, label, testId, toggleOff = false }) {
  return (<div className="fr-seg" role="radiogroup" aria-label={label} data-testid={testId}>{options.map((o) => (<button key={o.id} type="button" role="radio" aria-checked={value === o.id} className={"fr-segbtn" + (value === o.id ? " is-on" : "")} disabled={o.disabled} title={o.title} data-testid={testId ? `${testId}-${o.id}` : undefined} onClick={() => onChange(toggleOff && value === o.id && o.id !== options[0].id ? options[0].id : o.id)}>{o.label}</button>))}</div>);
}
export function Toggle({ checked, onChange, children, testId, disabled }) {
  const id = useId(); return (<label className={"fr-toggle" + (checked ? " is-on" : "")} htmlFor={id}><input id={id} type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} data-testid={testId} /><span>{children}</span></label>);
}
/** Floating panel (Help, Options, optional panels).  Escape closes it; focus moves in and returns to the opener. */
export function Popover({ title, children, onClose, testId, className = "", pos = "right" }) {
  const ref = useRef(null);
  useEffect(() => { const prev = document.activeElement; ref.current?.focus(); const esc = (e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }; document.addEventListener("keydown", esc, true); return () => { document.removeEventListener("keydown", esc, true); prev?.focus?.(); }; }, [onClose]);
  return (<div className={`fr-pop fr-pop-${pos} ${className}`} role="dialog" aria-label={title} data-testid={testId} ref={ref} tabIndex={-1}>
    <div className="fr-pop-head"><h3>{title}</h3><button type="button" className="fr-iconbtn" onClick={onClose} aria-label={`Close ${title}`}><X size={16} aria-hidden="true" /></button></div><div className="fr-pop-body">{children}</div></div>);
}
