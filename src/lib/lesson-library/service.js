import { supabase } from "../supabaseClient.js";
import { originalPath, pagePath, TYPES, stemOf, isOfficeExtension, MAX_FILE_BYTES } from "./model.js";
import { verifyFile, sha256, withLibraryMime } from "./import.js";

const ORIGINALS = "lesson-library-originals", PREVIEWS = "lesson-library-previews";
function db() { if (!supabase) throw new Error("Lesson Library requires a connected Supabase project."); return supabase; }
function check(r) { if (r.error) throw new Error(r.error.message); return r.data; }
async function paged(make) {
  const all = []; for (let start=0;;start+=500) {
    const page = check(await make().range(start,start+499)); all.push(...page); if (page.length<500) return all;
  }
}
// The post-migration RPC supplies the actual per-account page cap. Only an
// older server without the RPC uses legacy metadata; errors on installed servers fail closed.
function missingRpc(error){return error?.code==="PGRST202"||error?.code==="42883";}
async function enrichAccess(rows) {
  const result=[];
  for(let i=0;i<rows.length;i+=500){
    const chunk=rows.slice(i,i+500);
    const {data,error}=await db().rpc("elab_library_access_info",{p_ids:chunk.map(f=>f.id)});
    if(error){if(missingRpc(error))return rows;throw new Error(error.message);}
    if(!Array.isArray(data))throw new Error("Could not verify protected preview access.");
    const byId=new Map(data.map(r=>[r.file_id,r]));
    for(const f of chunk){const a=byId.get(f.id);if(a)result.push({...f,total_preview_count:a.total_pages,preview_count:a.allowed_pages,topic_locked:a.locked,download_allowed:!!a.can_download});}
  }
  return result;
}
export async function listImports() {
  const rows=await paged(() => db().from("lesson_library_imports").select("*").order("created_at",{ascending:false}).order("id"));
  if(!rows.length)return rows;
  const {data,error}=await db().rpc("elab_library_live_import_counts",{p_ids:rows.map(r=>r.id)});
  if(error){if(missingRpc(error))return rows;throw new Error(error.message);}
  const counts=new Map((data||[]).map(r=>[r.import_id,r.expected]));
  return rows.map(r=>({...r,expected_files:counts.get(r.id)??r.expected_files}));
}
export async function listLibraryFiles({ curriculum,subject,importId,sessionPath }={}) {
  return enrichAccess(await paged(() => {
    let q = db().from("lesson_library_files").select("*").order("relative_path").order("id");
    if (curriculum) q=q.eq("curriculum",curriculum); if(subject) q=q.eq("subject",subject); if(importId) q=q.eq("import_id",importId); if(sessionPath) q=q.eq("session_path",sessionPath); return q;
  }));
}
export async function listLibraryFilesByIds(ids) {
  const all=[],unique=[...new Set(ids.filter(x=>typeof x==="string"&&x.length<=80))];
  for(let i=0;i<unique.length;i+=75) all.push(...check(await db().from("lesson_library_files").select("*").in("id",unique.slice(i,i+75))));
  return enrichAccess(all);
}
export async function getLibraryFile(id) {
 const row=check(await db().from("lesson_library_files").select("*").eq("id",id).maybeSingle());
 return row?(await enrichAccess([row]))[0]??null:null;
}
export const setDownload = async (id,allow) => check(await db().from("lesson_library_files").update({download_allowed:allow}).eq("id",id).select("id").single());
export const setTier = async (id,tier) => check(await db().from("lesson_library_imports").update({access_tier:tier}).eq("id",id).select("id").single());
export const publishImport = async (id,publish=true) => check(await db().rpc("elab_library_set_publication",{p_id:id,p_publish:publish}));

// No signed source URLs, no public URLs, no persistent browser cache.
export async function fetchLibraryPage(fileId,page,{signal}={}) {
  const session = (await db().auth.getSession()).data.session;
  if (!session?.access_token) throw new Error("Please sign in again.");
  const endpoint = import.meta.env.VITE_SUPABASE_URL.replace(/\/$/,"") + "/functions/v1/lesson-library-page";
  const response = await fetch(endpoint, { method:"POST", cache:"no-store", signal, headers:{
    "Content-Type":"application/json", "apikey":import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, "Authorization":"Bearer "+session.access_token,
  },body:JSON.stringify({file_id:fileId,page}) });
  if(!response.ok) throw new Error(response.status===429?"Too many page requests. Try again in a minute.":response.status===401||response.status===403?"This page is not available to your account.":"Could not load the protected page. Check your connection.");
  if(!response.headers.get("content-type")?.startsWith("image/png")) throw new Error("Invalid preview response.");
  return response.blob();
}
// Use the established platform-wide RPC to reflect the same rule as storage RLS.
// Missing or failed permission checks must not advertise an original download.
export async function libraryDownloadsEnabled() {
  try { const result=await db().rpc("resource_downloads_enabled"); return !result.error && result.data===true; }
  catch { return false; }
}
export async function downloadLibraryOriginal(file) {
  // The server policy, not this flag, is the actual security boundary.
  if (file.topic_locked || !file.download_allowed) throw new Error("Download is not authorised for this file.");
  const blob = check(await db().storage.from(ORIGINALS).download(originalPath(file),{}, {cache:"no-store"}));
  const url=URL.createObjectURL(blob); const a=document.createElement("a"); a.href=url; a.download=file.filename; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function uploadOriginal(row,file) {
  check(await db().storage.from(ORIGINALS).upload(originalPath(row),withLibraryMime(file,row.extension),{upsert:false,contentType:TYPES[row.extension],cacheControl:"0"}));
  check(await db().from("lesson_library_files").update({source_ready:true}).eq("id",row.id).select("id").single());
}
async function renderToRow(row,file,ext,onProgress=()=>{}) {
  const {renderPdf,renderImage,renderText}=await import("./renderPreview.js");
  // Before retry, invalidate old preview metadata. This operation is only offered for drafts.
  check(await db().from("lesson_library_files").update({preview_count:0,preview_owner_id:null}).eq("id",row.id).select("id").single());
  check(await db().from("lesson_library_pages").delete().eq("file_id",row.id));
  const render = isOfficeExtension(ext) ? ((await import("./renderOffice.js")).renderOffice.bind(null, file, ext)) : ext==="pdf" ? renderPdf : ["png","jpg","jpeg","webp"].includes(ext) ? renderImage : renderText;
  const callback=async(page,total,blob,w,h)=>{
    if(blob.size>12*1024*1024) throw new Error("Rendered page is too large. Supply a smaller PDF preview.");
    onProgress("Rendering "+row.filename+" • "+page+"/"+total);
    check(await db().storage.from(PREVIEWS).upload(pagePath(row.id,page),withLibraryMime(blob,"png"),{contentType:"image/png",upsert:true,cacheControl:"0"}));
    check(await db().from("lesson_library_pages").upsert({file_id:row.id,page_no:page,width:w,height:h}));
  };
  const count=await (isOfficeExtension(ext)?render(callback):render(file,callback));
  check(await db().from("lesson_library_files").update({preview_count:count,...(isOfficeExtension(ext)?{preview_origin:"office-browser"}:{})}).eq("id",row.id).select("id").single()); return count;
}
export async function attachPdfPreview(row,file,onProgress) {
  if (file.size>MAX_FILE_BYTES) throw new Error("PDF exceeds 25 MB.");
  await verifyFile(file,"pdf"); const count=await renderToRow(row,file,"pdf",onProgress);if(row.preview_origin)check(await db().from("lesson_library_files").update({preview_origin:null}).eq("id",row.id));return count;
}
export async function importLibrary({label,curriculum,subject,entries,onProgress=()=>{}}) {
  const id=crypto.randomUUID();
  check(await db().from("lesson_library_imports").insert({id,label,curriculum,subject,expected_files:entries.length}));
  const rows=[]; const issues=[];
  for (let n=0;n<entries.length;n++) {
    const e=entries[n]; onProgress("Uploading "+(n+1)+"/"+entries.length+" • "+e.relative_path);
    let row;
    try {
      const file=await e.load(); await verifyFile(file,e.extension);
      row={id:crypto.randomUUID(),import_id:id,curriculum,subject,relative_path:e.relative_path,filename:e.filename,extension:e.extension,folder_path:e.folder_path,session_path:e.session_path,role:e.role,level:e.level,syllabus_code:e.syllabus_code,file_size:file.size,sha256:await sha256(file)};
      check(await db().from("lesson_library_files").insert(row));
      await uploadOriginal(row,file);
      row.source_ready=true; row.preview_count=0; row.preview_owner_id=null; rows.push(row);
      if (row.role!=="index" && ["pdf","png","jpg","jpeg","webp","txt","csv"].includes(row.extension)) row.preview_count=await renderToRow(row,file,row.extension,onProgress);
    } catch(error) { issues.push({path:e.relative_path,error:error.message}); }
  }
  // Share the PDF preview with its same-stem PPTX/DOCX/XLSX companion.
  for(const row of rows.filter(r=>isOfficeExtension(r.extension))) {
    const pdf=rows.find(r=>r.extension==="pdf"&&r.preview_count>0&&stemOf(r.relative_path)===stemOf(row.relative_path));
    if(pdf) {
      try { check(await db().from("lesson_library_files").update({preview_owner_id:pdf.id}).eq("id",row.id).select("id").single()); row.preview_owner_id=pdf.id; }
      catch(e) { issues.push({path:row.relative_path,error:e.message}); }
    }
  }
  // Generate from the original locally when a companion is not supplied.
  const previewWarnings=[];
  if(typeof document!=="undefined")for(const row of rows.filter(r=>r.role!=="index"&&isOfficeExtension(r.extension)&&!r.preview_count&&!r.preview_owner_id)){
    try{const entry=entries.find(e=>e.relative_path===row.relative_path);onProgress("Preparing preview • "+row.filename);row.preview_count=await renderToRow(row,await entry.load(),row.extension,onProgress);}
    catch(e){previewWarnings.push({path:row.relative_path,error:e.message});}
  }
  // Office files are valid originals even without a PDF companion. They stay in
  // the draft with zero preview pages; only real upload/render errors are issues.
  const pendingPreviews=rows.filter(r=>r.role!=="index"&&isOfficeExtension(r.extension)&&!r.preview_count&&!r.preview_owner_id).map(r=>({id:r.id,path:r.relative_path}));
  return {id,issues,pendingPreviews,previewWarnings,uploaded:rows.length};
}
export async function discardDraft(importId) {
  const imports=await listImports(); const batch=imports.find(i=>i.id===importId);
  if (!batch || !["draft","discarding"].includes(batch.status)) throw new Error("Only a draft import can be discarded.");
  check(await db().rpc("elab_library_begin_discard",{p_id:importId}));
  const rows=await listLibraryFiles({importId});
  // Storage must be removed through its API, never by directly deleting storage.objects rows.
  for(const row of rows) {
    const orig=await db().storage.from(ORIGINALS).remove([originalPath(row)]); check(orig);
    // Include partially rendered pages not yet reflected in the row's preview count.
    const files=check(await db().storage.from(PREVIEWS).list(row.id,{limit:200}));
    if(files.length) check(await db().storage.from(PREVIEWS).remove(files.map(f=>row.id+"/"+f.name)));
  }
  check(await db().from("lesson_library_imports").delete().eq("id",importId).select("id").single());
}
export async function saveLibraryTeachingMetadata(ids,patch) {
  const unique=[...new Set(ids)];
  for(let i=0;i<unique.length;i+=75)check(await db().from("lesson_library_files").update(patch).in("id",unique.slice(i,i+75)).select("id"));
}

export const getTopicAccessState=async()=>check(await db().rpc("elab_topic_access_state"));
export const setTopicAccess=async(curriculum,subject,code,free)=>check(await db().rpc("elab_set_topic_access",{p_curriculum:curriculum,p_subject:subject,p_code:code,p_free:free}));
export const activateLibraryTopicPolicy=async(enabled)=>check(await db().rpc("elab_set_library_topic_policy",{p_enabled:enabled}));
export const getTrashPlan=async(ids)=>check(await db().rpc("elab_library_delete_plan",{p_ids:ids}));
export const trashFiles=async(ids,expected,label)=>check(await db().rpc("elab_library_trash_files",{p_ids:ids,p_expected:expected,p_label:label}));
export const listTrash=async()=>check(await db().rpc("elab_library_trash_list"));
export const restoreTrash=async(id)=>check(await db().rpc("elab_library_restore_trash",{p_id:id}));
export async function purgeTrash(id){
 const rows=check(await db().rpc("elab_library_begin_purge",{p_id:id}));
 for(const row of rows){
   check(await db().storage.from(ORIGINALS).remove([originalPath(row)]));
   const pages=check(await db().storage.from(PREVIEWS).list(row.id,{limit:200}));
   if(pages.length)check(await db().storage.from(PREVIEWS).remove(pages.map(p=>row.id+"/"+p.name)));
 }
 check(await db().rpc("elab_library_finish_purge",{p_id:id}));
}
export const moveLibraryPaths=async(moves)=>check(await db().rpc("elab_library_move_paths",{p_moves:moves}));

export const listLibraryFolders=async(curriculum,subject)=> {
 const {data,error}=await db().rpc("elab_library_list_folders",{p_curriculum:curriculum,p_subject:subject});
 if(error&&missingRpc(error))return [];
 if(error)throw new Error(error.message);return data||[];
};
export const createLibraryFolder=async(curriculum,subject,path)=>check(await db().rpc("elab_library_create_folder",{p_curriculum:curriculum,p_subject:subject,p_path:path}));
export const folderTrashPlan=async(curriculum,subject,path)=>check(await db().rpc("elab_library_folder_plan",{p_curriculum:curriculum,p_subject:subject,p_path:path}));
export const trashLibraryFolder=async(curriculum,subject,path,ids,folderIds,label)=>check(await db().rpc("elab_library_trash_folder",{p_curriculum:curriculum,p_subject:subject,p_path:path,p_expected:ids,p_folders:folderIds,p_label:label}));
export const moveLibraryFolder=async(curriculum,subject,path,destination,moves,folderIds)=>check(await db().rpc("elab_library_move_folder",{p_curriculum:curriculum,p_subject:subject,p_path:path,p_destination:destination,p_moves:moves,p_folders:folderIds}));
export const setMasterTopicAccess=async(codes,free)=>check(await db().rpc("elab_ib_set_topics",{p_codes:codes,p_free:free}));
export const setMasterDownloadAccess=async(enabled)=>check(await db().rpc("elab_ib_set_downloads",{p_enabled:enabled}));

export async function generateSavedOfficePreview(row,onProgress=()=>{}){
 if(!isOfficeExtension(row.extension)||!row.source_ready||row.preview_count||row.preview_owner_id)throw new Error("Only saved Office files waiting for a preview can be generated.");
 onProgress("Reading saved original • "+row.filename);
 const source=check(await db().storage.from(ORIGINALS).download(originalPath(row),{}, {cache:"no-store"}));
 return renderToRow(row,source,row.extension,onProgress);
}

export const setLearningTopicAccess=async(enabled)=>check(await db().rpc("elab_ib_set_learning",{p_enabled:enabled}));
