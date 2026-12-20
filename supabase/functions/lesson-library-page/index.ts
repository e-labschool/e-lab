// Protected page delivery. Deploy with JWT verification enabled. No signed URLs are returned.
// The privileged client is used ONLY after the caller-scoped database permission and rate checks.
import { createClient } from "npm:@supabase/supabase-js@2.115.0";
const allowedOrigins=new Set((Deno.env.get("ELAB_LIBRARY_ALLOWED_ORIGINS")||"https://e-lab.school,https://www.e-lab.school").split(",").map(s=>s.trim()).filter(Boolean));
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function headers(origin:string|null){
  const h=new Headers({"Cache-Control":"private, no-store, max-age=0","Pragma":"no-cache","Vary":"Origin","X-Content-Type-Options":"nosniff","X-Frame-Options":"DENY"});
  if(origin&&allowedOrigins.has(origin)){h.set("Access-Control-Allow-Origin",origin);h.set("Access-Control-Allow-Methods","POST, OPTIONS");h.set("Access-Control-Allow-Headers","authorization, apikey, content-type, x-client-info");}
  return h;
}
Deno.serve(async(req)=>{
  const origin=req.headers.get("origin"), h=headers(origin);
  const reject=(status:number)=>new Response(null,{status,headers:h});
  if(origin&&!allowedOrigins.has(origin))return reject(403);
  if(req.method==="OPTIONS")return reject(204);
  if(req.method!=="POST")return reject(405);
  try{
    const token=req.headers.get("authorization")?.match(/^Bearer ([^\s]+)$/i)?.[1];
    if(!token||token.length>16000)return reject(401);
    const url=Deno.env.get("SUPABASE_URL"), anon=Deno.env.get("SUPABASE_ANON_KEY"), secret=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if(!url||!anon||!secret)return reject(503);
    const caller=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{headers:{Authorization:"Bearer "+token}}});
    const {data:auth,error:authError}=await caller.auth.getUser(token);
    if(authError||!auth.user)return reject(401);
    const declared=Number(req.headers.get("content-length")||0);
    if(declared>1024)return reject(413);
    const raw=await req.text();
    if(raw.length>1024)return reject(413);
    let body;try{body=JSON.parse(raw);}catch{return reject(400);}
    const id=body?.file_id,page=body?.page;
    if(typeof id!=="string"||!uuid.test(id)||!Number.isInteger(page)||page<1||page>120)return reject(400);
    const {data:permission,error}=await caller.rpc("elab_library_request_page",{p_file:id,p_page:page});
    if(error)return reject(503);
    if(permission==="rate_limited")return reject(429);
    if(permission!=="allowed")return reject(403);
    const privileged=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
    const {data:blob,error:storageError}=await privileged.storage.from("lesson-library-previews").download(id+"/"+page+".png");
    if(storageError||!blob)return reject(404);
    h.set("Content-Type","image/png");h.set("Content-Disposition",'inline; filename="page.png"');
    return new Response(blob,{status:200,headers:h});
  }catch{return reject(503);}
});
