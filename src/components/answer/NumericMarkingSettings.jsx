import { explicitRange, numericRangeForReview, formatNumericBound } from "../../lib/numericRange.js";
import { parseNumericWithUnit } from "../../lib/answerParse.js";

const control="w-full rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-2.5 py-2 text-sm text-[var(--color-ink)]";
export default function NumericMarkingSettings({ answerKey={}, unit="", onChange, onUnitChange, label="Numeric marking" }) {
  const range=explicitRange(answerKey), mode=["absolute","percent"].includes(answerKey.numericRange?.mode)?answerKey.numericRange.mode:"legacy";
  const preview=mode!=="legacy"&&!range?null:numericRangeForReview(answerKey,{answerType:"numeric",answerUnit:unit},true);
  const shownUnit=answerKey.unit??answerKey.answerUnit??unit??"";
  const legacy=typeof answerKey.tolerance==="number" || typeof answerKey.absoluteTolerance==="number";
  function setRange(next) {
    if(next==="legacy") { const {numericRange,...rest}=answerKey;onChange(rest);return; }
    // Switching mode is an explicit edit; never migrate a legacy fraction behind the scenes.
    onChange({...answerKey,numericRange:{mode:next,value:next==="percent"?1:0}});
  }
  return <div className="rounded-lg border border-[var(--color-line)] bg-[var(--color-paper)] p-3 space-y-2" data-testid="numeric-marking-settings">
    <p className="text-xs font-semibold text-[var(--color-ink)]">{label}</p>
    <div className="grid gap-2 sm:grid-cols-2">
      <label className="text-xs">Unit (shown beside answer)<input className={control} value={shownUnit} onChange={e=>{const next=e.target.value;if(onUnitChange)onUnitChange(next);else onChange({...answerKey,unit:next});}} placeholder="e.g. K, mol dm⁻³"/></label>
      <label className="text-xs">Tolerance method<select className={control} value={mode} onChange={e=>setRange(e.target.value)}><option value="legacy">{legacy?"Keep existing range":"Default (legacy ± 1%)"}</option><option value="absolute">± value</option><option value="percent">± %</option></select></label>
    </div>
    {mode!=="legacy"&&<label className="block text-xs">Tolerance {mode==="percent"?"(%)":"(absolute value)"}<input type="number" min="0" step="any" className={control} value={answerKey.numericRange?.value??""} onChange={e=>onChange({...answerKey,numericRange:{mode,value:e.target.value===""?null:Number(e.target.value)}})}/><span className="text-[var(--color-ink-faint)]">Use 0 for exact answers.</span></label>}
    {mode==="legacy"&&legacy&&<p className="text-xs text-[var(--color-ink-soft)]">Existing relative fraction: {answerKey.tolerance??0.01}{answerKey.absoluteTolerance!=null?` · absolute floor: ${answerKey.absoluteTolerance}`:""}. No change unless you select a new mode.</p>}
    {preview&&<div className="rounded-md bg-[var(--color-teal-soft)] px-3 py-2 text-xs text-[var(--color-teal)]">Accepted range: <strong>{formatNumericBound(preview.lower)} to {formatNumericBound(preview.upper)} {preview.unit}</strong></div>}
    {answerKey.value!=null&&!parseNumericWithUnit(answerKey.value).ok&&<p className="text-xs text-[var(--color-coral)]">The accepted answer is not a single number.</p>}
  </div>;
}
