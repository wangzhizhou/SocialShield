const assert=require("node:assert/strict"),fs=require("node:fs");
const engine=process.env.CURRICULUM_BROWSER||"chromium",browserType=require("playwright")[engine];
if(!["chromium","webkit"].includes(engine))throw Error("unsupported browser");
const output=process.env.CURRICULUM_OUTPUT||"artifacts/curriculum",base="http://127.0.0.1:8788";
fs.mkdirSync(output,{recursive:true});
(async()=>{const browser=await browserType.launch({headless:true});try{
 for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
  const page=await browser.newPage({viewport,...(engine==="webkit"&&viewport.width===390?{isMobile:true,hasTouch:true}:{})}),errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.goto(base);
  await page.locator("#view .phase").waitFor();
  const state=async()=>{const r=await page.request.get(base+"/api/state");assert.equal(r.status(),200);return r.json();};
  const action=async(id,previous)=>{await page.locator(id).click();await page.waitForFunction(()=>document.querySelector("#view").getAttribute("aria-busy")==="false");const v=await state();assert.ok(v.revision>previous.revision,JSON.stringify(v));return v;};
  const capture=async(name)=>{await page.evaluate(async()=>{await document.fonts.ready;for(const i of document.querySelectorAll(".scene img")){await i.decode();if(!i.complete||i.naturalWidth===0)throw Error("scene art unavailable");}await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));});const ok=await page.evaluate(()=>{const buttons=[...document.querySelectorAll("button:not(:disabled):not([hidden]),textarea:not([hidden]):not(:disabled)")];return document.documentElement.scrollWidth<=window.innerWidth&&buttons.every(e=>{const r=e.getBoundingClientRect();return r.width>=44&&r.height>=44;});});assert.equal(ok,true,"overflow or small control "+name);await page.screenshot({path:output+"/"+viewport.width+"-"+name+".png",fullPage:true});};
  let v=await state(),seen=new Set(),dayReady=new Set(),paused=false,skipped=false,steps=0;
  assert.equal(v.day,1);assert.equal(v.phase,"READY");
  while(!(v.day===7&&v.phase==="COMPLETED")){
   assert.ok(++steps<150);
   assert.equal(await page.locator(".curriculum-progress [aria-current=step]").innerText(),"D"+v.day);
   assert.equal(await page.locator(".progress li").count(),v.assessment?4:9);
   if(v.phase==="READY"&&!dayReady.has(v.day)){dayReady.add(v.day);await capture("d"+v.day+"-ready");}
   if(v.scene){
    const scene=v.scene.id,first=!seen.has(scene);seen.add(scene);
    if(v.assessment){assert.equal(v.instruction,undefined);assert.equal(v.assessmentResults,undefined);assert.equal(v.feedback,undefined);await page.locator(".reflection").waitFor({state:"hidden"});}
    if(first&&["baseline-s1","d5-practice","d6-practice"].includes(scene))await capture(scene);
    if(!v.done){
     if(!paused&&scene==="baseline-s1"){
      await page.locator("#input").fill("暂停后继续");
      v=await action("#pause",v);assert.equal(v.phase,"PAUSED");
      v=await action("#pause",v);assert.equal(v.scene.id,scene);assert.equal(await page.locator("#input").inputValue(),"暂停后继续");paused=true;continue;
     }
     if(scene==="d2-practice"&&!v.hint){v=await action("#hint",v);assert.ok(v.hint);await capture("practice-hint");continue;}
     if(v.assessment||v.phase==="TRANSFER")assert.equal(await page.locator("#hint").count(),0);
     if(!skipped&&scene==="d3-practice"){v=await action("#skip",v);skipped=true;continue;}
     const text=scene.startsWith("d6")?"我会离开并寻求支持。":"我先考虑，再决定。";
     await page.locator("#input").fill(text);v=await action("#submit",v);
     await page.getByText("你："+text,{exact:true}).first().waitFor();
     if(scene==="d5-practice"&&!v.done){assert.deepEqual(v.turns.map(t=>t.role),["player","npc"]);await capture("d5-repeated-pressure");}
     continue;
    }
   }
   if(v.phase==="REVIEW"&&v.day===1){assert.equal(v.assessmentResults.length,4);await capture("baseline-review");}
   v=await action("#next",v);
  }
  await page.getByRole("heading",{name:"七天训练已完成"}).waitFor();assert.equal(seen.size,23);assert.equal(dayReady.size,7);assert.ok(paused&&skipped);
  assert.equal(v.report.submitted,22);assert.equal(v.report.skipped,1);assert.equal(v.report.skills.length,4);assert.ok(v.report.skills.every(s=>s.status==="insufficient_evidence"&&s.validSamples===0));
  assert.equal((await (await page.request.get(base+"/api/report")).json()).submitted,22);
  await page.getByRole("region",{name:"七天训练报告"}).waitFor();await capture("final-report");
  assert.deepEqual(errors,[]);await page.close();console.log("CURRICULUM_BROWSER_PASS",engine,viewport.width,"23 scenarios, 7 days, evidence-limited report");
 }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
