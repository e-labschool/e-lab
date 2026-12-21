import { ProtectedImage } from "../../../../components/image-viewer/ProtectedMedia.jsx";
import LearnBlockRenderer from "../../../../components/learn/LearnBlockRenderer.jsx";
import { SIMULATION_REGISTRY } from "../../../../data/learnBlockRegistry.jsx";

/** What the eye button shows under a row: the block as students see it (image big, rich text rendered ...).
 * Heavy / networked blocks (live simulation, video, quiz) get a light description instead of being started inside the editor. */
export default function BlockInlinePreview({ block, checkQuestions = [] }) {
  const c = block.content ?? {};
  const note = !block.visible ? <p className="mb-2 text-xs font-semibold text-[var(--color-amber)]">Hidden from students</p> : null;
  let body;
  if (block.block_type === "simulation") {
    body = <p className="text-sm text-[var(--color-ink-soft)]"><span className="font-semibold text-[var(--color-ink)]">{SIMULATION_REGISTRY[c.simulationId]?.label || "No simulation chosen"}</span>{c.simulationId ? <> (<code>{c.simulationId}</code>)</> : null} The live simulation starts on the student page; it is not run inside the editor.</p>;
  } else if (block.block_type === "video") {
    body = <p className="text-sm text-[var(--color-ink-soft)]">{c.caption ? <span className="font-semibold text-[var(--color-ink)]">{c.caption}. </span> : null}{c.url ? <>Video: <span className="break-all">{c.url}</span></> : "No video link yet."}</p>;
  } else if (block.block_type === "check_understanding") {
    body = checkQuestions.length ? <ol className="list-decimal pl-5 text-sm">{checkQuestions.map((q) => <li key={`${q.source_type}-${q.id}`}>{q.source_type === "manual" ? q.question_text : q.question_id}</li>)}</ol> : <p className="text-sm text-[var(--color-ink-faint)]">No questions yet.</p>;
  } else if (block.block_type === "image") {
    body = c.url ? (
      <figure>
        <ProtectedImage src={c.url} alt={c.alt || ""} data-testid="row-preview-image" className="max-h-[420px] max-w-full rounded-md border border-[var(--color-line)]" />
        {c.caption && <figcaption className="mt-1.5 text-sm text-[var(--color-ink-soft)]">{c.caption}</figcaption>}
      </figure>
    ) : <p className="text-sm text-[var(--color-ink-faint)]">No image chosen yet.</p>;
  } else {
    body = <LearnBlockRenderer block={block} inCell />;
  }
  return <>{note}{body}</>;
}
