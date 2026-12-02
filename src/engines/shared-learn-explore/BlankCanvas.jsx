// A COMPLETELY BLANK canvas: nothing is drawn until a tile is dropped on it.  `data-le-drop` marks the drop target for the Tray.  Only the (soft) message is shown, no guide lines.
export default function BlankCanvas({ message = "Blank canvas: drag a tile from the tray", testId = "le-blank", className = "", children }) {
  return (<div className={`le-blank ${className}`} data-le-drop="1" data-testid={testId} role="region" aria-label="Blank canvas">{children}<p className="le-blankmsg" data-testid="le-blankmsg">{message}</p></div>);
}
