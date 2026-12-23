// Protected delivery of existing Learn and Question Bank media; no signed URLs.
// Gateway JWT verification is disabled ONLY for this function to allow browser
// preflight. Every POST independently checks the user JWT and permission RPC.
// Caller permissions are checked before
// using the service role, which is never sent to the browser.
import { createClient } from "npm:@supabase/supabase-js@2.115.0";
// Only exact HTTPS origins by default; explicitly configured local HTTP origins
// are useful in development. Ignore invalid entries and wildcard values.
const origins = new Set((Deno.env.get("ELAB_MEDIA_ALLOWED_ORIGINS") || "https://e-lab.school,https://www.e-lab.school").split(",").flatMap(s=>{
  try {const u=new URL(s.trim());return (u.protocol==="https:"||u.protocol==="http:"&&["localhost","127.0.0.1","[::1]"].includes(u.hostname))&&!u.username&&!u.password&&u.pathname==="/"&&!u.search&&!u.hash?[u.origin]:[];}catch{return [];}
}));
const buckets = new Set(["learn-media","question-media"]);
const types = new Set(["image/png","image/jpeg","image/webp","image/gif","video/mp4","video/webm","video/quicktime"]);
const maxBytes = 100 * 1024 * 1024;
const enc = new TextEncoder();
function validName(n: unknown): n is string {
  return typeof n==="string" && !!n && enc.encode(n).length<=1024 && !/[\u0000-\u001f\u007f\\]/.test(n) && n.split("/").every(s=>s!==""&&s!=="."&&s!=="..");
}
async function boundedJson(req: Request){
  if(Number(req.headers.get("content-length")||0)>4096 || !req.body) throw new Error("size");
  const reader=req.body.getReader(); let total=0; const chunks:Uint8Array[]=[];
  try { while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>4096){await reader.cancel();throw new Error("size");}chunks.push(value);} }
  finally {reader.releaseLock();}
  const all=new Uint8Array(total);let i=0;for(const c of chunks){all.set(c,i);i+=c.length;}
  return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(all));
}
Deno.serve(async(req)=>{
 const origin=req.headers.get("origin");
 const h=new Headers({"Cache-Control":"private, no-store, max-age=0","Pragma":"no-cache","Vary":"Origin","X-Content-Type-Options":"nosniff","X-Frame-Options":"DENY","Content-Security-Policy":"default-src 'none'; sandbox","Referrer-Policy":"no-referrer"});
 const reject=(status:number)=>new Response(null,{status,headers:h});
 if(origin&&!origins.has(origin))return reject(403);
 if(origin){h.set("Access-Control-Allow-Origin",origin);h.set("Access-Control-Allow-Methods","POST, OPTIONS");h.set("Access-Control-Allow-Headers","authorization, apikey, content-type, x-client-info");}
 if(req.method==="OPTIONS"){
   // Browser preflight provides neither Authorization nor apikey values.
   // It can learn the permitted methods/headers but never receive media.
   const requestedMethod=req.headers.get("access-control-request-method");
   if(requestedMethod&&requestedMethod.toUpperCase()!=="POST")return reject(405);
   return reject(200);
 }
 if(req.method!=="POST")return reject(405);
 try {
  const token=req.headers.get("authorization")?.match(/^Bearer ([^\s]+)$/i)?.[1];
  if(!token||token.length>16000)return reject(401);
  const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),secret=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!url||!anon||!secret)return reject(503);
  let body;try{body=await boundedJson(req);}catch{return reject(400);}
  const bucket=body?.bucket,name=body?.name;
  if(typeof bucket!=="string"||!buckets.has(bucket)||!validName(name))return reject(400);
  const caller=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{headers:{Authorization:"Bearer "+token}}});
  const {data:auth,error:authError}=await caller.auth.getUser(token);
  if(authError||!auth.user)return reject(401);
  const {data:permission,error}=await caller.rpc("elab_media_request",{p_bucket:bucket,p_name:name});
  if(error)return reject(503);
  if(permission==="rate_limited")return reject(429);
  if(permission!=="allowed")return reject(403);
  // Construct only a fixed project's Storage URL, never fetch a supplied URL.
  const path=name.split("/").map(encodeURIComponent).join("/");
  const stored=await fetch(url.replace(/\/$/,"")+"/storage/v1/object/authenticated/"+bucket+"/"+path,{headers:{Authorization:"Bearer "+secret,apikey:secret},redirect:"error",cache:"no-store"});
  if(!stored.ok||!stored.body){await stored.body?.cancel();return reject(404);}
  const type=(stored.headers.get("content-type")||"").split(";")[0].trim().toLowerCase();
  const limit=type.startsWith("image/")?8*1024*1024:maxBytes;
  const declared=Number(stored.headers.get("content-length")||0);
  if(!types.has(type)||((bucket==="question-media")&&!type.startsWith("image/"))||declared>limit){await stored.body.cancel();return reject(415);}
  // Enforce streaming bound even if Storage omits Content-Length.
  let size=0;const bounded=stored.body.pipeThrough(new TransformStream<Uint8Array,Uint8Array>({transform(chunk,controller){size+=chunk.byteLength;if(size>limit){controller.error(new Error("Media limit"));return;}controller.enqueue(chunk);}}));
  h.set("Content-Type",type);h.set("Content-Disposition",'inline; filename="media"');
  return new Response(bounded,{status:200,headers:h});
 }catch{return reject(503);}
});
