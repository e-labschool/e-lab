// The compact comparison table beneath the workspace.  `cols` = [{ key, head }], `rows` = [{ label, cells: [node...], hide }].
export default function CompareTable({ cols, rows, caption, testId = "compare-table" }) {
  return (
    <div className="iso-table-wrap" data-testid={testId}>
      <table className="iso-table"><caption className="iso-sr">{caption ?? "Molecule comparison"}</caption>
        <thead><tr><th scope="col">Property</th>{cols.map((c) => <th scope="col" key={c.key}>{c.head}</th>)}</tr></thead>
        <tbody>{rows.filter((r) => !r.hide).map((r) => (<tr key={r.label}><th scope="row">{r.label}</th>{r.cells.map((c, i) => <td key={i}>{c ?? "—"}</td>)}</tr>))}</tbody></table>
    </div>);
}
