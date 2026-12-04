import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
const syncWorkflow=await readFile(".github/workflows/portfolio-sync.yml","utf8");
const validationWorkflow=await readFile(".github/workflows/portfolio-validation.yml","utf8");
const legacyApp=await readFile("app.js","utf8");
const legacyStyles=await readFile("src/styles.css","utf8");
const catalogue=JSON.parse(await readFile("data/projects.json","utf8")).projects;
if (!/fetch-depth:\s*0/.test(syncWorkflow)) throw new Error("Portfolio sync must fetch full Git history before rebasing.");
if (!/for attempt in 1 2 3/.test(syncWorkflow) || !/git fetch origin main/.test(syncWorkflow) || !/git rebase origin\/main/.test(syncWorkflow) || !/git push origin HEAD:main/.test(syncWorkflow) || !/git rebase --abort/.test(syncWorkflow)) throw new Error("Portfolio sync must rebase safely and retry rejected pushes without overwriting remote work.");
const previewLine=syncWorkflow.match(/PREVIEW_PROJECT_SLUG:\s*([^\r\n]+)/)?.[1]||"";
const previewSlugs=previewLine.split(",").map(value=>value.trim()).filter(Boolean);
if(catalogue.length!==8)throw new Error("The public portfolio catalogue must retain exactly eight products.");
if(previewSlugs.length!==8||new Set(previewSlugs).size!==8)throw new Error("The scheduled screenshot workflow must cover all eight catalogue projects exactly once.");
if(/Profile photo update:|register-profile-photo\.mjs|data\/profile\.json|assets\/profile\//.test(syncWorkflow+validationWorkflow))throw new Error("Retired personal profile-photo automation must stay removed.");
if(/defaultProfileImage|renderProfile\(|profile-avatar|profile-photo-status|avatars\.githubusercontent\.com/.test(legacyApp))throw new Error("Legacy code must not restore a personal photo or GitHub avatar fallback.");
if(/\.hero-portrait|\.hero-monogram-card|\.hero-monogram-mark|\.about-avatar-mark|\.portrait-outline|\.portrait-label|\.portrait-accent/.test(legacyStyles))throw new Error("Personal-photo and face-card placeholder styles must stay removed.");
const modulePath=process.env.PLAYWRIGHT_MODULE||"playwright";
const {chromium}=await import(modulePath);
const root=path.resolve("dist");
const mime={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json; charset=utf-8",".svg":"image/svg+xml",".jpg":"image/jpeg",".webp":"image/webp",".png":"image/png"};
const server=createServer(async(req,res)=>{
 try{
  let pathname=decodeURIComponent(new URL(req.url||"/","http://127.0.0.1").pathname);
  if(pathname==="/")pathname="/index.html";
  if(pathname==="/research"||pathname==="/research/")pathname="/research/index.html";
  const file=path.resolve(root,"."+pathname);
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end("Forbidden");return;}
  const bytes=await readFile(file);
  res.writeHead(200,{"Content-Type":mime[path.extname(file)]||"application/octet-stream"});res.end(bytes);
 }catch{res.writeHead(404).end("Not found");}
});
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
const origin="http://127.0.0.1:"+server.address().port;
const browser=await chromium.launch({headless:true});
const errors=[];
const network=[];
async function waitReady(page){
 try{await page.waitForFunction(()=>document.documentElement.dataset.appReady==="true",{timeout:10000});}
 catch(error){
  const state=await page.evaluate(()=>({
   title:document.title,root:document.querySelector("#root")?.innerText?.slice(0,1200)||"",
   scripts:[...document.scripts].map(s=>s.src||"inline"),appReady:document.documentElement.dataset.appReady||null,
   head:document.documentElement.innerHTML.slice(0,1800)
  })).catch(e=>({inspectionError:e.message}));
  throw new Error("React did not mount. Runtime errors: "+errors.join(" | ")+"; failed requests: "+network.join(" | ")+"; DOM: "+JSON.stringify(state)+"; "+error.message);
 }
 await page.locator(".site-header").waitFor({state:"visible"});
}
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000},deviceScaleFactor:1});
 page.on("pageerror",e=>errors.push(e.message));
 page.on("console",m=>{if(m.type()==="error")errors.push(m.text());});
 page.on("requestfailed",r=>network.push(r.url()+" :: "+(r.failure()?.errorText||"failed")));
 await page.goto(origin,{waitUntil:"domcontentloaded"});await waitReady(page);
  if(await page.locator(".hero-portrait, .hero-monogram-card, .about-identity, .about-avatar-mark, a[href*=change-profile-photo]").count())throw new Error("Personal profile-photo area or change-photo link must remain removed.");
 const source=JSON.parse(await readFile("data/projects.json","utf8")).projects;
 if(await page.locator(".project-card").count()!==source.length||source.length!==8)throw new Error("Expected all eight preserved project cards.");
 const counts={completed:6,live:8,progress:2};
 for(const [filter,expected] of Object.entries(counts)){
  await page.locator('[data-status-filter="'+filter+'"]').click();
  const actual=await page.locator(".project-card").evaluateAll(nodes=>nodes.filter(n=>n.offsetParent!==null).length);
  if(actual!==expected)throw new Error(filter+" filter expected "+expected+", observed "+actual+".");
 }
 await page.locator('[data-status-filter="all"]').click();
 const projectDisciplineCounts={markets:2,research:2,systems:2,products:1,client:1};
 for(const [filter,expected] of Object.entries(projectDisciplineCounts)){
  await page.locator('[data-discipline-filter="'+filter+'"]').click();
  const actual=await page.locator(".project-card").evaluateAll(nodes=>nodes.filter(n=>n.offsetParent!==null).length);
  if(actual!==expected)throw new Error("Project discipline "+filter+" expected "+expected+", observed "+actual+".");
 }
 await page.locator('[data-discipline-filter="all"]').click();
 const images=await page.locator(".project-image").evaluateAll(nodes=>nodes.map(n=>({src:n.getAttribute("src"),width:n.naturalWidth,height:n.naturalHeight})));
 if(images.length!==8||images.some(x=>!x.width||!x.height))throw new Error("One or more actual project screenshots did not load.");
 if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw new Error("Horizontal overflow on desktop.");
 await page.setViewportSize({width:806,height:1000});
 const homePortraitColumns=await page.evaluate(()=>Object.fromEntries([
  ".project-grid",".focus-grid",".progress-grid",".about-layout",".campus-gallery-grid"
 ].map(selector=>[selector,getComputedStyle(document.querySelector(selector)).gridTemplateColumns.split(" ").length])));
 if(Object.values(homePortraitColumns).some(columns=>columns!==1))throw new Error("The 806px phone layout must keep the homepage in one vertical column: "+JSON.stringify(homePortraitColumns));
 if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw new Error("Horizontal overflow at the 806px phone width.");

 await page.setViewportSize({width:390,height:844});
 if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw new Error("Horizontal overflow at 390px.");
 await page.locator(".menu-toggle").click();
 if(await page.locator(".menu-toggle").getAttribute("aria-expanded")!=="true")throw new Error("Mobile navigation did not open.");
 await page.locator(".menu-toggle").click();
 if(await page.locator(".menu-toggle").getAttribute("aria-expanded")!=="false")throw new Error("Mobile navigation did not close.");
 await page.setViewportSize({width:360,height:800});
 if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw new Error("Horizontal overflow at 360px.");
 await page.locator(".menu-toggle").click();
 await page.locator('a[href="/research/"]').first().click();
 await page.waitForURL("**/research/");await waitReady(page);
 if(await page.locator(".research-card").count()!==8)throw new Error("Research archive should show eight case studies.");
 const researchCounts={all:8,markets:2,macro:2,systems:1,products:3};
 for(const [filter,expected] of Object.entries(researchCounts)){
  await page.locator('[data-research-filter="'+filter+'"]').click();
  const actual=await page.locator(".research-card").evaluateAll(nodes=>nodes.filter(n=>n.offsetParent!==null).length);
  if(actual!==expected)throw new Error("Research filter "+filter+" expected "+expected+", observed "+actual+".");
 }
 await page.locator('[data-research-filter="all"]').click();
 if(await page.locator(".kfa-report-showcase").count()!==1)throw new Error("Research archive must feature the Kenya Financial Analytics report suite.");
 if(await page.locator(".kfa-output-card").count()!==3)throw new Error("Expected Excel, PowerPoint and Power BI output cards.");
 const reportLinks=[
  "https://kenya-financial-analytics.vercel.app/api/report",
  "https://kenya-financial-analytics.vercel.app/api/presentation",
  "https://kenya-financial-analytics.vercel.app/api/powerbi"
 ];
 for(const href of reportLinks)if(await page.locator('.kfa-output-card a[href="'+href+'"]').count()!==1)throw new Error("Missing report output link: "+href);
 if(await page.locator('a[href="https://kenya-financial-analytics.vercel.app/"]').count()<1)throw new Error("Research showcase must link back to the original Kenya Financial Analytics website.");
 if(await page.locator(".report-row").count()!==3)throw new Error("Expected three additional research reports and technical notes.");
 for(const width of [806,686]){
  await page.setViewportSize({width,height:1000});
  const portraitColumns=await page.evaluate(()=>Object.fromEntries([
   ".research-hero",".research-card",".kfa-report-body",".kfa-output-grid"
  ].map(selector=>[selector,getComputedStyle(document.querySelector(selector)).gridTemplateColumns.split(" ").length])));
  if(Object.values(portraitColumns).some(columns=>columns!==1))throw new Error("Research layout must remain single-column at "+width+"px: "+JSON.stringify(portraitColumns));
  if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw new Error("Horizontal overflow on the "+width+"px portrait research layout.");
  if(await page.locator(".kfa-output-card").evaluateAll(nodes=>nodes.some(node=>node.offsetWidth>node.parentElement.clientWidth)))throw new Error("Report output cards must fit within the portrait viewport.");
 }
 if(errors.length)throw new Error("Browser errors: "+errors.join(" | "));
 console.log("PASS: 8 project cards, all status and discipline filters, real screenshot assets.");
 console.log("PASS: 8 research cases, 5 research filters and 4 reports.");
 console.log("PASS: desktop, 390px and 360px layouts; mobile navigation; no browser errors.");
}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}


const syncSource = await readFile(path.resolve("scripts/sync.mjs"), "utf8");
if (syncSource.includes("projects.push(") || syncSource.includes("data/projects.json")) {
  throw new Error("GitHub progress sync must not add, remove, or rewrite the authoritative portfolio catalogue.");
}
const authoritativeCatalogue = JSON.parse(await readFile(path.resolve("data/projects.json"), "utf8"));
const gdpProject = authoritativeCatalogue.projects.find((project) => project.repository === "gdp-dashboard");
if (!gdpProject || !gdpProject.source_url?.endsWith("/tree/main")) {
  throw new Error("GDP Atlas source link must point to the current gdp-dashboard main branch.");
}
