// Admin-only per-import backup. Keep this separate from legacy disaster restore:
// raw files and pages must stay in the two private buckets and imports restore as drafts.
import JSZip from "jszip";
import {supabase} from "../supabaseClient.js";
import {listLibraryFiles,listImports} from "./service.js";
import {describePath,originalPath,pagePath,TYPES,MAX_FILE_BYTES,MAX_FILES,MAX_PAGES} from "./model.js";
import {sha256,verifyFile,boundedZipEntry,withLibraryMime} from "./import.js";
const ORIGINALS="lesson-library-originals",PREVIEWS="lesson-library-previews",LIMIT=500*1024*1024;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const check=r=>{if(r.error)throw new Error(r.error.message);return r.data;};
const db=()=>{if(!supabase)throw new Error("Supabase unavailable.");return supabase;};
const srcPath=f=>"originals/"+originalPath(f),imgPath=p=>"previews/"+pagePath(p.file_id,p.page_no);
export async function exportLibraryBackup(importId,progress=()=>{}){
  const batch=(await listImports()).find(b=>b.id===importId); if(!batch)throw new Error("Import not found.");
  const files=await listLibraryFiles({importId}); if(files.length!==batch.expected_files||files.some(f=>!f.source_ready))throw new Error("Cannot back up an incomplete source import.");
  const zip=new JSZip(), pages=[];let total=0;
  const store=async(path,blob)=>{total+=blob.size;if(total>LIMIT)throw new Error("Backup exceeds 500 MB. Use platform database and Storage backup for this import.");zip.file(path,await blob.arrayBuffer());};
  for(const f of files){
    progress("Backing up "+f.filename);
    const blob=check(await db().storage.from(ORIGINALS).download(originalPath(f)));
    if(await sha256(blob)!==f.sha256)throw new Error("Original checksum mismatch: "+f.filename);
    await store(srcPath(f),blob);
    if(f.preview_count>0){
      const ps=check(await db().from("lesson_library_pages").select("*").eq("file_id",f.id).order("page_no"));
      const expected=ps.filter(p=>p.page_no<=f.preview_count);
      if(expected.length!==f.preview_count)throw new Error("Incomplete preview: "+f.filename);
      for(const p of expected){
        const img=check(await db().storage.from(PREVIEWS).download(pagePath(f.id,p.page_no)));
        pages.push({...p,sha256:await sha256(img),size:img.size}); await store(imgPath(p),img);
      }
    }
  }
  zip.file("manifest.json",JSON.stringify({format:"elab-lesson-library-backup",version:1,batch,files,pages},null,2));
  const result=await zip.generateAsync({type:"blob",compression:"STORE"});
  const url=URL.createObjectURL(result),a=document.createElement("a");a.href=url;a.download="e-Lab-library-"+batch.label.replace(/[^a-z0-9_-]+/gi,"-")+".zip";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
export async function validateLibraryBackup(file){
  if(file.size>LIMIT)throw new Error("Backup exceeds 500 MB.");
  const zip=await JSZip.loadAsync(await file.arrayBuffer());
  const mEntry=zip.file("manifest.json");
  if(!mEntry||mEntry._data.uncompressedSize>8*1024*1024)throw new Error("Invalid backup manifest.");
  const m=JSON.parse(await (await boundedZipEntry(mEntry,mEntry._data.uncompressedSize)).text());
  if(m.format!=="elab-lesson-library-backup"||m.version!==1||!uuid.test(m.batch?.id)||!Array.isArray(m.files)||!Array.isArray(m.pages)||m.files.length<1||m.files.length>MAX_FILES||m.files.length!==m.batch.expected_files||m.pages.length>MAX_FILES*MAX_PAGES)throw new Error("Invalid lesson library backup.");
  if(!["free","premium"].includes(m.batch.access_tier)||typeof m.batch.curriculum!=="string"||typeof m.batch.subject!=="string"||typeof m.batch.label!=="string")throw new Error("Invalid batch metadata.");
  let size=0;const ids=new Set(),paths=new Set(),pg=new Set(),expected=new Set(["manifest.json"]);
  const read=async(path,max,hash,expectedSize)=>{
    expected.add(path);
    const e=zip.file(path), n=e?._data?.uncompressedSize;
    if(!e||e.unsafeOriginalName!==path||!Number.isSafeInteger(n)||n<1||n>max||n!==expectedSize)throw new Error("Invalid backup entry: "+path);
    size+=n;if(size>LIMIT)throw new Error("Expanded backup exceeds 500 MB.");
    const blob=await boundedZipEntry(e,n);if(await sha256(blob)!==hash)throw new Error("Checksum mismatch: "+path);return blob;
  };
  for(const f of m.files){
    const d=describePath(f.relative_path);
    if(!uuid.test(f.id)||ids.has(f.id)||paths.has(d.path_key)||f.import_id!==m.batch.id||f.curriculum!==m.batch.curriculum||f.subject!==m.batch.subject||f.filename!==d.filename||f.extension!==d.extension||f.folder_path!==d.folder_path||f.session_path!==d.session_path||f.role!==d.role||!Object.hasOwn(TYPES,f.extension)||f.source_ready!==true||typeof f.download_allowed!=="boolean"||!Number.isInteger(f.preview_count)||f.preview_count<0||f.preview_count>MAX_PAGES)throw new Error("Invalid file record: "+f.relative_path);
    if(f.teaching_topics!=null&&(!Array.isArray(f.teaching_topics)||f.teaching_topics.some(t=>typeof t!=="string")))throw new Error("Invalid topic mapping.");
    if(f.presentation_order!=null&&(!Number.isInteger(f.presentation_order)||f.presentation_order<0))throw new Error("Invalid presentation order.");
    if(f.teacher_only!=null&&typeof f.teacher_only!=="boolean")throw new Error("Invalid teacher-only setting.");
    ids.add(f.id);paths.add(d.path_key);
    const blob=await read(srcPath(f),MAX_FILE_BYTES,f.sha256,f.file_size);
    await verifyFile(new File([blob],f.filename),f.extension);
  }
  for(const f of m.files)if(f.preview_owner_id&&(!ids.has(f.preview_owner_id)||f.preview_owner_id===f.id||m.files.find(x=>x.id===f.preview_owner_id)?.preview_owner_id))throw new Error("Invalid preview reference.");
  for(const p of m.pages){
    const f=m.files.find(f=>f.id===p.file_id),key=p.file_id+"/"+p.page_no;
    if(!f||pg.has(key)||!Number.isInteger(p.page_no)||p.page_no<1||p.page_no>f.preview_count||!Number.isInteger(p.width)||!Number.isInteger(p.height)||p.width<1||p.height<1||p.width>2500||p.height>2500)throw new Error("Invalid page record.");
    pg.add(key);const blob=await read(imgPath(p),12*1024*1024,p.sha256,p.size);await verifyFile(new File([blob],"page.png"),"png");
  }
  for(const f of m.files)for(let n=1;n<=f.preview_count;n++)if(!pg.has(f.id+"/"+n))throw new Error("Missing preview page.");
  for(const e of Object.values(zip.files))if(!e.dir&&(!expected.has(e.name)||e.unsafeOriginalName!==e.name))throw new Error("Unexpected backup entry.");
  return {zip,manifest:m};
}
export async function restoreLibraryBackup(archive,progress=()=>{}){
  const {zip,manifest:m}=await validateLibraryBackup(archive);
  if((await listImports()).some(b=>b.id===m.batch.id))throw new Error("This import already exists. Backup restore never overwrites.");
  const existing=await listLibraryFiles({curriculum:m.batch.curriculum,subject:m.batch.subject});
  if(existing.some(f=>m.files.some(x=>describePath(f.relative_path).path_key===describePath(x.relative_path).path_key||x.id===f.id)))throw new Error("A file path or ID already exists. Backup restore never overwrites.");
  const b=m.batch;
  check(await db().from("lesson_library_imports").insert({id:b.id,curriculum:b.curriculum,subject:b.subject,label:b.label,access_tier:b.access_tier,expected_files:b.expected_files}));
  for(const f of m.files){
    progress("Restoring "+f.filename);
    const {id,import_id,curriculum,subject,relative_path,filename,extension,folder_path,session_path,role,level,syllabus_code,file_size,sha256:hash,download_allowed}=f;
    const row={id,import_id,curriculum,subject,relative_path,filename,extension,folder_path,session_path,role,level,syllabus_code,file_size,sha256:hash,download_allowed};
    for(const column of ["teaching_topics","presentation_order","teacher_only"])if(f[column]!==undefined)row[column]=f[column];
    check(await db().from("lesson_library_files").insert(row));
    const blob=await boundedZipEntry(zip.file(srcPath(f)),f.file_size);
    check(await db().storage.from(ORIGINALS).upload(originalPath(f),withLibraryMime(blob,extension),{upsert:false,contentType:TYPES[extension],cacheControl:"0"}));
    check(await db().from("lesson_library_files").update({source_ready:true}).eq("id",id).select("id").single());
  }
  for(const p of m.pages){
    const blob=await boundedZipEntry(zip.file(imgPath(p)),p.size);
    check(await db().storage.from(PREVIEWS).upload(pagePath(p.file_id,p.page_no),withLibraryMime(blob,"png"),{upsert:false,contentType:"image/png",cacheControl:"0"}));
    check(await db().from("lesson_library_pages").insert({file_id:p.file_id,page_no:p.page_no,width:p.width,height:p.height}));
  }
  for(const f of m.files)check(await db().from("lesson_library_files").update({preview_count:f.preview_count,preview_owner_id:f.preview_owner_id||null}).eq("id",f.id).select("id").single());
  return b.id; // Always draft; an administrator explicitly republishes after preview review.
}
