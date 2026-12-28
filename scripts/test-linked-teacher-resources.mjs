import assert from "node:assert/strict";
import { describePath } from "../src/lib/lesson-library/model.js";
import { buildLinkedResources, filterLinkedResources, authorizedLinkedDownloads, linkedPreviewPath } from "../src/lib/lesson-library/linkedResources.js";
const folder="Structure 1/S1.1 - Matter/Matter and classification/Session 1";
const file=(id,name,extra={})=>({id,curriculum:"ib-dp",subject:"Chemistry",...describePath(folder+"/"+name),source_ready:true,preview_count:1,download_allowed:false,...extra});
const files=[
 file("ppt","PPT-SL&HL - Lesson.pptx",{preview_count:0,preview_owner_id:"pdf"}),
 file("pdf","PPT-SL&HL - Lesson.pdf"),
 file("ws","WS-SL&HL - Review.pdf",{download_allowed:true}),
 file("exit","ET-HL - Review.pdf"),
 file("ans","ANS - Review.pdf"),
 file("notes","NOTES - Review.pdf"),
 file("practical","LAB-SL - Review.pdf"),
 file("legacy","Exit ticket - Water.pdf"),
 file("index","INDEX.txt"),
 file("pending","WS - Draft.pdf",{source_ready:false}),
 file("another","WS-SL&HL - Review.pdf",{curriculum:"other"}),
];
const snapshot=JSON.stringify(files);
const groups=buildLinkedResources(files);
assert.equal(groups.length,8);
assert.equal(JSON.stringify(files),snapshot,"read-only projection");
const ppt=groups.find(g=>g.id==="ppt");
assert.equal(ppt.sources.length,2,"PDF and PPTX paired as one logical resource");
assert.equal(linkedPreviewPath(ppt),"/teacher/lesson-library/pdf/present?deck=single&return=resources");
assert.equal(groups.filter(g=>g.category==="worksheets").length,2,"different curricula do not merge");
assert.equal(groups.filter(g=>g.category==="exit-tickets").length,2);
assert.equal(groups.find(g=>g.id==="ans").teacherOnly,true);
assert.equal(groups.find(g=>g.id==="notes").teacherOnly,true);
assert.equal(groups.find(g=>g.id==="practical").category,"practicals");
assert.deepEqual(authorizedLinkedDownloads(groups.find(g=>g.id==="ws"),true).map(f=>f.id),["ws"]);
assert.deepEqual(authorizedLinkedDownloads(groups.find(g=>g.id==="ws"),false),[]);
assert.deepEqual(authorizedLinkedDownloads(ppt,true),[]);
assert.deepEqual(filterLinkedResources(groups,{category:"exit-tickets",level:"HL"}).map(g=>g.id),["exit"]);
assert.equal(filterLinkedResources(groups,{topic:"S1.1"}).length,8);
assert.equal(filterLinkedResources(groups,{topicMode:"topic",topic:"stoichiometry"}).length,8);
assert.equal(filterLinkedResources(groups,{query:"Water"}).length,1);
assert.equal(filterLinkedResources(groups,{query:"no matches"}).length,0);
console.log("PASS: linked file categorisation, format pairing, scoped grouping, topic/level/search, teacher-only labels, protected view and download flags; no mutation.");
