// Admin-only client-side conversion. PDF.js is vendored, version 5.6.205 (Apache-2.0).
// Only page PNGs are delivered to teachers; PDF and Office originals are stored separately.
import { MAX_PAGES } from "./model.js";
const base = () => new URL((import.meta.env.BASE_URL || "/") + "vendor/pdfjs/", window.location.origin).href;
async function canvasBlob(canvas) {
  return new Promise((resolve,reject) => canvas.toBlob((b) => b ? resolve(b) : reject(new Error("Could not render page.")), "image/png"));
}
export async function renderPdf(file, onPage) {
  const root = base();
  const pdfjs = await import(/* @vite-ignore */ root + "pdf.min.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = root + "pdf.worker.min.mjs";
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false, enableXfa: false, cMapUrl: root + "cmaps/", cMapPacked: true, standardFontDataUrl: root + "standard_fonts/", wasmUrl: root + "wasm/" });
  try {
    const pdf = await task.promise;
    if (pdf.numPages < 1 || pdf.numPages > MAX_PAGES) throw new Error("PDF needs 1–" + MAX_PAGES + " pages.");
    for (let n = 1; n <= pdf.numPages; n++) {
      const p = await pdf.getPage(n); const v = p.getViewport({ scale: 1 });
      const scale = Math.min(8, 2400 / Math.max(v.width, v.height));
      const viewport = p.getViewport({ scale }); const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
      try { await p.render({ canvasContext: canvas.getContext("2d", { alpha: false }), canvas, viewport }).promise; await onPage(n, pdf.numPages, await canvasBlob(canvas), canvas.width, canvas.height); }
      finally { canvas.width = canvas.height = 0; p.cleanup(); }
    }
    return pdf.numPages;
  } finally { await task.destroy(); }
}
export async function renderImage(file, onPage) {
  const image = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 2400 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas"); canvas.width = Math.round(image.width * scale); canvas.height = Math.round(image.height * scale);
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
    await onPage(1, 1, await canvasBlob(canvas), canvas.width, canvas.height);
    canvas.width = canvas.height = 0;
  } finally { image.close(); }
  return 1;
}
export async function renderText(file, onPage) {
  const text = await file.text(); if (text.length > 300000) throw new Error("Text preview too long; provide a PDF copy.");
  const canvas = document.createElement("canvas"); canvas.width = 1400; canvas.height = 1950;
  const ctx = canvas.getContext("2d"); ctx.font = "28px sans-serif";
  const lines = [];
  for (const line of text.split(/\r?\n/)) {
    const chars = Array.from(line); let cur = "";
    for (const ch of chars) { if (cur && ctx.measureText(cur + ch).width > 1240) { lines.push(cur); cur = ""; } cur += ch; }
    lines.push(cur);
  }
  const perPage = 48, count = Math.max(1, Math.ceil(lines.length / perPage));
  if (count > MAX_PAGES) throw new Error("Text needs too many preview pages.");
  for (let n = 0; n < count; n++) {
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0,0,canvas.width,canvas.height); ctx.fillStyle = "#111827";
    lines.slice(n*perPage,(n+1)*perPage).forEach((l,i) => ctx.fillText(l,80,78+i*38));
    await onPage(n+1,count,await canvasBlob(canvas),canvas.width,canvas.height);
  }
  canvas.width = canvas.height = 0; return count;
}
