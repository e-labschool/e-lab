import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
export function Btn({ children, onClick, on = false, disabled = false, title, label, icon: Icon, testId, className = "", ...rest }) {
  return (<button type="button" className={`ps-btn${on ? " is-on" : ""} ${className}`} onClick={onClick} disabled={disabled} title={title ?? label} aria-label={label} aria-pressed={on ? true : undefined} data-testid={testId} {...rest}>{Icon && <Icon size={15} aria-hidden="true" />}{children != null && <span>{children}</span>}</button>);
}
export function Seg({ value, onChange, options, label, testId }) {
  return (<div className="ps-seg" role="radiogroup" aria-label={label} data-testid={testId}>{options.map((o) => (<button key={o.id} type="button" role="radio" aria-checked={value === o.id} className={"ps-segbtn ps-seg44" + (value === o.id ? " is-on" : "")} disabled={o.disabled} title={o.title} data-testid={testId ? `${testId}-${o.id}` : undefined} onClick={() => onChange(o.id)}>{o.label}</button>))}</div>);
}
export function Toggle({ checked, onChange, children, testId, disabled }) {
  const id = useId(); return (<label className={"ps-toggle" + (checked ? " is-on" : "")} htmlFor={id}><input id={id} type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} data-testid={testId} /><span>{children}</span></label>);
}
/** Floating panel (Help, Options, Information).  Escape closes it; focus returns to the opener. */
export function Popover({ title, children, onClose, testId, className = "", pos = "right" }) {
  const ref = useRef(null);
  useEffect(() => { const prev = document.activeElement; ref.current?.focus(); const esc = (e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }; document.addEventListener("keydown", esc, true); return () => { document.removeEventListener("keydown", esc, true); prev?.focus?.(); }; }, [onClose]);
  return (<div className={`ps-pop ps-pop-${pos} ${className}`} role="dialog" aria-label={title} data-testid={testId} ref={ref} tabIndex={-1}>
    <div className="ps-pop-head"><h3>{title}</h3><button type="button" className="ps-iconbtn" onClick={onClose} aria-label={`Close ${title}`}><X size={16} aria-hidden="true" /></button></div><div className="ps-pop-body">{children}</div></div>);
}
/** A numbered stepper (-, value, +) with 44 px buttons. */
export function Stepper({ label, value, onMinus, onPlus, canMinus = true, canPlus = true, testId, unit = "" }) {
  return (<div className="ps-stepper" role="group" aria-label={label}><span className="ps-steplabel">{label}</span>
    <button type="button" className="ps-btn ps-big44" onClick={onMinus} disabled={!canMinus} aria-label={`Fewer: ${label}`} data-testid={`${testId}-minus`}>−</button>
    <b className="ps-stepval" data-testid={`${testId}-val`}>{value}{unit}</b>
    <button type="button" className="ps-btn ps-big44" onClick={onPlus} disabled={!canPlus} aria-label={`More: ${label}`} data-testid={`${testId}-plus`}>+</button></div>);
}
