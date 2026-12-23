import assert from "node:assert/strict";
import fs from "node:fs/promises";
import * as nodeModule from "node:module";
let handler;
let permission="allowed",authOK=true,contentType="image/png",storageCalls=0,lastURL;
globalThis.Deno={env:{get:n=>({SUPABASE_URL:"https://fixed.test",SUPABASE_ANON_KEY:"anon",SUPABASE_SERVICE_ROLE_KEY:"service"})[n]},serve:fn=>handler=fn};
globalThis.__mockClient=()=>({auth:{getUser:async()=>authOK?{data:{user:{id:"u"}}}:{data:{user:null},error:{}}},rpc:async()=>({data:permission})});
const originalFetch=globalThis.fetch;
globalThis.fetch=async(url,opts)=>{storageCalls++;lastURL=url;assert.equal(opts.redirect,"error");assert.equal(opts.headers.Authorization,"Bearer service");return new Response("test",{headers:{"Content-Type":contentType,"Content-Length":"4"}});};
let source=await fs.readFile(new URL("../supabase/functions/protected-media/index.ts",import.meta.url),"utf8");
source=source.replace(/import \{ createClient \} from "npm:[^"]+";/,"const createClient=globalThis.__mockClient;");
const code=typeof nodeModule.stripTypeScriptTypes==="function"?nodeModule.stripTypeScriptTypes(source,{mode:"strip"}):(await (await import("vite")).transformWithOxc(source,"protected-media.ts",{lang:"ts"})).code;
await import("data:text/javascript;base64,"+Buffer.from(code).toString("base64"));
const call=(body={bucket:"learn-media",name:"topic/a b.png"},headers={},method="POST")=>handler(new Request("https://fixed.test/functions/v1/protected-media",{method,headers:{Authorization:"Bearer example",Origin:"https://e-lab.school",...headers},...(["GET","OPTIONS","HEAD"].includes(method)?{}:{body:JSON.stringify(body)})}));
const cors=(res,origin="https://e-lab.school")=>{
 assert.equal(res.headers.get("access-control-allow-origin"),origin);
 assert.equal(res.headers.get("access-control-allow-headers"),"authorization, apikey, content-type, x-client-info");
 assert.equal(res.headers.get("access-control-allow-methods"),"POST, OPTIONS");
 assert.match(res.headers.get("vary"),/Origin/i);
 assert.match(res.headers.get("cache-control"),/no-store/);
};
const preflight=await handler(new Request("https://fixed.test/functions/v1/protected-media",{method:"OPTIONS",headers:{
 Origin:"https://e-lab.school","Access-Control-Request-Method":"POST","Access-Control-Request-Headers":"authorization,apikey,content-type,x-client-info"
}}));
assert.equal(preflight.status,200);cors(preflight);assert.equal(await preflight.text(),"");
const www=await call({},{Origin:"https://www.e-lab.school",Authorization:""},"OPTIONS");
assert.equal(www.status,200);cors(www,"https://www.e-lab.school");
const evil=await call({},{Origin:"https://e-lab.school.evil.test"},"OPTIONS");assert.equal(evil.status,403);assert.equal(evil.headers.get("access-control-allow-origin"),null);
const wrongMethod=await call({},{"Access-Control-Request-Method":"DELETE"},"OPTIONS");assert.equal(wrongMethod.status,405);cors(wrongMethod);
assert.equal(storageCalls,0);

assert.equal((await call({},{},"GET")).status,405);
assert.equal((await call(undefined,{Origin:"https://untrusted.test"})).status,403);
const unauth=await call(undefined,{Authorization:""});assert.equal(unauth.status,401);cors(unauth);
assert.equal((await call({bucket:"resources",name:"secret.pdf"})).status,400);
assert.equal((await call({bucket:"learn-media",name:"../a.png"})).status,400);
assert.equal((await call({bucket:"learn-media",name:"x".repeat(5000)})).status,400);
authOK=false;assert.equal((await call()).status,401);authOK=true;
permission="denied";const denied=await call();assert.equal(denied.status,403);cors(denied);
permission="rate_limited";const limited=await call();assert.equal(limited.status,429);cors(limited);
assert.equal(storageCalls,0,"no privileged requests before authorization");
permission="allowed";let res=await call();
assert.equal(res.status,200);cors(res);assert.equal(lastURL,"https://fixed.test/storage/v1/object/authenticated/learn-media/topic/a%20b.png");assert.match(res.headers.get("cache-control"),/no-store/);assert.equal(await res.text(),"test");
contentType="text/html";const unsupported=await call();assert.equal(unsupported.status,415);cors(unsupported);
contentType="video/mp4";assert.equal((await call({bucket:"question-media",name:"q.mp4"})).status,415);
globalThis.fetch=originalFetch;
console.log("PASS: production Edge handler (mock Auth/Storage), origin/method/auth/body/path validation, permission/rate checks before privileged fetch, fixed destination and MIME/no-store");
