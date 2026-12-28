// Real SDK multipart upload with intercepted fetch, no production connection.
import assert from "node:assert/strict";
import {register} from "node:module";
import JSZip from "jszip";
import {StorageClient} from "@supabase/storage-js";
import {TYPES,describePath,validateEntries} from "../src/lib/lesson-library/model.js";
import {readZip,verifyFile,sha256,withLibraryMime,readFolder} from "../src/lib/lesson-library/import.js";
register("./lesson-library-upload-loader.mjs",import.meta.url);
globalThis.window={__mockLatency:0};
const local=new Map();
globalThis.localStorage={getItem:k=>local.get(k)??null,setItem:(k,v)=>local.set(k,v)};
localStorage.setItem("mock-role","admin");
const {supabase}=await import("./harness/mock-supabase.js");
const db=window.__mockDb.get(), uploads=[];
const storage=new StorageClient("https://fixture.invalid/storage/v1",{apikey:"fixture"},async(url,init)=>{
  const path=new URL(url).pathname.split("/object/")[1];
  const part=init.body instanceof FormData?init.body.get(""):null;
  const ext=path.split(".").at(-1), expected=TYPES[ext];
  if(!part||part.type!==expected)return new Response(JSON.stringify({message:"mime type "+(part?.type||"application/octet-stream")+" is not supported"}),{status:400,headers:{"content-type":"application/json"}});
  uploads.push({path,type:part.type,hash:await sha256(part),headers:new Headers(init.headers),cache:init.body.get("cacheControl")});
  return new Response(JSON.stringify({Key:path,Id:"fixture"}),{status:200,headers:{"content-type":"application/json"}});
});
globalThis.__authTestSupabase={...supabase,storage};
const {importLibrary,attachPdfPreview}=await import("../src/lib/lesson-library/service.js");
const {restoreLibraryBackup}=await import("../src/lib/lesson-library/backup.js");
const bytes=async part=>{const z=new JSZip();z.file("[Content_Types].xml","<Types/>");z.file(part,"<content/>");return z.generateAsync({type:"uint8array"});};
const docx=await bytes("word/document.xml"),pptx=await bytes("ppt/presentation.xml"),xlsx=await bytes("xl/workbook.xml");
const png=Uint8Array.from([137,80,78,71,13,10,26,10]);
const pdf="%PDF-1.4\nfixture";
const source={
 "PPT - Lesson.PPTX":pptx,"PPT - Lesson.pdf":pdf,"WS - Pending.docx":docx,"Data.xlsx":xlsx,
 "Image.png":png,"Image.jpg":Uint8Array.from([255,216,255,1]),
 "Photo.jpeg":Uint8Array.from([255,216,255,1]),"Photo.webp":"RIFF1234WEBP",
 "Notes.txt":"Hello","Data.csv":"a,b\n1,2","INDEX.txt":"Session index"
};
const zip=new JSZip();for(const [name,body] of Object.entries(source))zip.file("Session 1/"+name,body);
zip.file("Session 1/program.exe","unsupported");
const review=await readZip(new File([await zip.generateAsync({type:"uint8array"})],"materials.zip"));
assert.equal(review.accepted.length,11);
assert.equal(review.skipped.length,1);
for(const entry of review.accepted){
  const f=await entry.load();assert.equal(f.type,TYPES[entry.extension],entry.filename);
  assert.equal(f.name,entry.filename);await verifyFile(f,entry.extension);
}
const result=await importLibrary({label:"MIME test",curriculum:"ib-dp",subject:"Chemistry",entries:review.accepted});
assert.deepEqual(result.issues,[]);
assert.equal(result.uploaded,11);
assert.deepEqual(result.pendingPreviews.map(r=>r.path).sort(),["Session 1/Data.xlsx","Session 1/WS - Pending.docx"]);
const rows=db.lesson_library_files.filter(r=>r.import_id===result.id);
assert.ok(rows.every(r=>r.source_ready));
assert.equal(uploads.filter(r=>r.path.startsWith("lesson-library-originals/")).length,11);
for(const r of rows){
  const sent=uploads.find(u=>u.path==="lesson-library-originals/"+r.id+"/source."+r.extension);
  assert.equal(sent.hash,r.sha256,"unchanged bytes");
  assert.equal(sent.cache,"0");
  assert.equal(sent.headers.get("x-upsert"),"false");
}
const slides=rows.find(r=>r.extension==="pptx"),companion=rows.find(r=>r.extension==="pdf");
assert.equal(slides.preview_owner_id,companion.id);
const worksheet=rows.find(r=>r.extension==="docx"),index=rows.find(r=>r.role==="index");
assert.ok(!worksheet.preview_count&&!worksheet.preview_owner_id);
assert.ok(!index.preview_count&&!index.preview_owner_id);
assert.equal(uploads.filter(u=>u.path.startsWith("lesson-library-previews/")).length,7);
assert.ok(uploads.filter(u=>u.path.startsWith("lesson-library-previews/")).every(u=>u.type==="image/png"));
await attachPdfPreview(worksheet,new File([pdf],"preview.pdf",{type:"application/octet-stream"}));
assert.equal(worksheet.preview_count,1);
assert.ok(uploads.some(u=>u.path==="lesson-library-previews/"+worksheet.id+"/1.png"&&u.type==="image/png"));
const direct=await readFolder([new File([docx],"WS - Direct.docx",{type:"application/octet-stream"})]);
const directResult=await importLibrary({label:"Direct",curriculum:"ib-dp",subject:"Chemistry",entries:direct.accepted});
assert.equal(directResult.uploaded,1);assert.equal(directResult.issues.length,0);assert.equal(directResult.pendingPreviews.length,1);
assert.equal(withLibraryMime(new Blob([docx]),"docx").type,TYPES.docx);
// Invalid file signatures must still be rejected before a database/file upload.
const forged=validateEntries([{path:"Forged.pdf",size:5,load:async()=>new File(["fake!"],"Forged.pdf")}]).accepted;
const before=uploads.length;
const rejected=await importLibrary({label:"Bad",curriculum:"ib-dp",subject:"Chemistry",entries:forged});
assert.equal(rejected.uploaded,0);assert.equal(rejected.issues.length,1);assert.equal(uploads.length,before);
assert.equal(validateEntries([{path:"ok.txt",size:4},{path:"bad.constructor",size:4}]).skipped.length,1);
// Private backup restores also extract untyped blobs; check originals and pages.
const backupBatch={id:"00000000-0000-4000-8000-000000000001",curriculum:"ib-dp",subject:"Chemistry",label:"Backup",access_tier:"free",expected_files:1};
const backupFile={...describePath("Backup/WS - Restored.docx"),id:"00000000-0000-4000-8000-000000000002",import_id:backupBatch.id,curriculum:backupBatch.curriculum,subject:backupBatch.subject,source_ready:true,preview_count:1,download_allowed:false,file_size:docx.byteLength,sha256:await sha256(new Blob([docx]))};
const manifest={format:"elab-lesson-library-backup",version:1,batch:backupBatch,files:[backupFile],pages:[{file_id:backupFile.id,page_no:1,width:1,height:1,size:png.byteLength,sha256:await sha256(new Blob([png]))}]};
const backup=new JSZip();backup.file("manifest.json",JSON.stringify(manifest));backup.file("originals/"+backupFile.id+"/source.docx",docx);backup.file("previews/"+backupFile.id+"/1.png",png);
assert.equal(await restoreLibraryBackup(new File([await backup.generateAsync({type:"uint8array"})],"backup.zip")),backupBatch.id);
assert.ok(uploads.some(u=>u.path==="lesson-library-originals/"+backupFile.id+"/source.docx"&&u.type===TYPES.docx));
assert.ok(uploads.some(u=>u.path==="lesson-library-previews/"+backupFile.id+"/1.png"&&u.type==="image/png"));
console.log("PASS: real Supabase SDK multipart MIME across all supported extensions, pending Office originals, paired and attached PDF preview workflow (renderer stub), direct file normalisation, original hash/signature checks and private backup restore.");
