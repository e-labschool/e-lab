import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
const root=path.resolve("dist");assert.ok(fs.existsSync(path.join(root,"index.html")),"Build first");
const issues=[];let checked=0;
function visit(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){
 const p=path.join(dir,e.name);if(e.isDirectory()){visit(p);continue;}const rel=path.relative(root,p);checked++;
 if(/(?:^|\/)(?:\.env(?:\..*)?|\.git|node_modules)(?:\/|$)|\.(?:map|sql|zip|pptx|docx|xlsx|pem|key|bak)$/i.test(rel))issues.push(rel+" is not permitted in the public build");
 if(/\.(?:m?js|html|json|css|txt)$/i.test(rel)){
   const data=fs.readFileSync(p,"utf8");
   if(/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|sb_secret_[a-zA-Z0-9_-]{16,}/.test(data))issues.push(rel+" contains a possible private credential");
   // Source map trailers without an actual map are not a leak; embedded maps are.
   if(/sourceMappingURL=data:/.test(data))issues.push(rel+" contains an embedded source map");
 }
}}
visit(root);assert.deepEqual(issues,[]);console.log("Build check passed:",checked,"public files inspected; no deployable source maps, Office originals, ZIPs, SQL, environment files or obvious private credentials.");
