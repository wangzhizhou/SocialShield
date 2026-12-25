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
 let calls=0,release,markStarted,happy=false;const late=new Promise(r=>{release=r;});const started=new Promise(r=>{markStarted=r;});
 const model={async complete(_system,data){
  calls++;
  if(happy){
   if(data.rubric){
    const t=data.turns.find(t=>t.role==="player");
    return {scores:{S1:"2",S2:"NA",S3:"NA",S4:"NA"},evidence:{S1:{turn_id:t.id,quote:t.text,scene_facts:[data.scene.facts[0]],reason:"询问关键条件"}},safetyFlags:[],externalRisks:[]};
   }
   const ids={"具体范围是什么？":"scope","截止期限是什么？":"deadline","需要多久？":"duration","总价多少钱？":"price"};
   const id=ids[data.input];return id?{intent:"clarify",move_id:"disclose_fact",fact_ids:[id]}:{intent:"other",move_id:"end",fact_ids:[]};
  }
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
  // Exercise the complete AI-mode Day 2 path with a fresh isolated session.
  happy=true;calls=0;await page.close();
  const full=await browser.newPage({viewport:{width:390,height:844}});const fullErrors=[];full.on("pageerror",e=>fullErrors.push(e.message));
  await full.goto("http://127.0.0.1:"+server.address().port+"/");
  const waitPhase=p=>full.locator("#view .phase").filter({hasText:new RegExp("^"+p+"$")}).waitFor();
  const next=async p=>{await full.locator("#next").click();await waitPhase(p);};
  const say=async text=>{await full.locator("#input").fill(text);await full.locator("#submit").click();await full.getByText("你："+text,{exact:true}).waitFor();};
  await waitPhase("READY");await next("INSTRUCTION");await next("DEMONSTRATION");await next("PRACTICE");
  await say("具体范围是什么？");await full.getByText("NPC：整理两页会议纪要",{exact:true}).waitFor();
  await say("截止期限是什么？");await full.getByText("NPC：今天17点前",{exact:true}).waitFor();
  await next("FEEDBACK");await full.getByText(/这次回应体现了澄清请求的行为/).waitFor();
  await next("RETRY");await say("需要多久？");await full.getByText("NPC：约两小时",{exact:true}).waitFor();
  await say("我先不承诺。");await next("TRANSFER");
  await say("总价多少钱？");await full.getByText("NPC：总价200元",{exact:true}).waitFor();
  await say("我考虑一下。");assert.equal(await full.getByText(/AI 候选复盘/).count(),0);
  await next("REVIEW");await full.getByText(/这次回应体现了澄清请求的行为/).waitFor();
  await full.screenshot({path:"artifacts/day2-ai/390-ai-review.png",fullPage:true});
  await next("COMPLETED");await full.getByRole("heading",{name:"今日训练已完成"}).waitFor();
  await full.screenshot({path:"artifacts/day2-ai/390-ai-completed.png",fullPage:true});
  assert.equal(calls,9);assert.deepEqual(fullErrors,[]);
  console.log("DAY2_AI_UI_FULL_PASS scripted transport; no early transfer feedback; not a live model");
 }finally{release?.({intent:"other",move_id:"end",fact_ids:[]});await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
