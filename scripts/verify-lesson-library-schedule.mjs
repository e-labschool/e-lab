// Browser integration with test-only mock Supabase. DB policy/transaction behavior is tested separately.
import assert from "node:assert/strict";
import fs from "node:fs";
import {jsPDF} from "jspdf";
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||"/opt/node-tools/node_modules/playwright/index.mjs");
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||"/opt/pw-browsers/chromium-1243/chrome-linux64/chrome",args:["--no-sandbox","--disable-dev-shm-usage","--use-gl=swiftshader","--enable-unsafe-swiftshader"]});
const base=process.env.BASE_URL||"http://127.0.0.1:5301";
const out=process.argv[2]||"/tmp/elab2-ui";fs.mkdirSync(out,{recursive:true});
const page=await browser.newPage({viewport:{width:1440,height:950}});page.setDefaultTimeout(15000);
if(process.env.TEST_THEME)await page.addInitScript(theme=>localStorage.setItem("e-lab:theme",theme),process.env.TEST_THEME);
const errors=[];page.on("pageerror",e=>errors.push(e.message));
const path="Structure 1/S1.1 - Particulate nature of matter/Session 1 - Matter, elements, compounds and mixtures";
const make=(id,name,role,ext,count,owner=null)=>({id,import_id:"library-test",curriculum:"ib-dp",subject:"Chemistry",relative_path:path+"/"+name,filename:name,extension:ext,folder_path:path,session_path:path,role,level:"SL & HL",syllabus_code:"S1.1",preview_count:count,preview_owner_id:owner,source_ready:true,download_allowed:false});
const files=[make("page-pdf","PPT-SL&HL - Session 1.pdf","slides","pdf",2),make("page-ppt","PPT-SL&HL - Session 1.pptx","slides","pptx",0,"page-pdf"),make("page-ws","WS-SL&HL - Session 1.pdf","worksheet","pdf",1),make("page-ans","ANS-SL&HL - Session 1.pdf","answers","pdf",1)];
try{
 await page.goto(base+"/");await page.waitForFunction(()=>window.__mockDb);
 await page.evaluate(({files})=>{localStorage.setItem("mock-role","teacher");const db=window.__mockDb.get();db.lesson_library_files=files;db.lesson_library_imports=[{id:"library-test",curriculum:"ib-dp",subject:"Chemistry",label:"Structure 1",expected_files:4,status:"published",access_tier:"free"}];db.teacher_classes=[{id:"class1",user_id:"u-teacher",name:"DP1",section:"A",curriculum_id:"ib-dp"},{id:"class2",user_id:"u-teacher",name:"DP1",section:"B",curriculum_id:"ib-dp"},{id:"class3",user_id:"u-teacher",name:"AS1",section:"A",curriculum_id:"cambridge-as-a-level"}];db.class_plans=[];db.lesson_blocks=[];window.__mockDb.persist();},{files});
 const pdf=new jsPDF({orientation:"landscape",format:[160,90]});
 pdf.setFontSize(18);pdf.text("Matter, elements, compounds",10,17);pdf.text("and mixtures",10,27);pdf.setFontSize(12);pdf.text("Example lesson • original layout retained",10,47);pdf.addPage();pdf.text("Session 1 - page 2",10,30);
 const render=await page.evaluate(async b64=>{const {renderPdf}=await import("/src/lib/lesson-library/renderPreview.js");const f=new File([Uint8Array.from(atob(b64),c=>c.charCodeAt(0))],"sample.pdf",{type:"application/pdf"});const result=[];await renderPdf(f,async(n,total,blob)=>{const b=new Uint8Array(await blob.arrayBuffer());let bin="";for(const c of b)bin+=String.fromCharCode(c);result.push(btoa(bin));});return result;},Buffer.from(pdf.output("arraybuffer")).toString("base64"));
 const requests=[];await page.route("**/functions/v1/lesson-library-page",async route=>{const req=route.request(),data=req.postDataJSON();assert.match(req.headers().authorization,/^Bearer /);requests.push(data);await route.fulfill({status:200,contentType:"image/png",body:Buffer.from(render[data.page-1]||render[0],"base64")});});
 await page.goto(base+"/teacher/class-planner");await page.getByTestId("planner-home").waitFor();await page.getByTestId("planner-schedule-session").click();await page.getByTestId("schedule-library-title").waitFor();await page.getByTestId("schedule-session").click();
 const dialog=page.getByTestId("schedule-dialog");await dialog.waitFor();
 assert.equal(await page.getByTestId("schedule-class").locator("option").count(),3);assert.equal(await page.getByTestId("schedule-submit").isDisabled(),true);
 await page.getByTestId("schedule-class").selectOption("class2");await page.getByTestId("schedule-date").fill("2027-01-05");await page.screenshot({path:out+"/schedule.png"});await page.getByTestId("schedule-submit").click();
 await page.getByTestId("schedule-success").waitFor();assert.match(await dialog.innerText(),/Session scheduled/);assert.match(await dialog.innerText(),/DP1 · B/);await page.screenshot({path:out+"/success.png"});
 const state=await page.evaluate(()=>{const d=window.__mockDb.get();return {plans:d.class_plans,blocks:d.lesson_blocks};});
 assert.equal(state.plans.length,1);assert.equal(state.blocks.length,3);assert.equal(state.plans[0].planned_date,"2027-01-05");assert.equal(state.plans[0].class_group,"DP1 · B");assert.ok(state.blocks.every(b=>b.content.open.type==="lesson-library"));
 const planId=state.plans[0].id;
 await dialog.getByRole("button",{name:"Schedule another"}).click();await page.getByTestId("schedule-session").click();
 assert.equal(await page.getByTestId("schedule-class").inputValue(),"class2");assert.equal(await page.getByTestId("schedule-date").inputValue(),"2027-01-05");
 await page.getByTestId("schedule-submit").click();await page.getByText("Already scheduled",{exact:true}).waitFor();assert.equal(await page.evaluate(()=>window.__mockDb.get().class_plans.length),1);
 await page.getByRole("button",{name:"Open lesson",exact:true}).click();await page.getByTestId("lesson-head").waitFor();assert.equal(await page.getByTestId("lesson-block").count(),3);await page.getByTestId("start-lesson").click();await page.getByTestId("ready-list").waitFor();
 assert.equal(await page.getByTestId("ready-item").count(),3);assert.equal(await page.getByTestId("present-from-here").count(),2);assert.match(await page.getByTestId("ready-item").filter({hasText:"Answer key"}).innerText(),/Teacher only/);
 await page.screenshot({path:out+"/ready.png"});await page.getByTestId("ready-start").click();await page.getByTestId("present-class").waitFor();await page.getByAltText("Page 1 of 2").waitFor();await page.getByTestId("pc-next").click();await page.getByAltText("Page 2 of 2").waitFor();await page.getByTestId("pc-next").click();await page.getByAltText("Page 1 of 1").waitFor();assert.equal(await page.getByTestId("pc-next").innerText(),"Finish lesson");assert.deepEqual([...new Set(requests.map(x=>x.file_id+":"+x.page))],["page-pdf:1","page-pdf:2","page-ws:1"]);assert.ok(requests.every(x=>x.file_id!=="page-ans"));assert.equal(await page.getByText("ANS-SL&HL - Session 1.pdf",{exact:true}).count(),0);await page.screenshot({path:out+"/present.png"});
 await page.getByTestId("pc-exit").click();await page.getByTestId("planner-home").waitFor();await page.getByTestId("lesson-line").waitFor();assert.match(await page.getByTestId("lesson-line").innerText(),/DP1 · B/);await page.screenshot({path:out+"/planner.png"});
 // Verify changed date on calendar and class assignment already visible in the planner.
 await page.getByTestId("tab-classes").click();await page.locator('[data-testid="class-card"][data-class="DP1"]').waitFor();await page.getByRole("button",{name:"Open DP1"}).click();await page.getByTestId("class-inside").waitFor();
 await page.getByTestId("planner-schedule-session").click();await page.getByTestId("schedule-session").click();await page.setViewportSize({width:390,height:844});await page.screenshot({path:out+"/mobile.png"});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.getByRole("button",{name:"Close schedule"}).click();
 // Scheduling from a calendar day preselects its date; a new class is created only once.
 await page.setViewportSize({width:1440,height:950});await page.goto(base+"/teacher/class-planner");
 await page.getByTestId("calendar-toggle").click();await page.getByTestId("calendar").waitFor();
 const date=await page.getByTestId("cal-day").nth(12).getAttribute("data-date");
 await page.locator('[data-testid="cal-day"][data-date="'+date+'"]').click();await page.getByTestId("cal-schedule").click();await page.getByTestId("schedule-session").click();
 assert.equal(await page.getByTestId("schedule-date").inputValue(),date);
 await page.getByRole("button",{name:"Add a class"}).click();await page.getByLabel("Class name",{exact:true}).fill("DP2");await page.getByLabel("Section (optional)",{exact:true}).fill("A");
 await page.getByRole("button",{name:"Save class",exact:true}).click();await page.getByTestId("schedule-class").locator("option",{hasText:"DP2 · A"}).waitFor({state:"attached"});
 assert.equal(await page.getByTestId("schedule-class").locator("option:checked").innerText(),"DP2 · A");
 await page.getByTestId("schedule-submit").click();await page.getByTestId("schedule-success").waitFor();
 assert.equal(await page.evaluate(()=>window.__mockDb.get().class_plans.length),2);
 // Shared stage: instant classroom presentation, thumbnails, temporary pen ink and zoom.
 await page.goto(base+"/teacher/lesson-library/page-pdf/present");await page.getByAltText("Page 1 of 2").waitFor();
 await page.getByRole("button",{name:"Slides",exact:true}).click();await page.getByRole("button",{name:"Open page 2"}).click();await page.getByAltText("Page 2 of 2").waitFor();
 await page.getByRole("button",{name:"Slides",exact:true}).click();
 await page.getByRole("button",{name:"Annotate",exact:true}).click();const canvas=page.getByLabel("Temporary annotation surface");const rect=await canvas.boundingBox();await page.mouse.move(rect.x+rect.width*.25,rect.y+rect.height*.25);await page.mouse.down();await page.mouse.move(rect.x+rect.width*.5,rect.y+rect.height*.45,{steps:8});await page.mouse.up();
 const ink=()=>canvas.evaluate(c=>c.getContext("2d").getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v>0));
 assert.equal(await ink(),true);await page.getByRole("button",{name:"Zoom in"}).click();await page.waitForTimeout(200);assert.equal(await ink(),true);await page.screenshot({path:out+"/presenter-annotated.png"});
 await page.getByRole("button",{name:"Undo annotation"}).click();assert.equal(await ink(),false);await page.getByRole("button",{name:"Fit page"}).click();
 await page.keyboard.press("ArrowLeft");await page.getByAltText("Page 1 of 2").waitFor();await page.setViewportSize({width:390,height:844});await page.screenshot({path:out+"/presenter-mobile.png"});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.setViewportSize({width:1440,height:950});
 const switcher=page.getByLabel("Switch classroom resource");await switcher.waitFor();assert.equal(await switcher.locator("option").filter({hasText:"ANS-"}).count(),0);
 await switcher.selectOption("page-ws");await page.getByAltText("Page 1 of 1").waitFor();
 // Revoked access: server/RLS simulation removes these rows, not the plan. Ready refuses to present.
 await page.evaluate(()=>{window.__mockDb.get().lesson_library_files=[];window.__mockDb.persist();});
 await page.goto(base+"/teacher/class-planner/"+planId+"/ready");await page.getByTestId("ready-list").waitFor();assert.equal(await page.locator('[data-testid="ready-item"][data-ok="false"]').count(),3);assert.equal(await page.getByTestId("ready-start").isDisabled(),true);
 await page.goto(base+"/teacher/class-planner/"+planId+"/present");await page.getByTestId("present-class").waitFor();assert.equal(await page.getByTestId("pc-next").isDisabled(),true);assert.equal(await page.getByTestId("protected-planner-page").count(),0);
 // Original Teach routes still available.
 await page.goto(base+"/teacher/teach");await page.getByTestId("lesson-library").waitFor();await page.getByRole("tab",{name:"Existing teaching decks"}).click();await page.getByText("Teach Chemistry visually").waitFor();
 assert.deepEqual(errors,[]);
 console.log("Schedule browser: class/date only, duplicate prevention, remembered choices, planner/class views, private answer exclusion, slide sequence, mobile width, revoked-access handling, and legacy Teach passed.");
}finally{await browser.close();}
