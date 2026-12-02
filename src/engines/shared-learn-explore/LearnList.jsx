// LEARN: a left list with ONE example per button, in a fixed order.  The one chosen last is solid, the next one in the order is outlined and tagged "next"; students may click
// any.  The big NEXT bar under the canvas (NextBar) is the primary way through the same order.  items: [{ id, label, sub?, group? }] (a new `group` starts a small heading).
export default function LearnList({ title, subtitle = "pick one example", items, sel = -1, onPick, busy = false, note, testId = "le-learnlist", ariaLabel }) {
  const n = items.length; const next = sel < 0 ? (n ? 0 : null) : sel + 1 < n ? sel + 1 : null; let lastGroup = null;
  return (
    <aside className="le-learnlist" data-testid={testId} aria-label={ariaLabel ?? `${title}: choose one example`}>
      <div className="le-ll-head"><b>{title}</b><span className="le-ll-sub">{subtitle}</span>
</div>
      <ol className="le-ll-list">
        {items.map((it, i) => { const head = it.group && it.group !== lastGroup ? it.group : null; lastGroup = it.group ?? lastGroup;
          return (<li key={it.id}>{head && <h4 className="le-ll-grp">{head}</h4>}<button type="button" className={"le-exbtn" + (i === sel ? " is-sel" : "") + (i === next ? " is-next" : "")} aria-pressed={i === sel} data-testid={`learn-item-${it.id}`} data-next={i === next ? "1" : "0"} onClick={() => onPick(i)}>{it.label}{it.sub && <small>{it.sub}</small>}{i === next && <span className="le-nexttag">next</span>}</button></li>); })}
      </ol>
      {note && <p className="le-ll-note">{note}</p>}
      <span className="le-sr" aria-live="polite">{busy ? "Playing" : ""}</span>
    </aside>);
}
