// Browser integration test against the test-only Supabase harness.
// Run with a Vite harness on :5301; set PLAYWRIGHT_MODULE and CHROMIUM
// for the matching locally installed browser tooling.
import assert from "node:assert/strict";
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || "/opt/node-tools/node_modules/playwright/index.mjs");
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||"/opt/pw-browsers/chromium-1243/chrome-linux64/chrome",args:["--no-sandbox","--disable-dev-shm-usage","--use-gl=swiftshader"]});
const context=await browser.newContext({viewport:{width:1440,height:960}});
await context.addInitScript(()=>localStorage.setItem("mock-role","admin"));
const page=await context.newPage();
const BASE=process.env.BASE_URL||"http://127.0.0.1:5301";
let passed=0;const check=(v,m)=>{assert.ok(v,m);console.log("PASS",m);passed++};
const click=async(name)=>page.getByRole("button",{name,exact:true}).click();
const list=()=>page.getByTestId("lesson-list");

async function waitTitle(title){await page.getByTestId("strip-title").filter({hasText:title}).waitFor()}
async function expectList(title){await list().getByText(title,{exact:true}).waitFor();check(page.url().includes("topic=structure-1.1") && page.url().includes("flow=HL"),"same topic and HL flow after returning")}
try{
  page.on("dialog",d=>d.accept().catch(()=>{}));
  page.on("pageerror",e=>console.log("PAGE ERROR",e.message));
  await page.goto(BASE+"/admin/learn-content");
  await page.waitForFunction(()=>!!window.__mockDb);
  await page.evaluate(()=>{
    const db=window.__mockDb.get();
    db.learn_pages=[
      {id:"sl1",parent_topic:"structure-1.1",lesson_code:"S1.1.1",syllabus_codes:["S1.1.1"],title:"Shared lesson",level:"SL/HL",status:"published",display_order:1,display_order_sl:1,display_order_hl:1},
      {id:"hl1",parent_topic:"structure-1.1",lesson_code:"S1.1.2",syllabus_codes:[],title:"HL example",level:"HL",status:"draft",display_order:2,display_order_sl:2,display_order_hl:2},
      {id:"other",parent_topic:"structure-1.2",lesson_code:"S1.2.1",syllabus_codes:[],title:"Other topic",level:"SL/HL",status:"published",display_order:1,display_order_sl:1,display_order_hl:1}
    ];
    db.learn_blocks=[{id:"hl-block",page_id:"hl1",block_type:"rich_text",position:0,visible:true,content:{title:"Block",html:"<p>Text</p>"}},{id:"other-block",page_id:"other",block_type:"rich_text",position:0,visible:true,content:{title:"Other",html:"<p>Keep</p>"}}];
    db.learn_check_questions=[{id:"hl-q",page_id:"hl1",question_id:"shared-q",position:0}];db.questions=[{id:"shared-q",status:"published",question_content:"Keep me"}];
    window.__mockDb.persist();
  });
  await page.reload();
  await page.getByRole("button",{name:/Models of the particulate nature/}).click();
  await page.getByRole("button",{name:/Introduction to the particulate nature/}).click();
  await list().getByText("Shared lesson",{exact:true}).waitFor();
  await click("HL flow"); await expectList("HL example");
  await click("Edit HL example"); await waitTitle("HL example");
  await click("Publish");
  await page.waitForFunction(()=>window.__mockDb.get().learn_pages.find(x=>x.id==="hl1").status==="published");
  await click("Back to Learn Content"); await expectList("HL example");
  check(await list().getByText("published",{exact:true}).count()===2,"published status refreshed on list");
  await click("Edit HL example"); await waitTitle("HL example");
  await click("Preview as Student");
  await page.getByText("Preview as Student",{exact:true}).waitFor();
  await click("Back"); await waitTitle("HL example");
  check(true,"global Back closes student preview first");
  await click("Back"); await expectList("HL example");
  await click("Edit HL example"); await waitTitle("HL example");
  await page.goBack(); await expectList("HL example");
  await click("Create Lesson");
  await page.locator('input[placeholder="e.g. S1.1 Matter"]').fill("S1.1 Test");
  const titleInput=page.getByTestId("lesson-details-fields").locator("input").nth(1);
  await titleInput.fill("Fresh lesson");
  await click("Save Draft"); await page.waitForURL(/admin\/learn-content\/m/);
  await waitTitle("Fresh lesson"); await click("Back to Learn Content"); await expectList("Fresh lesson");
  await click("Delete HL example"); await page.getByRole("dialog").waitFor();
  await click("Cancel");
  check(await page.evaluate(()=>window.__mockDb.get().learn_pages.some(x=>x.id==="hl1")),"cancel leaves lesson intact");
  await click("Delete HL example"); await page.getByRole("dialog").getByRole("button",{name:"Delete lesson",exact:true}).click(); 
  await page.getByRole("dialog").waitFor({state:"hidden"});
  check(await page.evaluate(()=>{const d=window.__mockDb.get();return !d.learn_pages.some(x=>x.id==="hl1")&&!d.learn_blocks.some(x=>x.page_id==="hl1")&&!d.learn_check_questions.some(x=>x.page_id==="hl1")&&d.learn_pages.some(x=>x.id==="other")&&d.learn_blocks.some(x=>x.id==="other-block")&&d.questions.some(x=>x.id==="shared-q");}),"confirmed deletion cascades only lesson-owned mock rows");
  await expectList("Shared lesson");
  await page.reload(); await expectList("Shared lesson");
  await click("Content overview, search and review");
  await page.getByTestId("overview-search").fill("Shared lesson");
  await page.getByTestId("overview-list").getByText("Shared lesson",{exact:true}).waitFor();
  await page.getByTestId("overview-list").getByRole("button",{name:"Open",exact:true}).click(); await waitTitle("Shared lesson");
  await click("Back"); await page.getByTestId("overview-search").waitFor();
  check(await page.getByTestId("overview-search").inputValue()==="Shared lesson","overview search restored after editor");
  await page.goto(BASE+"/admin/learn-content/other");await waitTitle("Other topic");await click("Back to Learn Content");
  await list().getByText("Other topic",{exact:true}).waitFor();check(page.url().includes("topic=structure-1.2"),"direct editor link returns to correct parent");
  // Editor and overview delete affordances, and a stale delete must fail visibly.
  await page.goto(BASE+"/admin/learn-content?topic=structure-1.1&flow=HL"); await expectList("Fresh lesson");
  await click("Edit Fresh lesson"); await waitTitle("Fresh lesson");
  await click("Delete lesson"); await page.getByRole("dialog").getByRole("button",{name:"Delete lesson",exact:true}).click();
  await expectList("Shared lesson");
  check(await list().getByText("Fresh lesson",{exact:true}).count()===0,"delete from editor returns to same topic");
  await click("Content overview, search and review"); await page.getByTestId("overview-search").fill("Other topic");
  await page.getByTestId("overview-list").getByText("Other topic",{exact:true}).waitFor();
  // Simulate a concurrent deletion; a zero-row response must not be reported as success.
  await page.evaluate(()=>{const db=window.__mockDb.get();window.__otherForTest=db.learn_pages.find(r=>r.id==="other");db.learn_pages=db.learn_pages.filter(r=>r.id!=="other");});
  await click("Delete Other topic"); await page.getByRole("dialog").getByRole("button",{name:"Delete lesson",exact:true}).click();
  await page.getByRole("dialog").getByRole("alert").filter({hasText:"not deleted"}).waitFor();
  check(true,"zero-row deletion displays an error, not success");
  await page.evaluate(()=>window.__mockDb.get().learn_pages.push(window.__otherForTest));
  await page.getByRole("dialog").getByRole("button",{name:"Delete lesson",exact:true}).click();
  await page.getByRole("dialog").waitFor({state:"hidden"});
  check(!await page.evaluate(()=>window.__mockDb.get().learn_pages.some(r=>r.id==="other")),"overview can delete a lesson after retry");
  // Question Bank filter navigation and imports.
  await page.goto(BASE+"/admin/question-bank");
  await page.getByPlaceholder("Topic code (e.g. S1.1)").fill("S1.1");
  await click("Import Questions"); await page.waitForURL(/question-bank\/import/); await click("Back");
  await page.getByPlaceholder("Topic code (e.g. S1.1)").waitFor();
  check(await page.getByPlaceholder("Topic code (e.g. S1.1)").inputValue()==="S1.1","Question Bank filters retained through import");
  // Library preview should return to the chosen import, not the first one.
  await page.evaluate(()=>{
    const db=window.__mockDb.get();
    db.lesson_library_imports=[{id:"i1",label:"First batch",curriculum:"ib-dp",subject:"Chemistry",status:"published",access_tier:"free",expected_files:1},{id:"i2",label:"Second batch",curriculum:"ib-dp",subject:"Chemistry",status:"published",access_tier:"free",expected_files:1}];
    db.lesson_library_files=[{id:"f2",import_id:"i2",filename:"review.pdf",relative_path:"Session 2/review.pdf",curriculum:"ib-dp",subject:"Chemistry",extension:"pdf",role:"slides",source_ready:true,preview_count:1,download_allowed:false}];
    window.__mockDb.persist();
  });
  await page.goto(BASE+"/admin/lesson-library"); await page.getByRole("button",{name:/Second batch/}).click();
  await page.getByRole("link",{name:"Review",exact:true}).click(); await page.getByTestId("library-present").waitFor();
  await click("Exit"); await page.getByTestId("admin-lesson-library").waitFor();
  await page.getByRole("heading",{name:"Second batch",exact:true}).waitFor();
  check(true,"library preview Exit restores the selected import");
  // Teaching decks: immediate Back after edit flushes the pending autosave.
  await page.goto(BASE+"/admin/decks?view=editable");
  await page.getByTestId("admin-deck-new").click();
  await page.getByTestId("deck-m-title").fill("Admin navigation test deck");
  await click("Back to Teaching decks");
  await page.getByTestId("admin-deck-list").getByText("Admin navigation test deck",{exact:true}).waitFor();
  check(true,"deck Back flushes pending edit before list");
  await page.getByRole("button",{name:"Delete Admin navigation test deck",exact:true}).click();
  await page.getByTestId("admin-deck-list").getByText("Admin navigation test deck",{exact:true}).waitFor({state:"hidden"});
  check(true,"newly created deck can be deleted");
  console.log(passed+" checks passed");
}finally{await page.screenshot({path:"/tmp/elab-admin-nav-test.png"}).catch(()=>{});await browser.close()}
