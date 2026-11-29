import { ORDER_WORD } from "./builderTiles.js";

// The model-kit palette: every tile is drawn like the 3D model (charcoal carbon ball, white hydrogen ball with a grey rim, grey sticks), so
// a tile is literally "the piece you are about to add".  Tiles are dragged with pointer events (finger, pen or mouse), or tapped / activated
// from the keyboard to add the piece to the selected carbon.  Nothing here depends on hover.
const STICK = "#98a2b6";
export function TileArt({ el, order, width = 76, className = "" }) {
  const r = el === "C" ? 17 : 11; const cx = 28; const ys = order === 1 ? [30] : order === 2 ? [25, 35] : [22, 30, 38]; const sw = order === 1 ? 7 : order === 2 ? 5 : 4;
  return (
    <svg className={"hc-tileart " + className} viewBox="0 0 84 60" width={width} height={(width * 60) / 84} aria-hidden="true" focusable="false">
      {ys.map((y) => <line key={y} x1={cx + (el === "C" ? 6 : 4)} y1={y} x2="76" y2={y} stroke={STICK} strokeWidth={sw} strokeLinecap="round" />)}
      <circle cx={cx} cy="30" r={r} fill={el === "C" ? "#2b2f36" : "#ffffff"} stroke={el === "C" ? "#14171c" : "#8d97b0"} strokeWidth={el === "C" ? 1.5 : 2.5} />
      {el === "C" && <ellipse cx={cx - 6} cy="23" rx="5" ry="3.2" fill="#fff" opacity="0.18" />}
    </svg>
  );
}

export default function BuilderPalette({ tiles, armed, onPointerDown, onActivate, dragId }) {
  return (
    <div className="hc-tiles" role="group" aria-label="Model kit: drag a piece onto the model" data-testid="palette">
      {tiles.map((t) => (
        <button key={t.id} type="button" className={"hc-tile" + (armed === t.id ? " is-armed" : "") + (dragId === t.id ? " is-dragging" : "")} data-testid={`tile-${t.id}`} aria-pressed={armed === t.id}
          aria-label={`${t.label}: drag onto a bonding position, or activate to add to the selected carbon`} title={`${t.label}. Drag it onto a blue bonding position (or tap it to add to the selected carbon).`}
          onPointerDown={(e) => onPointerDown(e, t)} onClick={(e) => { if (e.detail === 0) onActivate(t); }} onContextMenu={(e) => e.preventDefault()}>
          <TileArt el={t.el} order={t.order} />
          <span className="hc-tilelbl">{t.caption}<small>{t.sub}</small></span>
        </button>
      ))}
    </div>
  );
}
export { ORDER_WORD };
