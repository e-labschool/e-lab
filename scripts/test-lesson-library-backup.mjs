import assert from "node:assert/strict";
import {register} from "node:module";
import JSZip from "jszip";
import {describePath} from "../src/lib/lesson-library/model.js";
import {sha256} from "../src/lib/lesson-library/import.js";
register("./stub-supabase-hooks.mjs",import.meta.url);
const {validateLibraryBackup}=await import("../src/lib/lesson-library/backup.js");
const batch={id:"00000000-0000-4000-8000-000000000001",curriculum:"ib-dp",subject:"Chemistry",label:"Structure 1",access_tier:"free",expected_files:1};
const f={...describePath("Structure 1/S1.1/Session 1/PPT-SL&HL.pdf"),id:"00000000-0000-4000-8000-000000000002",import_id:batch.id,curriculum:batch.curriculum,subject:batch.subject,source_ready:true,download_allowed:false,preview_count:1};
const original=new Blob(["%PDF-1.4\nfixture"]),png=new Blob([Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aF0EAAAAASUVORK5CYII=","base64")]);
Object.assign(f,{file_size:original.size,sha256:await sha256(original)});
const m={format:"elab-lesson-library-backup",version:1,batch,files:[f],pages:[{file_id:f.id,page_no:1,width:1,height:1,size:png.size,sha256:await sha256(png)}]};
async function archive({corrupt=false,extra=false,missing=false}={}){
  const zip=new JSZip();zip.file("manifest.json",JSON.stringify(m));zip.file("originals/"+f.id+"/source.pdf",corrupt?new Uint8Array(original.size):await original.arrayBuffer());if(!missing)zip.file("previews/"+f.id+"/1.png",await png.arrayBuffer());if(extra)zip.file("rogue.txt","unexpected");
  return new File([await zip.generateAsync({type:"uint8array"})],"backup.zip");
}
assert.equal((await validateLibraryBackup(await archive())).manifest.files[0].relative_path,f.relative_path);
await assert.rejects(validateLibraryBackup(await archive({corrupt:true})),/Checksum mismatch/);
await assert.rejects(validateLibraryBackup(await archive({extra:true})),/Unexpected backup entry/);
await assert.rejects(validateLibraryBackup(await archive({missing:true})),/Invalid backup entry/);
console.log("Lesson Library backup validation: original folder path, hashes, missing and unexpected entries passed.");
