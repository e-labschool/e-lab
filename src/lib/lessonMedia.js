import { supabase } from "./supabaseClient.js";
export function youtubeId(input) {
  const value=String(input||"").trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(value)) return value;
  try {
    const url=new URL(value);
    if (url.protocol!=="https:") return null;
    const host=url.hostname.toLowerCase();
    let id;
    if(host==="youtu.be") id=url.pathname.split("/")[1];
    else if(["youtube.com","www.youtube.com","m.youtube.com","www.youtube-nocookie.com"].includes(host)) {
      id=url.pathname==="/watch"?url.searchParams.get("v"):/^\/(shorts|embed|live)\//.test(url.pathname)?url.pathname.split("/")[2]:null;
    }
    return /^[A-Za-z0-9_-]{11}$/.test(id||"")?id:null;
  } catch { return null; }
}
export const mediaPermitted=(m,level)=>m.published&&(m.audience!=="hl"||String(level).toUpperCase()==="HL");
function result({data,error}) {if(error)throw error;return data;}
export async function loadLessonMedia(pageId,{admin=false}={}) {
  if(!supabase||!pageId)return [];
  let q=supabase.from("learn_lesson_media").select("*").eq("page_id",pageId);
  if(!admin)q=q.eq("published",true);
  return result(await q.order("position").order("id"))||[];
}
export async function lessonRevision(pageId) {
  return result(await supabase.rpc("elab_lesson_narration_revision",{p_page_id:pageId}));
}
export async function fetchLessonAudio(path,{signal}={}) {
  const {data:{session}}=await supabase.auth.getSession();
  if(!session?.access_token)throw new Error("Sign in to listen.");
  const endpoint=import.meta.env.VITE_SUPABASE_URL.replace(/\/$/,"")+"/functions/v1/lesson-audio";
  const response=await fetch(endpoint,{method:"POST",cache:"no-store",redirect:"error",signal,headers:{"Content-Type":"application/json",apikey:import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,Authorization:"Bearer "+session.access_token},body:JSON.stringify({bucket:"lesson-audio",name:path})});
  if(!response.ok)throw new Error(response.status===429?"Too many audio requests. Wait a moment and retry.":response.status===401||response.status===403?"This episode is not available to your account.":"Audio service unavailable. Retry shortly.");
  const type=response.headers.get("content-type")?.split(";")[0].trim();
  if(!types[type])throw new Error("Unsupported audio.");
  const blob=await response.blob();
  if(!blob.size||blob.size>25*1024*1024)throw new Error("Audio file exceeds the size limit.");
  return blob;
}
const types={"audio/mpeg":"mp3","audio/mp4":"m4a","audio/x-m4a":"m4a","audio/ogg":"ogg","audio/wav":"wav","audio/x-wav":"wav","audio/webm":"webm"};
export async function saveLessonMedia(pageId,draft,file) {
  const id=draft.id||crypto.randomUUID();
  const title=draft.title.trim();
  if(!title)throw new Error("Enter a title.");
  const row={id,page_id:pageId,kind:draft.kind,title,description:draft.description||"",audience:draft.audience||"both",position:Number(draft.position)||0,published:!!draft.published,updated_at:new Date().toISOString(),transcript:draft.kind==="audio"?draft.transcript||"":"",chapters:draft.kind==="audio"?draft.chapters||[]:[],source_revision:draft.source_revision||null,audio_path:null,youtube_id:null};
  let uploaded;
  if(draft.kind==="video") {
    row.youtube_id=youtubeId(draft.youtube_id);
    if(!row.youtube_id)throw new Error("Enter a valid YouTube video link.");
  } else {
    row.audio_path=draft.audio_path||null;
    if(row.published&&!row.transcript.trim())throw new Error("Add a transcript before publishing audio.");
    if(file||draft.confirmRevision)row.source_revision=await lessonRevision(pageId);
    if(file) {
      const ext=types[file.type];
      if(!ext||!file.size||file.size>25*1024*1024)throw new Error("Choose MP3, M4A, OGG, WAV or WebM audio under 25 MB.");
      uploaded=id+"/"+crypto.randomUUID()+"."+ext;
      result(await supabase.storage.from("lesson-audio").upload(uploaded,file,{contentType:file.type,cacheControl:"0",upsert:false}));
      row.audio_path=uploaded;
    }
    if(!row.audio_path)throw new Error("Choose an audio file.");

  }
  try {return result(await supabase.from("learn_lesson_media").upsert(row).select().single());}
  catch(e) {if(uploaded)await supabase.storage.from("lesson-audio").remove([uploaded]);throw e;}
}
