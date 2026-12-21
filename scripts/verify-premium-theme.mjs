// Browser regression for the approved homepage and shared platform contrast.
// Run against the test-only mock Supabase server (not real accounts).
// PLAYWRIGHT_MODULE and CHROMIUM can override the environment-specific defaults.
import assert from "node:assert/strict";
import fs from "node:fs";
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||"/opt/node-tools/node_modules/playwright/index.mjs");
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||"/opt/pw-browsers/chromium-1243/chrome-linux64/chrome",args:["--no-sandbox","--disable-dev-shm-usage","--use-gl=swiftshader","--enable-unsafe-swiftshader"]});
const base=process.env.BASE_URL||"http://127.0.0.1:5301";
const out=process.env.OUT||"/tmp/elab-theme-audit";
fs.mkdirSync(out,{recursive:true});
const routes={
 none:["/","/auth?role=teacher&tab=create-account","/teachers"],
 student:["/","/student/learn","/student/learn/lesson-long","/student/solve","/student/simulations","/student/resources","/student/progress","/student/classes","/student/profile"],
 teacher:["/","/teacher/teach","/teacher/class-planner","/teacher/classes","/teacher/question-builder","/teacher/simulations","/teacher/resources","/teacher/profile","/teacher/decks/r3-3-radicals","/teacher/decks/r3-3-radicals/present"],
 admin:["/admin","/admin/learn-content","/admin/learn-content/lesson-long","/admin/lesson-library","/admin/teacher-resources","/admin/decks","/admin/decks?view=editable","/admin/resources","/admin/folders","/admin/question-bank","/admin/question-bank/new","/admin/users","/admin/access","/admin/settings","/admin/simulations","/admin/decks/r3-3-radicals"],
};
const results=[];
async function measure(p){
 return p.evaluate(()=>{
 const c=document.createElement("canvas");c.width=c.height=1;const ctx=c.getContext("2d",{willReadFrequently:true});
 const rgb=(x)=>{ctx.clearRect(0,0,1,1);ctx.fillStyle="#000";ctx.fillStyle=x;ctx.fillRect(0,0,1,1);return [...ctx.getImageData(0,0,1,1).data].map((v,i)=>i===3?v/255:v)};
 const over=(a,b)=>{const z=a[3]+b[3]*(1-a[3]);return a.slice(0,3).map((v,i)=>(v*a[3]+b[i]*b[3]*(1-a[3]))/(z||1)).concat(z)};
 const lum=x=>x.slice(0,3).map(v=>v/255).map(v=>v<=0.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
 const ratio=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
 const visible=e=>{const r=e.getBoundingClientRect();let n=e;while(n){const s=getComputedStyle(n);if(s.display==="none"||s.visibility==="hidden"||Number(s.opacity)<.95)return false;n=n.parentElement;}return r.width>1&&r.height>1};
 function bg(e){let a=[255,255,255,1],layers=[];while(e){const s=getComputedStyle(e),x=rgb(s.backgroundColor);if(s.backgroundImage!=="none")return null;if(x[3])layers.unshift(x);if(x[3]===1)break;e=e.parentElement;}for(const x of layers)a=over(x,a);return a}
 let checked=0;const failures=[];
 for(const e of document.querySelectorAll("button,a,input:not([type=hidden]),select,textarea,summary,[role=button],[role=tab]")){
 if(!visible(e)||e.disabled||e.getAttribute("aria-disabled")==="true")continue;
 const nodes=[e,...e.querySelectorAll("span,p,svg")].filter(n=>visible(n)&&((n.tagName.toLowerCase()==="svg" && (n.classList.contains("lucide")||n.hasAttribute("stroke")||n.getAttribute("fill")==="currentColor"))||[...n.childNodes].some(x=>x.nodeType===3&&x.textContent.trim())||n.matches("input,textarea,select")));
 for(const n of nodes){const b=bg(n);if(!b)continue;const s=getComputedStyle(n),isIcon=n.tagName.toLowerCase()==="svg";let color=isIcon?s.stroke==="none"?s.fill:s.stroke:s.color;if(color==="none"||color==="transparent")continue;const a=over(rgb(color),b);const k=ratio(a,b);const minimum=isIcon?3:parseFloat(s.fontSize)>=24||parseFloat(s.fontSize)>=18.66&&parseInt(s.fontWeight)>=700?3:4.5;checked++;if(k<minimum-.02)failures.push({control:(e.getAttribute("aria-label")||e.innerText||e.title||e.getAttribute("data-testid")||e.tagName).trim().slice(0,65),ratio:+k.toFixed(2),color,background:b.slice(0,3).map(Math.round),cls:String(e.className).slice(0,200)})}
 }
 return {checked,failures,overflow:document.documentElement.scrollWidth>innerWidth+2,title:document.querySelector("h1")?.innerText||document.title};
 })
}
try{
 for(const [role,paths] of Object.entries(routes)){
 if (process.env.ONLY_ROLE && !process.env.ONLY_ROLE.split(",").includes(role)) continue;
 for(const theme of ["light","dark"]){
 const p=await browser.newPage({viewport:{width:1440,height:950},reducedMotion:"reduce"});const errors=[];p.on("pageerror",e=>errors.push(e.message));
 await p.addInitScript(({role,theme})=>{localStorage.setItem("mock-role",role);localStorage.setItem("e-lab:theme",theme)},{role,theme});
 for(const route of paths.filter(r=>!process.env.ONLY_PATHS||process.env.ONLY_PATHS.split(",").includes(r))){
 await p.goto(base+route,{waitUntil:"domcontentloaded",timeout:30000});await p.waitForTimeout(650);await p.evaluate(()=>document.fonts.ready);
 const report=await measure(p);report.role=role;report.theme=theme;report.route=route;report.actual=new URL(p.url()).pathname;report.errors=errors.splice(0);results.push(report);fs.writeFileSync(out+"/results.json",JSON.stringify(results,null,2));
 console.log(role,theme,route,report.title,report.checked,"checked",report.failures.length,"contrast flags",report.overflow?"OVERFLOW":"",report.errors.length?"JS ERROR":"");
 if(["/","/teacher/teach","/teacher/class-planner","/student/learn/lesson-long","/admin/learn-content/lesson-long","/admin/lesson-library"].includes(route))await p.screenshot({path:`${out}/${role}-${theme}-${route.replaceAll("/","_")||"home"}.png`});
 }
 if(role==="none"){
 await p.goto(base+"/");await p.locator("[data-live-demo]").waitFor();assert.equal(await p.locator("[data-live-demo]").getAttribute("data-running"),"false");
 await p.getByRole("link",{name:"I’m a teacher",exact:true}).first().click();await p.waitForURL("**/auth?role=teacher&tab=create-account");await p.getByText("Teacher Account",{exact:true}).waitFor();
 await p.getByRole("link",{name:"Sign in",exact:true}).first().click();await p.waitForURL("**/auth");await p.waitForTimeout(100);await p.getByRole("button",{name:"Sign In",exact:true}).first().waitFor();
 await p.goto(base+"/");await p.locator("[data-run-demo]").click();await p.waitForURL("**/auth?**");assert.match(new URL(p.url()).searchParams.get("next"),/^\/interactives\//);
 await p.goto(base+"/");await p.setViewportSize({width:390,height:844});await p.waitForTimeout(300);const mobile=await measure(p);assert.equal(mobile.overflow,false,"Mobile homepage must fit viewport");await p.screenshot({path:`${out}/mobile-${theme}.png`,fullPage:true});
 await p.getByRole("button",{name:theme==="light"?"Switch to dark mode":"Switch to light mode"}).click();await p.waitForTimeout(100);assert.equal(await p.evaluate(()=>document.documentElement.classList.contains("dark")),theme==="light");
 }
 await p.close();
 }
 }
 if(process.env.SIMULATIONS!=="0"){
 // Browser-level sweep of every registered simulation's default layout in both themes.
 const {SIMULATION_REGISTRY}=await import("../src/data/simulationRegistry.js");
 for(const theme of ["light","dark"]){
 const p=await browser.newPage({viewport:{width:1440,height:950},reducedMotion:"reduce"});await p.addInitScript(t=>{localStorage.setItem("mock-role","student");localStorage.setItem("e-lab:theme",t)},theme);
 for(const id of Object.keys(SIMULATION_REGISTRY).filter(id=>!process.env.SIMS||process.env.SIMS.split(",").includes(id))){
 const route="/simulation/"+id;try{await p.goto(base+route,{waitUntil:"domcontentloaded",timeout:15000});await p.waitForFunction(()=>document.querySelector("main") && document.querySelectorAll("main button,main [role=button],main select,main input").length>=2,{},{timeout:12000}).catch(()=>{});await p.waitForTimeout(200);const report=await measure(p);results.push({...report,role:"student",theme,route,actual:new URL(p.url()).pathname});console.log("sim",theme,id,report.checked,report.failures.length);fs.writeFileSync(out+"/results.json",JSON.stringify(results,null,2));}catch(e){results.push({route,theme,error:String(e),failures:[],checked:0});}
 }
 await p.close();
 }
 }
}finally{fs.writeFileSync(out+"/results.json",JSON.stringify(results,null,2));await browser.close();}
console.log("Theme audit",results.length,"page/theme combinations,",results.reduce((a,r)=>a+r.checked,0),"control text/icon checks,",results.reduce((a,r)=>a+r.failures.length,0),"contrast candidates (manual review required).");
