// Turns a lesson's blocks into the single list of screens the presenter steps through (Back / Next, item by item).
//   deck -> one screen per slide; simulation -> one screen with the simulation; resource -> one screen with an Open button; questions -> one screen listing them; anything else -> its title and text.
// A block whose source has gone is skipped here (the ready screen has already warned about it).
export async function buildSteps(blocks, { getDeck, questions = [], simIds = null, libraryFiles = new Map() }) {
  const steps = [];
  for (const b of blocks) {
    if (b.student_facing === false) continue;
    const o = b.content?.open; const base = { blockId: b.id, blockTitle: b.title, blockType: b.block_type, minutes: b.duration_minutes || 0 };
    if (o?.type === "deck") {
      const deck = await getDeck(o.id); if (!deck) continue;
      (deck.slides ?? []).forEach((slide, i) => steps.push({ ...base, kind: "slide", slide, deckId: deck.id, label: `${deck.title} · ${i + 1}/${deck.slides.length}` }));
    } else if (o?.type === "lesson-library") {
      const f=libraryFiles.get(o.id);
      if(!f||f.private||!Number.isInteger(f.previewCount)||f.previewCount<1||f.previewCount>120)continue;
      for(let page=1;page<=f.previewCount;page++)steps.push({...base,kind:"library-page",fileId:f.id,page,pageCount:f.previewCount,topicLocked:f.topicLocked,totalPages:f.totalPages,label:b.title,libraryRole:f.role});
    } else if (o?.type === "sim") { if (simIds && !simIds.has(o.id)) continue; steps.push({ ...base, kind: "sim", simId: o.id, label: b.title }); }
    else if (o?.type === "resource") { if (!b.content?.resource) continue; steps.push({ ...base, kind: "file", resource: b.content.resource, label: b.title }); }
    else if (o?.type === "questions") { const list = (o.ids ?? []).map((id) => questions.find((q) => q.id === id)).filter(Boolean); steps.push({ ...base, kind: "questions", questions: list, label: b.title }); }
    else steps.push({ ...base, kind: "text", body: b.content?.body ?? "", label: b.title });
  }
  return steps;
}
/** Where each block starts in the step list, for the filmstrip grouped by block. */
export const blockStarts = (steps) => steps.reduce((acc, s, i) => { if (!acc.length || acc[acc.length - 1].blockId !== s.blockId) acc.push({ blockId: s.blockId, title: s.blockTitle, type: s.blockType, index: i }); return acc; }, []);
