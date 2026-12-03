import JSZip from "jszip";
import { SIM_STARTS } from "../../data/decks/simStarts.js";
import { SIMULATION_COMPONENTS } from "../../data/simulationEngineComponents.js";
import { SLIDE_KINDS, uid } from "./deckModel.js";

// Turns a PowerPoint file (made anywhere) into deck slides. Layout/animations are not carried over; text, pictures and speaker notes are.
// Speaker-note markers (one per line, optional) let the author add what PowerPoint cannot express:
//   SIM: <simulation id>: <starting example id>     -> a live simulation slide (the slide's own text is ignored)
//   KIND: hook | explore | explain | worked | check | life | activity | lab | wrap
//   TYPE: steps                                     -> the bullets become a reveal-one-at-a-time list
//   TYPE: question  + ANSWER: <text>                -> the bullets are the question; the answer is hidden until asked
// Every other note line stays as the teacher-only note.
import { IMPORT_HELP } from "./importHelp.js";
export { IMPORT_HELP };
const local = (n) => n.localName || n.nodeName.split(":").pop();
const kids = (el, name) => Array.from(el.childNodes).filter((n) => n.nodeType === 1 && local(n) === name);
const all = (el, name) => Array.from(el.getElementsByTagName("*")).filter((n) => local(n) === name);
const attr = (el, name) => el.getAttribute(name) ?? el.getAttribute(`r:${name}`) ?? Array.from(el.attributes).find((a) => a.name.split(":").pop() === name)?.value ?? null;
const dir = (p) => p.slice(0, p.lastIndexOf("/") + 1);
const norm = (base, target) => { const parts = (target.startsWith("/") ? target.slice(1) : dir(base) + target).split("/"); const out = []; for (const x of parts) { if (x === "..") out.pop(); else if (x !== ".") out.push(x); } return out.join("/"); };
const MIME = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", svg: "image/svg+xml" };

async function rels(zip, path, parse) { // relationships file for a part: { rId: {target, type} }
  const f = zip.file(`${dir(path)}_rels/${path.split("/").pop()}.rels`); const map = {}; if (!f) return map;
  for (const r of all(parse(await f.async("string")), "Relationship")) map[attr(r, "Id")] = { target: norm(path, attr(r, "Target")), type: (attr(r, "Type") || "").split("/").pop() };
  return map;
}
function paragraphs(sp) { // [{text, lvl}] for one shape
  const out = [];
  for (const p of all(sp, "p")) {
    const text = all(p, "t").map((t) => t.textContent).join("").replace(/\s+/g, " ").trim(); if (!text) continue;
    const pPr = kids(p, "pPr")[0]; out.push({ text, lvl: pPr ? Number(attr(pPr, "lvl") || 0) : 0 });
  }
  return out;
}
const phType = (sp) => { const ph = all(sp, "ph")[0]; return ph ? attr(ph, "type") || "body" : null; };

export async function importPptx(data, { parse, prepareImage, fileName = "Imported deck" }) {
  const zip = await JSZip.loadAsync(data); const warnings = [];
  const pres = zip.file("ppt/presentation.xml"); if (!pres) throw new Error("This does not look like a .pptx file (no presentation found).");
  const presRels = await rels(zip, "ppt/presentation.xml", parse); const order = all(parse(await pres.async("string")), "sldId").map((s) => presRels[s.getAttribute("r:id")]?.target).filter(Boolean);
  let title = fileName.replace(/\.pptx$/i, "");
  const core = zip.file("docProps/core.xml"); if (core) { const t = all(parse(await core.async("string")), "title")[0]?.textContent?.trim(); if (t) title = t; }
  const slides = []; let bytes = 0;
  for (let n = 0; n < order.length; n++) {
    const path = order[n]; const doc = parse(await zip.file(path).async("string")); const r = await rels(zip, path, parse); const label = `Slide ${n + 1}`;
    let heading = ""; const body = []; const images = [];
    for (const node of all(doc, "spTree")[0]?.childNodes ?? []) {
      if (node.nodeType !== 1) continue; const nm = local(node);
      if (nm === "sp") { const t = phType(node); const ps = paragraphs(node); if (!ps.length) continue; if (t === "title" || t === "ctrTitle") heading = heading || ps.map((p) => p.text).join(" "); else if (t !== "sldNum" && t !== "dt" && t !== "ftr") body.push(...ps); }
      else if (nm === "pic") { const emb = all(node, "blip")[0]; const rel = emb && r[attr(emb, "embed")]; const f = rel && zip.file(rel.target); if (f) { const ext = rel.target.split(".").pop().toLowerCase(); const u8 = await f.async("uint8array"); bytes += u8.length; images.push(await prepareImage(u8, MIME[ext] || "image/png", ext)); } else if (emb) warnings.push(`${label}: a picture could not be read.`); }
    }
    if (!heading && body.length) heading = body.shift().text; else if (!heading) heading = label;
    const noteRel = Object.values(r).find((x) => x.type === "notesSlide"); const noteLines = [];
    if (noteRel && zip.file(noteRel.target)) { const nd = parse(await zip.file(noteRel.target).async("string")); for (const sp of all(nd, "sp")) { if (phType(sp) === "body") for (const p of paragraphs(sp)) noteLines.push(p.text); } }
    const meta = { sim: null, kind: null, type: null, answer: null }; const keep = [];
    for (const line of noteLines) { const m = /^(SIM|KIND|TYPE|ANSWER)\s*:\s*(.+)$/i.exec(line); if (!m) { keep.push(line); continue; } const k = m[1].toLowerCase(); meta[k] = m[2].trim(); }
    const slide = { id: uid(), title: heading, note: keep.join("\n") };
    if (meta.kind) { const k = meta.kind.toLowerCase(); if (SLIDE_KINDS.some((x) => x.id === k)) slide.kind = k; else warnings.push(`${label}: unknown KIND “${meta.kind}”.`); }
    if (meta.sim) {
      const [simId, start = ""] = meta.sim.split(":").map((x) => x.trim());
      if (!SIMULATION_COMPONENTS[simId]) { warnings.push(`${label}: simulation “${simId}” does not exist. Left as a text slide; pick the simulation in the editor.`); }
      else { if (start && !(SIM_STARTS[simId] ?? []).some((x) => x.id === start)) warnings.push(`${label}: “${start}” is not a starting example of ${simId}; it will open on its default screen.`); slides.push({ ...slide, type: "simulation", sim: simId, start: start && (SIM_STARTS[simId] ?? []).some((x) => x.id === start) ? start : null }); continue; }
    }
    const lines = body.map((p) => (p.lvl > 0 ? `– ${p.text}` : p.text));
    if ((meta.type || "").toLowerCase() === "steps") { slides.push({ ...slide, type: "steps", steps: lines.length ? lines : ["(add steps)"] }); continue; }
    if ((meta.type || "").toLowerCase() === "question") { slides.push({ ...slide, type: "question", prompt: lines.join(" ") || heading, answer: meta.answer || "(add the answer)" }); if (!meta.answer) warnings.push(`${label}: question without an ANSWER line.`); continue; }
    if (!lines.length && images.length) { slides.push({ ...slide, type: "image", src: images[0], caption: "", ...(images.length > 1 ? { images: images.slice(1) } : {}) }); continue; }
    slides.push({ ...slide, type: "text", bullets: lines.length ? lines : [""], ...(images.length ? { images } : {}) });
  }
  if (!slides.length) throw new Error("No slides were found in this file.");
  if (bytes > 8 * 1024 * 1024) warnings.push(`Pictures total ${(bytes / 1048576).toFixed(1)} MB before compression; very large decks can be slow to open.`);
  return { title, slides, warnings };
}

// Browser-only: shrink a picture to at most 1280 px wide (PNG stays PNG so transparent diagrams keep their transparency).
export async function prepareImageInBrowser(u8, mime) {
  if (mime === "image/svg+xml" || mime === "image/gif") return `data:${mime};base64,${btoa(Array.from(u8, (c) => String.fromCharCode(c)).join(""))}`;
  const bmp = await createImageBitmap(new Blob([u8], { type: mime })); const k = Math.min(1, 1280 / bmp.width);
  const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  return mime === "image/png" ? c.toDataURL("image/png") : c.toDataURL("image/jpeg", 0.85);
}
