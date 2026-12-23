import {supabase} from "./supabaseClient.js";
import {validMediaName} from "./protectedMediaRefs.js";

const buckets=new Set(["learn-media","question-media"]);
const allowedTypes=new Set(["image/png","image/jpeg","image/webp","image/gif","video/mp4","video/webm","video/quicktime"]);
const errorForStatus=status=>({
 401:"Sign in again to view this media.",
 403:"This media is not available for your account.",
 404:"This image or media could not be found.",
 415:"This media format is not supported.",
 429:"Too many media requests. Wait a moment and retry.",
 503:"The media service is temporarily unavailable."
})[status]||"The media service could not load this file. Please retry.";
export async function fetchProtectedMedia(ref,{signal}={}){
 if(!supabase||!ref||!buckets.has(ref.bucket)||!validMediaName(ref.name))throw new Error("Protected media unavailable.");
 const {data:{session}}=await supabase.auth.getSession();
 if(!session?.access_token)throw new Error("Please sign in to view this media.");
 const endpoint=import.meta.env.VITE_SUPABASE_URL.replace(/\/$/,"")+"/functions/v1/protected-media";
 let response;
 try{
  response=await fetch(endpoint,{method:"POST",cache:"no-store",signal,redirect:"error",headers:{"Content-Type":"application/json",apikey:import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,Authorization:"Bearer "+session.access_token},body:JSON.stringify({bucket:ref.bucket,name:ref.name})});
 }catch(e){
  if(e?.name==="AbortError"||signal?.aborted)throw e;
  throw new Error("The protected media service could not be reached. Check the connection and retry.");
 }
 if(!response.ok)throw new Error(errorForStatus(response.status));
 const type=response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
 if(!allowedTypes.has(type)||ref.bucket==="question-media"&&!type.startsWith("image/"))throw new Error("Unsupported media.");
 return response.blob();
}
