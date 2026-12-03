// Deck model. A deck = ordered slides. Slide types: text | image | question | steps | simulation.
// Master decks ship with the app (src/data/decks). A teacher's copy is stored per user (deckService).
export const SLIDE_TYPES = [
  { id: "text", label: "Text" }, { id: "image", label: "Image" }, { id: "question", label: "Question" },
  { id: "steps", label: "Step reveal" }, { id: "simulation", label: "Simulation" },
];
// Optional label on any slide: the stage of an inquiry lesson it belongs to. Content, not syllabus numbering, so decks stay reusable.
export const SLIDE_KINDS = [
  { id: "hook", label: "Inquiry question", tone: "#7c3aed" }, { id: "explore", label: "Explore", tone: "#0e7490" }, { id: "explain", label: "Explain", tone: "#1d5fd0" },
  { id: "worked", label: "Worked example", tone: "#b45309" }, { id: "check", label: "Check", tone: "#be123c" }, { id: "life", label: "Real life", tone: "#15803d" },
  { id: "activity", label: "Class activity", tone: "#c2410c" }, { id: "lab", label: "Lab", tone: "#0f766e" }, { id: "wrap", label: "Wrap-up", tone: "#475569" },
];
export const kindOf = (id) => SLIDE_KINDS.find((k) => k.id === id) ?? null;
export const uid = () => `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
export function newSlide(type = "text", extra = {}) {
  const base = { id: uid(), type, title: "", note: "" };
  if (type === "text") return { ...base, title: "New slide", bullets: ["Point one"], ...extra };
  if (type === "image") return { ...base, title: "Image", src: "", caption: "", ...extra };
  if (type === "question") return { ...base, title: "Question", prompt: "Type the question", answer: "Type the answer", ...extra };
  if (type === "steps") return { ...base, title: "Steps", steps: ["First step"], ...extra };
  if (type === "simulation") return { ...base, title: "Simulation", sim: "electrophilic-addition", start: null, ...extra };
  return base;
}
export const newId = () => (globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`);
export const cloneDeck = (deck, extra = {}) => ({ ...JSON.parse(JSON.stringify(deck)), masterId: deck.id, masterVersion: deck.version, id: newId(), custom: true, ...extra });
export function moveSlide(slides, from, to) {
  if (from === to || from < 0 || to < 0 || from >= slides.length || to >= slides.length) return slides;
  const a = slides.slice(); const [s] = a.splice(from, 1); a.splice(to, 0, s); return a;
}
export const removeSlide = (slides, i) => slides.filter((_, k) => k !== i);
export const duplicateSlide = (slides, i) => { const a = slides.slice(); a.splice(i + 1, 0, { ...JSON.parse(JSON.stringify(slides[i])), id: uid() }); return a; };
export const slideSummary = (s) => s.title || (s.type === "simulation" ? "Simulation" : "Slide");
