import { isFullOnly, SPAN_PRESETS } from "../../../../lib/blockLayout.js";
import { blockText, firstLine, stripHtml } from "../../../../lib/learnMeta.js";

/** Height of one canvas / preview row, in px. A block's height is rows * UNIT. */
export const UNIT = 28;
export const GAP = 8;
/** A tile never contains more than this many characters of a block's text: the rest is not in the DOM at all. */
export const PREVIEW_CHARS = 220;
export const canShareRow = (block) => !isFullOnly(block?.block_type);

export const WIDTH_LABELS = { 3: "¼", 4: "⅓", 5: "5/12", 6: "½", 7: "7/12", 8: "⅔", 12: "Full" };
export const QUICK_WIDTHS = [3, 4, 6, 8, 12];
export const WIDTH_PRESETS = SPAN_PRESETS;
export const DEVICES = { phone: { label: "Phone", px: 390 }, tablet: { label: "Tablet", px: 768 }, desktop: { label: "Desktop", px: null } };

/** What a compact tile shows: { kind, title, text (clamped), thumb, more }. */
export function tilePreview(block, { checkCount = 0 } = {}) {
  const c = block?.content && typeof block.content === "object" ? block.content : {};
  const full = blockText(block);
  const text = full.length > PREVIEW_CHARS ? `${full.slice(0, PREVIEW_CHARS).trimEnd()}…` : full;
  const title = firstLine(block, 70);
  const thumb = block?.block_type === "image" ? c.url || "" : typeof c.imageUrl === "string" ? c.imageUrl : "";
  let kind = "text";
  if (block?.block_type === "image") kind = "image";
  else if (block?.block_type === "simulation") kind = "simulation";
  else if (block?.block_type === "check_understanding") kind = "question";
  else if (["video", "molecule_3d", "page_break", "topic_link"].includes(block?.block_type)) kind = "media";
  const label = kind === "simulation" ? String(c.simulationId || "Choose a simulation").replace(/-/g, " ") : kind === "question" ? `${checkCount} question${checkCount === 1 ? "" : "s"}` : block?.block_type === "page_break" ? "Page break" : block?.block_type === "video" ? c.url ? "Video" : "Add a video link" : kind === "image" && !c.url ? "Choose an image" : "";
  return { kind, title, text: kind === "text" ? text : c.caption ? stripHtml(c.caption).slice(0, PREVIEW_CHARS) : "", thumb, label, more: full.length > PREVIEW_CHARS };
}

export function searchText(block, label) {
  return `${label?.typeLabel ?? ""} ${block?.block_type} ${blockText(block)}`.toLowerCase();
}
export function matchesQuery(block, label, query) {
  const q = String(query || "").trim().toLowerCase();
  return !q || searchText(block, label).includes(q);
}

// ---------------------------------------------------------------------------------------------------------
// One-line row summaries for the compact block list (see src/components/admin/CompactRow.jsx).
// ---------------------------------------------------------------------------------------------------------
const NAMED = { nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", minus: "−", times: "×", divide: "÷", plusmn: "±", deg: "°", rarr: "→", larr: "←", harr: "↔", rlhar: "⇌", Delta: "Δ", delta: "δ", alpha: "α", beta: "β", gamma: "γ", sigma: "σ", pi: "π", mu: "μ", lambda: "λ", ne: "≠", le: "≤", ge: "≥", asymp: "≈", middot: "·", hellip: "…", ndash: "–", mdash: "—" };
const SUP = { 0: "\u2070", 1: "\u00B9", 2: "\u00B2", 3: "\u00B3", 4: "\u2074", 5: "\u2075", 6: "\u2076", 7: "\u2077", 8: "\u2078", 9: "\u2079", "+": "\u207A", "-": "\u207B", "\u2212": "\u207B" };
const SUB = { 0: "\u2080", 1: "\u2081", 2: "\u2082", 3: "\u2083", 4: "\u2084", 5: "\u2085", 6: "\u2086", 7: "\u2087", 8: "\u2088", 9: "\u2089", "+": "\u208A", "-": "\u208B" };
const script = (map, body) => { const out = [...body].map((ch) => map[ch]); return out.every(Boolean) ? out.join("") : null; };
/** Light, display-only tidy of the e-Lab plain-text chemistry notation for ONE line (x^-3 -> x\u207B\u00B3, H_2 -> H\u2082, \\times -> \u00D7). Storage is never touched. */
export function tidyNotation(text) {
  return String(text)
    .replace(/\\\(|\\\)|\\\[|\\\]/g, "")
    .replace(/\\times/g, "\u00D7").replace(/\\cdot/g, "\u00B7").replace(/\\(?:rightarrow|to)\b/g, "\u2192").replace(/\\Delta/g, "\u0394").replace(/->/g, "\u2192")
    .replace(/\^\{([^}]*)\}|\^([+\u2212-]?\d+[+-]?)/g, (m, a, b) => script(SUP, a ?? b) ?? m)
    .replace(/_\{([^}]*)\}|_(\d+)/g, (m, a, b) => script(SUB, a ?? b) ?? m);
}
/** Plain one-line text from rich-text HTML: <sub>/<sup> stay attached to their element ("H2SO4" not "H 2 SO 4"), entities are decoded. */
export function inlineText(html) {
  return String(html ?? "")
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/?(sub|sup|span|b|i|u|em|strong|a|font|mark|code)\b[^>]*>/gi, "")
    .replace(/<br\s*\/?>/gi, " ").replace(/<[^>]*>/g, " ")
    .replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (m, n) => {
      if (n[0] === "#") { const cp = n[1] === "x" || n[1] === "X" ? parseInt(n.slice(2), 16) : parseInt(n.slice(1), 10); try { return String.fromCodePoint(cp); } catch { return m; } }
      return NAMED[n] ?? m;
    })
    .replace(/\s+/g, " ").trim();
}
const fileName = (url) => {
  if (!url || /^data:/.test(url)) return "";
  try { const last = decodeURIComponent(new URL(url, "http://x").pathname.split("/").filter(Boolean).pop() || ""); return last.replace(/^\d{10,}[-_]/, ""); } catch { return ""; }
};
const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

/** { title, summary, thumb } for the one-line row of a block. Image: file name / alt text + thumbnail; Rich Text: title + first words; Simulation: its title. */
export function rowSummary(block, { checkCount = 0, simulationTitle = "" } = {}) {
  const c = block?.content && typeof block.content === "object" ? block.content : {};
  const t = (v) => tidyNotation(inlineText(typeof v === "string" ? v : ""));
  switch (block?.block_type) {
    case "rich_text": return { title: t(c.title), summary: clip(t(c.html), 140), thumb: typeof c.imageUrl === "string" ? c.imageUrl : "" };
    case "image": return { title: t(c.alt) || fileName(c.url) || (c.url ? "Image" : "No image chosen"), summary: clip(t(c.caption), 100), thumb: c.url || "" };
    case "video": return { title: t(c.caption) || (c.url ? fileName(c.url) || "Video" : "No video link"), summary: "", thumb: "" };
    case "simulation": return { title: simulationTitle || (c.simulationId ? String(c.simulationId).replace(/-/g, " ") : "Choose a simulation"), summary: "", thumb: "" };
    case "check_understanding": return { title: `${checkCount} question${checkCount === 1 ? "" : "s"}`, summary: "", thumb: "" };
    case "page_break": return { title: t(c.label) || "Page break", summary: "", thumb: "" };
    case "equation": return { title: clip(t(c.markup), 120), summary: "", thumb: "" };
    case "key_idea": case "common_mistake": return { title: "", summary: clip(t(c.text), 160), thumb: "" };
    case "definition": return { title: t(c.term), summary: clip(t(c.definition), 140), thumb: "" };
    case "real_life": return { title: t(c.title), summary: clip(t(c.content), 140), thumb: typeof c.imageUrl === "string" ? c.imageUrl : "" };
    case "worked_example": return { title: "", summary: clip(t(c.question), 160), thumb: "" };
    case "reveal_think": return { title: t(c.prompt), summary: clip(t(c.reveal), 120), thumb: "" };
    case "practical": return { title: t(c.aim), summary: clip(t(c.method), 120), thumb: "" };
    case "topic_link": return { title: t(c.label) || t(c.targetCode), summary: "", thumb: "" };
    default: { const p = tilePreview(block, { checkCount }); return { title: inlineText(p.title), summary: clip(inlineText(p.text), 140), thumb: p.thumb }; }
  }
}

/** Chip colour per block type. */
export const BLOCK_TONES = {
  rich_text: "indigo", real_life: "indigo",
  image: "violet", video: "violet", molecule_3d: "violet",
  simulation: "teal", equation: "teal",
  key_idea: "amber", definition: "amber", common_mistake: "coral", reveal_think: "amber",
  worked_example: "green", practical: "green", data_graph: "green", compare_contrast: "green",
  check_understanding: "coral", page_break: "neutral", topic_link: "neutral",
};
