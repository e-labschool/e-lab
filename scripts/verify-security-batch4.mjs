import assert from "node:assert/strict";
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||"/opt/node-tools/node_modules/playwright/index.mjs");
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||"/opt/pw-browsers/chromium-1243/chrome-linux64/chrome",args:["--no-sandbox","--disable-dev-shm-usage"]});
const page=await browser.newPage();const base=process.env.BASE_URL||"http://127.0.0.1:5301";
try{
 await page.addInitScript(()=>localStorage.setItem("mock-role","none"));
 await page.goto(base+"/");await page.waitForFunction(()=>window.__mockDb);
 const demo=page.locator("[data-live-demo]");await demo.waitFor();assert.equal(await demo.getAttribute("data-running"),"false");
 await page.locator("[data-run-demo]").click();await page.waitForURL("**/auth?**");assert.match(new URL(page.url()).searchParams.get("next"),/^\/interactives\//);
 for(const route of ["/topics","/explore","/interactives","/interactives/build-an-atom","/simulation/build-an-atom","/teacher/teach","/teacher/lesson-library/abc/present"]){
  await page.goto(base+route);await page.waitForURL("**/auth?**");assert.equal(new URL(page.url()).searchParams.get("next"),route);
 }
 console.log("Security UI: signed-out homepage shows static preview; Run opens sign-in; all tested content/deep links redirect to authentication.");
}finally{await browser.close();}
