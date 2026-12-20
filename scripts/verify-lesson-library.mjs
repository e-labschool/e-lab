// Mocked-browser UI verification only. The separate DB test verifies actual policy semantics.
// Env: PLAYWRIGHT_MODULE, CHROMIUM, BASE_URL (default existing Vite harness :5301).
import assert from "node:assert/strict";
import fs from "node:fs";
import {jsPDF} from "jspdf";
import JSZip from "jszip";
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||"/opt/node-tools/node_modules/playwright/index.mjs");
const b=await chromium.launch({executablePath:process.env.CHROMIUM||"/opt/pw-browsers/chromium-1243/chrome-linux64/chrome",args:["--no-sandbox","--disable-dev-shm-usage","--use-gl=swiftshader","--enable-unsafe-swiftshader"]});
const base=process.env.BASE_URL||"http://127.0.0.1:5301";
const out=process.argv[2]||"/tmp/elab-library-ui";fs.mkdirSync(out,{recursive:true});
const page=await b.newPage({viewport:{width:1440,height:950}});
const errs=[];page.on("pageerror",e=>errs.push(e.message));
try{
 await page.goto(base+"/");await page.waitForFunction(()=>window.__mockDb);
 const pdf=new jsPDF({orientation:"landscape",format:[160,90]});pdf.setFontSize(22);pdf.text("Matter, elements, compounds and mixtures",12,22);pdf.setFontSize(12);pdf.text("Original PDF preview - classroom format",12,40);pdf.addPage();pdf.text("Session 1 - page 2",12,30);
 const bytes=Buffer.from(pdf.output("arraybuffer"));
 const render=await page.evaluate(async b64=>{
   const {renderPdf}=await import("/src/lib/lesson-library/renderPreview.js");
   const f=new File([Uint8Array.from(atob(b64),c=>c.charCodeAt(0))],"sample.pdf",{type:"application/pdf"});
   const result=[];await renderPdf(f,async(n,total,blob,w,h)=>{const bytes=new Uint8Array(await blob.arrayBuffer());let bin="";for(const c of bytes)bin+=String.fromCharCode(c);result.push({n,total,w,h,png:btoa(bin)});});return result;
 },bytes.toString("base64"));
 assert.equal(render.length,2);assert.equal(render[0].w,2400);assert.ok(Math.abs(render[0].h-1350)<=1);
 fs.writeFileSync(out+"/sample-page.png",Buffer.from(render[0].png,"base64"));
 const prefix="Structure 1/S1.1 - Matter, Classification/Session 1 - Matter, elements, compounds and mixtures";
 const make=(id, filename,role,ext,preview_count=1)=>({id,import_id:"library-test",curriculum:"ib-dp",subject:"Chemistry",relative_path:prefix+"/"+filename,filename,extension:ext,folder_path:prefix,session_path:prefix,role,level:"SL & HL",syllabus_code:"S1.1",preview_count,source_ready:true,download_allowed:false});
 const a=make("pdf1","PPT-SL&HL - Session 1.pdf","slides","pdf",2);
 const files=[a,{...make("ppt1","PPT-SL&HL - Session 1.pptx","slides","pptx",0),preview_owner_id:a.id},make("ws1","WS-SL&HL - Session 1.docx","worksheet","docx"),make("ans1","ANS-SL&HL - Session 1.pdf","answers","pdf")];
 await page.evaluate(({files})=>{localStorage.setItem("mock-role","teacher");const db=window.__mockDb.get();db.lesson_library_files=files;db.lesson_library_imports=[{id:"library-test",curriculum:"ib-dp",subject:"Chemistry",label:"Structure 1",expected_files:4,status:"published",access_tier:"free"}];window.__mockDb.persist();},{files});
 let requests=0;await page.route("**/functions/v1/lesson-library-page",async route=>{
  const req=route.request();assert.match(req.headers().authorization,/^Bearer /);const data=req.postDataJSON();assert.equal(data.file_id,"pdf1");requests++;await route.fulfill({status:200,contentType:"image/png",body:Buffer.from(render[data.page-1].png,"base64")});
 });
 await page.goto(base+"/teacher/teach");
 await page.getByText("Matter, elements, compounds and mixtures",{exact:false}).first().waitFor();
 await page.getByRole("button",{name:"S1.1 - Matter, Classification",exact:true}).click();
 assert.equal(await page.getByRole("link",{name:"Start teaching"}).count(),1);
 assert.equal(await page.getByRole("button",{name:/Download /}).count(),0);
 await page.screenshot({path:out+"/teach.png"});
 await page.getByRole("link",{name:"Start teaching"}).click();
 await page.getByAltText("Page 1 of 2").waitFor();
 await page.getByRole("button",{name:"Next",exact:false}).click();await page.getByAltText("Page 2 of 2").waitFor();
 await page.keyboard.press("ArrowLeft");await page.getByAltText("Page 1 of 2").waitFor();
 assert.equal(requests,3);await page.screenshot({path:out+"/present.png"});
 await page.getByRole("button",{name:"Exit",exact:true}).click();await page.getByTestId("lesson-library").waitFor();
 await page.getByRole("tab",{name:"Existing teaching decks"}).click();await page.getByText("Teach Chemistry visually").waitFor();
 await page.goto(base+"/");await page.evaluate(()=>localStorage.setItem("mock-role","admin"));
 await page.goto(base+"/admin/lesson-library");await page.getByTestId("admin-lesson-library").waitFor();
 await page.getByText("Structure 1/Session 1", {exact:false}).count();await page.getByText("4/4 ready", {exact:false}).waitFor();
 await page.screenshot({path:out+"/admin.png"});
 const z=new JSZip();z.file("Structure 2/S2.1 - Ionic bonding/Session 1 - Ions/PPT-SL&HL - Ions.pdf",bytes);
 const zbytes=Buffer.from(await z.generateAsync({type:"uint8array"}));
 await page.locator('input[type=file][accept=".zip,application/zip"]').setInputFiles({name:"structure2.zip",mimeType:"application/zip",buffer:zbytes});
 await page.getByText("Structure 2/S2.1 - Ionic bonding/Session 1 - Ions/PPT-SL&HL - Ions.pdf",{exact:true}).waitFor();
 await page.screenshot({path:out+"/admin-review.png"});
 // Mobile screen should not introduce horizontal document overflow.
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:out+"/admin-mobile.png"});
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
 assert.equal(overflow,false);
 assert.deepEqual(errs,[]);
 console.log("Lesson Library browser: real PDF rendering, folder browsing, instant presenter, authenticated page requests, navigation, legacy decks, admin ZIP review, mobile width passed.");
}finally{await b.close();}
