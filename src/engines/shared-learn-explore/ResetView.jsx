import { ZoomIn } from "lucide-react";
/** The ONE small camera control: drag empty space rotates, wheel / pinch zooms (in the stage); this puts the camera back. */
export default function ResetView({ onClick, testId = "cam-reset" }) {
  return (<button type="button" className="le-viewreset" onClick={onClick} aria-label="Reset the camera view" data-testid={testId}><ZoomIn size={16} aria-hidden="true" /> Reset view</button>);
}
