import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, FlaskConical } from "lucide-react";

// Chemistry is currently the only implemented subject. Upcoming subjects are
// deliberately informational until their routes, curriculum and access exist.
export default function SubjectSelector({ subject }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const triggerRef = useRef(null);
  const label = subject?.label || "Chemistry";
  useEffect(() => {
    if (!open) return;
    const outside = (event) => { if (!ref.current?.contains(event.target)) setOpen(false); };
    const escape = (event) => { if (event.key === "Escape") { setOpen(false); triggerRef.current?.focus(); } };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  return <div className="portal-subject" ref={ref}>
    <button ref={triggerRef} type="button" className="portal-subject-trigger" aria-label={`Subject: ${label}`} aria-expanded={open} onClick={() => setOpen(v => !v)}>
      <FlaskConical size={15} aria-hidden="true"/> {label} <ChevronDown size={13} aria-hidden="true"/>
    </button>
    {open && <div className="portal-subject-popup" role="group" aria-label="Subjects">
      <button type="button" className="portal-subject-current" onClick={() => { setOpen(false); triggerRef.current?.focus(); }} aria-label={`${label}, current subject`}>{label}<Check size={15} aria-hidden="true"/></button>
      {["Physics", "Biology"].filter(name => name !== label).map(name => <div key={name} className="portal-subject-upcoming" aria-disabled="true"><span>{name}</span><span>Coming soon</span></div>)}
    </div>}
  </div>;
}
