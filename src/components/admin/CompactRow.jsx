import { ProtectedImage } from "../image-viewer/ProtectedMedia.jsx";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { GripVertical, Eye, EyeOff } from "lucide-react";

// ============================================================================
// ONE compact row + list used by every admin screen that manages items / blocks
// (lesson blocks, lessons, resources, folders, simulations, question bank, content overview).
//
//   <CompactList onReorder={(from, to) => ...} ariaLabel="Lesson blocks" testId="plain-block-list">
//     <CompactRow index={i} id="b1" chip={{ label: "Rich Text", tone: "indigo" }} title="Intro" summary="Hello world"
//                 actions={[{ key: "edit", label: "Edit", icon: Pencil, onClick }]} preview={<div/>} />
//   </CompactList>
//
// Every row is ONE slim line of the SAME height (ROW_HEIGHT_CLASS, 40px + 1px borders) whatever its content:
// drag handle, coloured type chip, a one-line truncated summary (optional 28px thumbnail), badges and small icon actions.
// The eye action (put { key: "__preview" } in `actions` to place it, otherwise it goes last) toggles an inline preview that expands just that row (preview / previewOpen / onTogglePreview).
// `editor` (when `editing`) renders below the line, like the old card did.
//
// Drag & drop: HTML5 drag for the mouse (armed by pressing the grip, exactly like the old list) AND a pointer-events path
// for touch / pen on the grip (HTML5 drag does not start from touch). A blue drop line shows where the row will land.
// Escape cancels a pointer drag. Rows never reorder themselves: the list calls onReorder(fromIndex, toIndex) with the FINAL index.
// ============================================================================
export const ROW_HEIGHT_CLASS = "h-10";

const TONES = {
  indigo: "bg-[var(--color-indigo-soft)] text-[var(--color-indigo)]",
  teal: "bg-[var(--color-teal-soft)] text-[var(--color-teal)]",
  amber: "bg-[var(--color-amber-soft)] text-[var(--color-amber)]",
  violet: "bg-[var(--color-violet-soft)] text-[var(--color-violet)]",
  green: "bg-[var(--color-green-soft)] text-[var(--color-green)]",
  coral: "bg-[var(--color-coral-soft)] text-[var(--color-coral)]",
  neutral: "bg-[var(--color-line)]/50 text-[var(--color-ink-soft)]",
};
export const toneClass = (tone) => TONES[tone] ?? TONES.neutral;

const ListCtx = createContext(null);

function dropPosition(el, y) {
  const r = el.getBoundingClientRect();
  return y < r.top + r.height / 2 ? "before" : "after";
}
/** index the dragged row ends up at when dropped before / after row `target` */
export function finalIndex(from, target, pos) {
  const t = pos === "before" ? target : target + 1;
  return t > from ? t - 1 : t;
}

export function CompactList({ children, onReorder, ariaLabel, testId, className = "", listProps = {} }) {
  const [armedId, setArmedId] = useState(null);       // HTML5 drag armed by pressing a grip
  const [drag, setDrag] = useState(null);             // { from (index), id }
  const [over, setOver] = useState(null);             // { index, pos }
  const ref = useRef(null);
  const reorderRef = useRef(onReorder);
  useEffect(() => { reorderRef.current = onReorder; });
  const overRef = useRef(null);
  useEffect(() => { overRef.current = over; }, [over]);
  const pointerState = useRef(null);
  const pointerCleanup = useRef(null);

  const clear = () => { overRef.current=null;setDrag(null); setOver(null); setArmedId(null); };
  const commit = (from, o) => {
    if (!o || from == null) return;
    const to = finalIndex(from, o.index, o.pos);
    if (to !== from) reorderRef.current?.(from, to);
  };

  // pointer-events drag (touch / pen)
  function startPointerDrag(e, index, id) {
    if (!onReorder || e.pointerType === "mouse" || pointerState.current) return;
    const s = { index, id, pointerId:e.pointerId, ox: e.clientX, oy: e.clientY, active: false };
    pointerState.current = s;
    const find = (x, y) => {
      const els = document.elementsFromPoint ? document.elementsFromPoint(x, y) : [];
      for (const el of els) {
        const row = el.closest?.("[data-compact-row]");
        if (row && ref.current?.contains(row)) return { index: Number(row.getAttribute("data-row-index")), pos: dropPosition(row, y) };
      }
      return null;
    };
    const move = (ev) => {
      if(ev.pointerId!==s.pointerId)return;
      if (!s.active) {
        if (Math.hypot(ev.clientX - s.ox, ev.clientY - s.oy) < 5) return;
        s.active = true; setDrag({ from: index, id });
      }
      if (ev.clientY < 70) window.scrollBy?.(0, -14); else if (ev.clientY > window.innerHeight - 90) window.scrollBy?.(0, 14);
      const t = find(ev.clientX, ev.clientY);
      overRef.current=t;setOver(t);
    };
    const detach = () => {
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", cancel); window.removeEventListener("keydown", key, true);
      pointerState.current=null;pointerCleanup.current=null;
    };
    const finish = (doCommit) => {
      if(pointerState.current!==s)return;
      const o = overRef.current; const active = s.active;
      detach();clear();
      if (doCommit && active) commit(index, o);
    };
    const up = ev => {if(ev.pointerId===s.pointerId)finish(true);};
    const cancel = ev => {if(ev.pointerId===s.pointerId)finish(false);};
    const key = (ev) => { if (ev.key === "Escape") { ev.stopPropagation(); finish(false); } };
    pointerCleanup.current=detach;
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", cancel); window.addEventListener("keydown", key, true);
  }
  useEffect(() => () => { pointerCleanup.current?.(); }, []);

  const ctx = { enabled: Boolean(onReorder), armedId, setArmedId, drag, setDrag, over, setOver, clear, commit, startPointerDrag };
  return (
    <ListCtx.Provider value={ctx}>
      <ul ref={ref} aria-label={ariaLabel} data-testid={testId} {...listProps} data-compact-list className={`flex flex-col gap-px ${className}`}>{children}</ul>
    </ListCtx.Provider>
  );
}

/** Small square icon button used for every row action. */
export function RowIconButton({ label, icon: Icon, onClick, disabled, tone, pressed, expanded, testId, children }) {
  const toneCls = tone === "danger" ? "!text-[var(--color-coral)] hover:!bg-[var(--color-coral-soft)]" : tone === "primary" ? "text-[var(--color-indigo)] hover:bg-[var(--color-indigo-soft)]" : "text-[var(--color-ink-soft)] hover:bg-[var(--color-line)]/40";
  return (
    <button
      type="button" title={label} aria-label={label} disabled={disabled} onClick={onClick}
      aria-pressed={pressed === undefined ? undefined : pressed} aria-expanded={expanded === undefined ? undefined : expanded} data-testid={testId}
      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md disabled:opacity-30 disabled:hover:bg-transparent ${pressed ? "bg-[var(--color-indigo-soft)] !text-[var(--color-indigo)]" : ""} ${toneCls}`}
    >
      {Icon ? <Icon size={15} /> : children}
    </button>
  );
}

/**
 * Props: id, index (position in the list, needed for drag), lead (node before the chip, e.g. a checkbox), previewLabel / hidePreviewLabel (aria-labels of the eye), rowProps (extra attributes for the <li>, e.g. data-plain-block),
 * chip { label, tone, icon }, thumb (url), title, summary, badges [{ label, tone }], actions [{ key, label, icon, onClick, disabled, tone, pressed, expanded }],
 * onActivate (click on the summary), preview + previewOpen + onTogglePreview (adds the Eye action), editing + editor, muted (dashed, dimmed), noGrip.
 */
export function CompactRow({ id, index = 0, rowProps = {}, lead = null, previewLabel = "Preview", hidePreviewLabel = "Hide preview", chip, thumb, title, summary, badges = [], actions = [], onActivate, preview, previewOpen = false, onTogglePreview, editing = false, editor, muted = false, noGrip = false, children, className = "" }) {
  const list = useContext(ListCtx);
  const canDrag = Boolean(list?.enabled) && !noGrip;
  const dragging = list?.drag?.id === id && list?.drag?.id != null;
  const over = list?.over && list.over.index === index && !dragging ? list.over.pos : null;
  const Chip = chip?.icon;
  const showPreview = previewOpen && !editing && preview != null;

  const dragProps = canDrag ? {
    draggable: list.armedId === id,
    onDragStart: (e) => { try { e.dataTransfer?.setData("text/plain", String(index)); if (e.dataTransfer) e.dataTransfer.effectAllowed = "move"; } catch { /* ignore */ } list.setDrag({ from: index, id }); },
    onDragOver: (e) => { if (list.drag == null) return; e.preventDefault(); const pos = dropPosition(e.currentTarget, e.clientY); if (!list.over || list.over.index !== index || list.over.pos !== pos) list.setOver({ index, pos }); },
    onDrop: (e) => { e.preventDefault(); const from = list.drag?.from ?? Number(e.dataTransfer?.getData("text/plain")); const pos = dropPosition(e.currentTarget, e.clientY); list.clear(); if (Number.isFinite(from)) list.commit(from, { index, pos }); },
    onDragEnd: () => list.clear(),
  } : {};

  return (
    <li
      {...rowProps}
      {...dragProps}
      data-compact-row={id}
      data-row-index={index}
      data-drop={over || undefined}
      data-dragging={dragging || undefined}
      data-preview-open={showPreview || undefined}
      className={`relative rounded-md border bg-[var(--color-paper-raised)] ${muted ? "border-dashed border-[var(--color-line)] opacity-70" : "border-[var(--color-line)]"} ${dragging ? "opacity-40" : ""} ${over === "before" ? "before:pointer-events-none before:absolute before:-top-[3px] before:inset-x-0 before:z-10 before:h-[3px] before:rounded before:bg-[var(--color-indigo)]" : ""} ${over === "after" ? "after:pointer-events-none after:absolute after:-bottom-[3px] after:inset-x-0 after:z-10 after:h-[3px] after:rounded after:bg-[var(--color-indigo)]" : ""} ${className}`}
    >
      <div data-compact-row-main className={`flex ${ROW_HEIGHT_CLASS} items-center gap-1.5 px-1.5`}>
        {canDrag && (
          <span
            data-drag-handle title="Drag to reorder" aria-label="Drag to reorder" role="img"
            onMouseDown={() => list.setArmedId(id)} onMouseUp={() => list.setArmedId(null)}
            onPointerDown={(e) => list.startPointerDrag(e, index, id)}
            style={{ touchAction: "none" }}
            className="flex h-8 w-5 shrink-0 cursor-grab items-center justify-center text-[var(--color-ink-faint)] active:cursor-grabbing"
          ><GripVertical size={14} /></span>
        )}
        {lead}
        {chip && (
          <span data-testid="row-chip" className={`inline-flex h-6 max-w-[9rem] shrink-0 items-center gap-1 rounded px-1.5 text-[11px] font-semibold leading-none ${toneClass(chip.tone)}`} title={chip.label}>
            {Chip && <Chip size={12} aria-hidden="true" className="shrink-0" />}
            <span className={`truncate ${Chip ? "hidden sm:inline" : ""}`}>{chip.label}</span>
          </span>
        )}
        {thumb ? <ProtectedImage src={thumb} alt="" data-testid="row-thumb" className="h-7 w-7 shrink-0 rounded border border-[var(--color-line)] object-cover" /> : null}
        {onActivate ? (
          <button type="button" onClick={onActivate} data-testid="row-summary" className="elab-content elab-content-xs min-w-0 flex-1 truncate text-left leading-none text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]">
            {title && <span className="font-semibold text-[var(--color-ink)]">{title}</span>}{title && summary ? <span className="text-[var(--color-ink-faint)]"> · </span> : null}{summary}
          </button>
        ) : (
          <span data-testid="row-summary" className="elab-content elab-content-xs min-w-0 flex-1 truncate leading-none text-[var(--color-ink-soft)]">
            {title && <span className="font-semibold text-[var(--color-ink)]">{title}</span>}{title && summary ? <span className="text-[var(--color-ink-faint)]"> · </span> : null}{summary}
          </span>
        )}
        {children}
        {badges.length > 0 && (
          <span className="hidden shrink-0 items-center gap-1 md:flex">
            {badges.map((b) => <span key={b.label} className={`rounded px-1.5 py-0.5 text-[10px] font-semibold leading-none ${toneClass(b.tone)}`}>{b.label}</span>)}
          </span>
        )}
        <span className="flex shrink-0 items-center" data-testid="row-actions">
          {actions.filter((a) => !a.hidden).map((a) => (a.key === "__preview"
            ? (preview != null && <RowIconButton key="__preview" label={previewOpen ? hidePreviewLabel : previewLabel} icon={previewOpen ? EyeOff : Eye} onClick={onTogglePreview} pressed={previewOpen} expanded={previewOpen} testId="row-eye" />)
            : <RowIconButton key={a.key} label={a.label} icon={a.icon} onClick={a.onClick} disabled={a.disabled} tone={a.tone} pressed={a.pressed} expanded={a.expanded} testId={a.testId} />))}
          {preview != null && !actions.some((a) => a.key === "__preview") && (
            <RowIconButton label={previewOpen ? hidePreviewLabel : previewLabel} icon={previewOpen ? EyeOff : Eye} onClick={onTogglePreview} pressed={previewOpen} expanded={previewOpen} testId="row-eye" />
          )}
        </span>
      </div>
      {showPreview && <div data-testid="row-preview" className="elab-content elab-content-sm border-t border-[var(--color-line)] px-4 py-3">{preview}</div>}
      {editing && editor != null && <div className="border-t border-[var(--color-line)] p-3 sm:p-4">{editor}</div>}
    </li>
  );
}

/** Slim "add" bar used under / between rows. */
export function AddRowBar({ label = "Add", onClick, testId, children }) {
  return (
    <div className="relative">
      <button type="button" onClick={onClick} data-testid={testId} className="flex h-8 w-full items-center justify-center gap-1.5 rounded-md border border-dashed border-[var(--color-line)] text-xs font-semibold text-[var(--color-ink-soft)] hover:border-[var(--color-indigo)] hover:text-[var(--color-indigo)]">{label}</button>
      {children}
    </div>
  );
}
