import assert from "node:assert/strict";
import JSZip from "jszip";
import {buildSessions,checkPath,describePath,groupSessionFiles,topicFolders,validateEntries,MAX_FILE_BYTES,fold} from "../src/lib/lesson-library/model.js";
import {readZip,verifyFile} from "../src/lib/lesson-library/import.js";
const base="Structure 1/S1.1 - Matter, Classification/";
const entries=[
  base+"Session 1 - Matter, elements, compounds and mixtures/PPT-SL&HL - Session 1.pptx",
  base+"Session 1 - Matter, elements, compounds and mixtures/PPT-SL&HL - Session 1.pdf",
  base+"Session 1 - Matter, elements, compounds and mixtures/WS-SL&HL - Session 1.docx",
  base+"Session 2 - States/NOTES-SL&HL - Session 2.docx",
  base+"Session 10 - Example/ET-HL - Session 10.docx",
  "Structure 1/S1.1 - Separation/Session 1 - Filtration/PPT-SL&HL - Session 1.pdf",
  "Structure 1/INDEX - full presentation titles.txt",
];
const verified=validateEntries(entries.map(path=>({path,size:100}))).accepted;
assert.equal(verified.length,7);
assert.equal(verified[0].role,"slides");
assert.equal(verified[0].level,"SL & HL");
assert.equal(verified[0].syllabus_code,"S1.1");
assert.equal(verified[6].role,"index");
assert.equal(verified[0].relative_path,entries[0]);
assert.equal(verified[0].session_path,base+"Session 1 - Matter, elements, compounds and mixtures");
const rows=verified.map((r,i)=>({...r,id:String(i),preview_count:r.extension==="pdf"?2:0}));
rows[0].preview_owner_id="1";
const sessions=buildSessions(rows);
assert.equal(sessions.length,4);
assert.equal(sessions[0].files.length,3);
assert.match(sessions[1].name,/^Session 2/);assert.match(sessions[2].name,/^Session 10/);
const tree=topicFolders(sessions);
assert.equal(tree.children[0].children.length,2);
assert.equal(groupSessionFiles(sessions[0].files).length,2);
assert.equal(groupSessionFiles(sessions[0].files)[0].preview.id,"1");
assert.throws(()=>validateEntries([{path:entries[0],size:100}], [entries[0].toUpperCase()]),/Duplicate path/);
assert.throws(()=>validateEntries([{path:"Structure 1/A.pdf",size:100},{path:"structure 1/B.pdf",size:100}]),/Conflicting folder/);
assert.throws(()=>validateEntries([{path:"A.pdf",size:MAX_FILE_BYTES+1}]),/25 MB/);
for(const p of ["../a.pdf","/a.pdf","C:/a.pdf","a\\b.pdf","x//z.pdf","x/./z.pdf","bad\u0000.pdf"])assert.throws(()=>checkPath(p));
assert.equal(validateEntries([{path:"Good.pdf",size:10},{path:"bad.exe",size:10}]).skipped.length,1);
assert.equal(fold("Cafe\u0301"),fold("CAFÉ"));
assert.equal(describePath("Unit/Topic/Session 1/subfolder/WS.docx").session_path,"Unit/Topic/Session 1");
const zip=new JSZip();zip.file(entries[1],"%PDF-1.7\nexample");zip.file(entries[6],"Index");
const file=new File([await zip.generateAsync({type:"uint8array"})],"library.zip");
const r=await readZip(file);assert.deepEqual(r.accepted.map(x=>x.relative_path),[entries[1],entries[6]]);
assert.equal((await r.accepted[0].load()).name,"PPT-SL&HL - Session 1.pdf");
await verifyFile(await r.accepted[0].load(),"pdf");
await assert.rejects(verifyFile(new File(["not a pdf"],"forged.pdf"),"pdf"),/does not match/);
const evil=new JSZip();evil.file("../escape.pdf","%PDF-1.7\nexample");
await assert.rejects(readZip(new File([await evil.generateAsync({type:"uint8array"})],"bad.zip")),/Unsafe ZIP entry|Invalid folder/);
console.log("Lesson Library: 28 import, path, pairing, sorting and signature assertions passed.");
