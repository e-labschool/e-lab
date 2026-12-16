import JSZip from "jszip";

// Printable Word documents (worksheets, exit tickets, lab sheets) carry the e-Lab logo in a two-cell header table;
// the second cell holds the title line.  When the admin switch is on, the teacher's school name is added in front of that line
// so their printouts read "<School> · <title>".  Pure helpers: the XML change is testable without a browser.
const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export const cleanHeaderText = (text) => String(text ?? "").replace(/[\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);

/** Header XML with the school name put before the first text run.  Idempotent: already-present name is left alone. */
export function addSchoolToHeaderXml(xml, school) {
  const name = cleanHeaderText(school);
  if (!name || !/<w:t[ >]/.test(xml)) return xml;
  if (xml.includes(`>${esc(name)}  ·  `) || xml.includes(`>${esc(name)} · `)) return xml;
  return xml.replace(/(<w:t(?:\s[^>]*)?>)/, (m) => `${m}${esc(name)}  ·  `);
}

/** Blob/ArrayBuffer of a .docx -> new Blob with every header part patched. Returns the original data if nothing could be patched. */
export async function addSchoolToDocx(data, school) {
  const name = cleanHeaderText(school);
  if (!name) return data;
  const zip = await JSZip.loadAsync(data);
  let changed = false;
  for (const path of Object.keys(zip.files).filter((n) => /^word\/header\d*\.xml$/.test(n))) {
    const xml = await zip.file(path).async("string");
    const next = addSchoolToHeaderXml(xml, name);
    if (next !== xml) { zip.file(path, next); changed = true; }
  }
  return changed ? zip.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }) : data;
}
