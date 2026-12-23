import { useRef, useState } from "react";
import { FileDown, FileType, Printer, Loader2 } from "lucide-react";
import { exportPdf, exportDocx } from "../lib/export.js";
import Button from "../../../../components/ui/Button.jsx";

export default function ExportControls({ draft, totalMarks, mode, disabled = false }) {
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState("");
  const lock = useRef(false);
  async function handleExport(kind, action) {
    if (lock.current || disabled) return;
    lock.current = true; setBusy(kind); setError("");
    try { await action({ draft, totalMarks, mode }); }
    catch { setError("The export could not be completed. Please try again."); }
    finally { lock.current = false; setBusy(null); }
  }
  return (
    <div className="qbuilder-chrome">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" disabled={disabled || !!busy} onClick={()=>handleExport("pdf",exportPdf)}>{busy==="pdf"?<Loader2 size={15} className="animate-spin"/>:<FileDown size={15}/>} PDF</Button>
        <Button size="sm" variant="secondary" disabled={disabled || !!busy} onClick={()=>handleExport("word",exportDocx)}>{busy==="word"?<Loader2 size={15} className="animate-spin"/>:<FileType size={15}/>} Word</Button>
        <Button size="sm" variant="secondary" disabled={disabled || !!busy} onClick={()=>window.print()}><Printer size={15}/> Print</Button>
      </div>
      {error && <p className="text-xs text-[var(--color-coral)] mt-2" role="alert">{error}</p>}
    </div>
  );
}
