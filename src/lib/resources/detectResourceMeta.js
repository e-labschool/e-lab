import JSZip from "jszip";
import { TOPICS } from "../../data/questions/unitMeta.js";

// Guesses a resource's details from the dropped file so the admin only checks, not types.
// Everything here is a suggestion: the form fields stay editable and the admin can overwrite any of them.
// Filename is always used; for .pptx/.docx the document title and the first slides/paragraphs are read as well.
// (PDF: filename only; reading PDF text needs a PDF parser the project does not include yet.)

const KIND_RULES = [ // first match wins; order matters (a lab worksheet is a lab)
  ["Lab Practical", /\b(lab|practical|experiment|investigation|prac)\b/i],
  ["Questions", /\b(quiz|questions?|test|exam|exit[- ]?tickets?|mcq|past[- ]?paper|assessment)\b/i],
  ["Worksheet", /\b(worksheets?|work[- ]?sheets?|ws|handout|activity|task)\b/i],
  ["Notes", /\b(notes?|summary|summaries|revision|study[- ]?guide)\b/i],
  ["Presentation", /\b(slides?|ppt|presentation|deck|lesson)\b/i],
];
const EXT_KIND = { pptx: "Presentation", xlsx: "Data", docx: "Worksheet", pdf: "Worksheet" };

export const shortCode = (t) => `${t.unitCode[0]}${t.unitCode.slice(1)}.${t.subtopic.split(".")[1]}`; // "R3.4"
const byCode = (code) => TOPICS.find((t) => shortCode(t) === code);

function findSubtopic(text) {
  const hits = [];
  // "R3.4", "R 3.4", "Reactivity 3.4", "Structure 1.2"
  for (const m of text.matchAll(/\b(S|R|Structure|Reactivity)\s?(\d)\.(\d{1,2})\b/gi)) {
    const t = byCode(`${m[1][0].toUpperCase()}${m[2]}.${m[3]}`); if (t && !hits.includes(t)) hits.push(t);
  }
  if (hits.length) return { topic: hits[0], by: "code" };
  // otherwise: the sub-topic whose title shares the most distinctive words with the text, if there is a clear winner
  const stop = new Set(["of", "and", "the", "in", "to", "a", "an", "for", "on", "with", "reactions", "models", "introduction", "matter"]);
  const words = (s) => new Set(s.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter((w) => w.length > 3 && !stop.has(w)));
  const have = words(text); let best = null; let second = 0; let bestScore = 0;
  for (const t of TOPICS) { const tw = words(t.topicTitle); let score = 0; for (const w of tw) if (have.has(w)) score++; const ratio = tw.size ? score / tw.size : 0; const s = score + ratio; if (s > bestScore) { second = bestScore; bestScore = s; best = { t, score, ratio }; } else if (s > second) second = s; }
  if (best && best.score >= 2 && best.ratio >= 0.5 && bestScore - second >= 0.5) return { topic: best.t, by: "title" };
  return null;
}
function cleanTitle(name) {
  let t = name.replace(/\.[a-z0-9]+$/i, "").replace(/[_]+/g, " ").replace(/\s*[-–—]\s*/g, " – ").replace(/\s+/g, " ").trim();
  t = t.replace(/^(S|R)\s?\d\.\d{1,2}\s*[–:.-]?\s*/i, "").replace(/^((SL|HL)(\s*(&|and)?\s*(SL|HL))?)\s*[–:.-]?\s+/i, "").replace(/\s*\((\d+|copy|final|v\d+)\)$/i, "").trim();
  return t ? t[0].toUpperCase() + t.slice(1) : name;
}
const xmlText = (xml) => xml.replace(/<a:p[ >]/g, "\n<a:p ").replace(/<w:p[ >]/g, "\n<w:p ").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+\n/g, "\n");

async function peek(data, ext) { // { title, text } from inside an Office file; empty on any problem
  try {
    const zip = await JSZip.loadAsync(data); const out = { title: "", text: "" };
    const core = zip.file("docProps/core.xml"); if (core) out.title = (/<dc:title>([^<]*)<\/dc:title>/.exec(await core.async("string"))?.[1] ?? "").trim();
    if (ext === "pptx") { for (const n of [1, 2, 3]) { const f = zip.file(`ppt/slides/slide${n}.xml`); if (f) out.text += "\n" + xmlText(await f.async("string")); } }
    else if (ext === "docx") { const f = zip.file("word/document.xml"); if (f) out.text = xmlText(await f.async("string")).slice(0, 3000); }
    return out;
  } catch { return { title: "", text: "" }; }
}

export function detectFromName(name, extraText = "", docTitle = "") {
  const ext = (name.split(".").pop() || "").toLowerCase(); const base = name.replace(/\.[a-z0-9]+$/i, "").replace(/[_]+/g, " ");
  const all = `${base} ${docTitle} ${extraText}`; const notes = [];
  let kind = KIND_RULES.find(([, re]) => re.test(base))?.[1] && KIND_RULES.find(([, re]) => re.test(base))[0];
  let kindBy = kind ? "name" : null;
  if (!kind) { kind = KIND_RULES.find(([, re]) => re.test(docTitle))?.[0]; if (kind) kindBy = "title"; }
  if (!kind) { kind = EXT_KIND[ext] ?? "Other"; kindBy = "file type"; }
  const sub = findSubtopic(`${base} ${docTitle}`) ?? findSubtopic(all);
  const level = /\bHL\b/.test(base) && /\bSL\b/.test(base) ? "SL & HL" : /\bHL\b/.test(base) ? "HL" : /\bSL\b/.test(base) ? "SL" : "";
  const audience = /\bstudents?\b/i.test(base) && !/\bteachers?\b/i.test(base) ? "both" : "teacher";
  const title = docTitle && docTitle.length > 3 && !/^(powerpoint|presentation\d*|document\d*|untitled)/i.test(docTitle) ? docTitle : cleanTitle(name);
  if (kindBy === "file type") notes.push(`Kind taken from the file type (${ext}); change it if this is something else.`);
  return {
    title, resource_type: kind, audience, level,
    topic: sub?.topic.unit ?? "", subtopic: sub?.topic.topicCode ?? "", topicShort: sub ? shortCode(sub.topic) : "",
    by: { kind: kindBy, topic: sub?.by ?? null }, notes,
  };
}

export async function detectResourceMeta(file) { // browser: a File
  const ext = (file.name.split(".").pop() || "").toLowerCase(); let inside = { title: "", text: "" };
  if (ext === "pptx" || ext === "docx") inside = await peek(await file.arrayBuffer(), ext);
  return detectFromName(file.name, inside.text, inside.title);
}
export const _peekForTests = peek;
