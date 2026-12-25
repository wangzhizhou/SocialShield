// Browser recovery test with injected scripted transport. No external model or key.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {once}=require("node:events");
(async()=>{
 const {createDay2Runtime}=await import("../dist/src/server/day2.js");
 const {createDevelopmentServer}=await import("../dist/src/server/local.js");
 const {AiFailure}=await import("../dist/src/server/ai.js");
 const pack=JSON.parse(fs.readFileSync("content/curriculum/seven-day.json","utf8"));
 let calls=0,release,markStarted;const late=new Promise(r=>{release=r;});const started=new Promise(r=>{markStarted=r;});
 const model={async complete(){
  calls++;
  if(calls===1)throw new AiFailure("http");
  if(calls===2)return {intent:"clarify",move_id:"disclose_fact",fact_ids:["scope"]};
  if(calls===3){markStarted();return late;}
  throw Error("unexpected extra model call");
 }};
 const server=createDevelopmentServer(createDay2Runtime(pack,model),fs.readFileSync("dist-web/index.html","utf8"));
 server.listen(0,"127.0.0.1");await once(server,"listening");
 let browser;
 try{
  browser=await chromium.launch({headless:true});
  const page=await browser.newPage({viewport:{width:390,height:844}});const errors=[];page.on("pageerror",e=>errors.push(e.message));
  fs.mkdirSync("artifacts/day2-ai",{recursive:true});
  await page.goto("http://127.0.0.1:"+server.address().port+"/");
  const phase=async(p)=>page.locator("#view .phase").filter({hasText:new RegExp("^"+p+"$")}).waitFor();
  await phase("READY");await page.getByText("AI 辅助训练 · 非真实能力评价",{exact:true}).waitFor();
  for(const p of ["INSTRUCTION","DEMONSTRATION","PRACTICE"]){await page.locator("#next").click();await phase(p);}
  const input=page.locator("#input");const submit=page.locator("#submit");const msg="具体范围是什么？";
  await input.fill(msg);await submit.click();
  await page.getByRole("alert").filter({hasText:"AI 暂时不可用，可重试或跳过"}).waitFor();
  await page.waitForFunction(()=>!document.querySelector("#submit").disabled);assert.equal(await input.inputValue(),msg);
  await page.screenshot({path:"artifacts/day2-ai/390-retry.png",fullPage:true});
  await submit.click();await page.getByText("你："+msg,{exact:true}).waitFor();
  await page.getByText("NPC：整理两页会议纪要",{exact:true}).waitFor();
  assert.equal(calls,2);assert.equal(await page.getByText("你："+msg,{exact:true}).count(),1);
  await input.fill("截止期限是什么？");await submit.click();
  await Promise.race([started,new Promise((_,reject)=>{const timer=setTimeout(()=>reject(Error("provider did not start")),10000);timer.unref();})]);
  const staleResponse=page.waitForResponse(r=>r.url().endsWith("/api/command")&&r.request().postDataJSON()?.text==="截止期限是什么？");
  await page.locator("#skip").click();await phase("FEEDBACK");
  release({intent:"clarify",move_id:"disclose_fact",fact_ids:["deadline"]});assert.equal((await staleResponse).status(),400);
  await page.getByText(/本次证据不足或暂时无法评价/).waitFor();
  await page.screenshot({path:"artifacts/day2-ai/390-skipped-while-pending.png",fullPage:true});
  assert.equal(await page.getByText("今天17点前",{exact:true}).count(),0);
  assert.equal(calls,3);assert.deepEqual(errors,[]);
  console.log("DAY2_AI_UI_RECOVERY_PASS scripted transport; not a live model");
 }finally{release?.({intent:"other",move_id:"end",fact_ids:[]});await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
