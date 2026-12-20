import {supabase} from "./supabaseClient.js";
import {validMediaName} from "./protectedMediaRefs.js";
export async function fetchProtectedMedia(ref,{signal}={}){
 if(!supabase || !ref || !validMediaName(ref.name))throw new Error("Protected media unavailable.");
 const {data:{session}}=await supabase.auth.getSession();
 if(!session?.access_token)throw new Error("Please sign in.");
 const endpoint=import.meta.env.VITE_SUPABASE_URL.replace(/\/$/,"")+"/functions/v1/protected-media";
 const response=await fetch(endpoint,{method:"POST",cache:"no-store",signal,headers:{"Content-Type":"application/json",apikey:import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,Authorization:"Bearer "+session.access_token},body:JSON.stringify({bucket:ref.bucket,name:ref.name})});
 if(!response.ok)throw new Error(response.status===429?"Too many media requests. Retry shortly.":"Protected media unavailable.");
 const type=response.headers.get("content-type")?.split(";")[0];
 if(!["image/png","image/jpeg","image/webp","image/gif","video/mp4","video/webm","video/quicktime"].includes(type))throw new Error("Unsupported media.");
 return response.blob();
}
