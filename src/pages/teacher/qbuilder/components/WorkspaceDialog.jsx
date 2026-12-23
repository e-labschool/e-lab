import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";

// Native modal dialog: keyboard trapping, Escape, backdrop and focus return
// are browser-managed. Children use the same component in drawers and preview.
export default function WorkspaceDialog({ title, onClose, children, footer, drawer = false }) {
  const ref = useRef(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog.open) dialog.showModal();
    return () => { if (dialog.open) dialog.close(); };
  }, []);
  return (
    <dialog ref={ref} aria-labelledby={titleId} className={`qb-dialog ${drawer ? "qb-dialog--drawer" : ""}`}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="qb-dialog-shell">
        <div className="qb-dialog-head">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="qb-icon-button" autoFocus onClick={onClose} aria-label={`Close ${title}`}><X size={19} /></button>
        </div>
        <div className="qb-dialog-body">{children}</div>
        {footer && <div className="qb-dialog-footer">{footer}</div>}
      </div>
    </dialog>
  );
}
