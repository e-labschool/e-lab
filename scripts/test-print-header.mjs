import fs from "node:fs"; import JSZip from "jszip";
import { addSchoolToHeaderXml, addSchoolToDocx, cleanHeaderText } from "../src/lib/printHeader.js";
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log("  ok  ", m); } else { fail++; console.log("  FAIL", m); } };
const xml = '<w:hdr><w:tbl><w:tr><w:tc/><w:tc><w:p><w:r><w:t>Title  ·  Session 1</w:t></w:r></w:p></w:tc></w:tr></w:tbl></w:hdr>';
const out = addSchoolToHeaderXml(xml, "Candor School");
ok(out.includes("<w:t>Candor School  ·  Title  ·  Session 1</w:t>"), "school name goes before the title line");
ok(addSchoolToHeaderXml(out, "Candor School") === out, "applying twice changes nothing");
ok(addSchoolToHeaderXml(xml, "") === xml && addSchoolToHeaderXml(xml, "   ") === xml, "empty name leaves the header alone");
ok(addSchoolToHeaderXml(xml, "A & B <School>").includes("A &amp; B &lt;School&gt;  ·  Title"), "special characters are escaped");
ok(cleanHeaderText("  x\n\ty  ") === "x y" && cleanHeaderText("a".repeat(300)).length === 120, "name is tidied and capped at 120");
const z = new JSZip(); z.file("word/header1.xml", xml); z.file("word/document.xml", "<w:document/>");
const buf = await z.generateAsync({ type: "nodebuffer" });
const blob = await addSchoolToDocx(buf, "Candor School");
const back = await JSZip.loadAsync(Buffer.from(await blob.arrayBuffer()));
ok((await back.file("word/header1.xml").async("string")).includes("Candor School"), "docx header patched, other parts kept");
ok((await back.file("word/document.xml").async("string")) === "<w:document/>", "document body untouched");
const real = process.argv[2];
if (real && fs.existsSync(real)) { const b2 = await addSchoolToDocx(fs.readFileSync(real), "Test School"); const r = await JSZip.loadAsync(Buffer.from(await b2.arrayBuffer())); ok((await r.file("word/header1.xml").async("string")).includes("Test School  ·  "), "real bundle worksheet patched"); }
console.log(`\nprint-header: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
