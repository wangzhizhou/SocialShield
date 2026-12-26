const {chromium,webkit}=require("playwright");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const out=process.env.S1_OUTPUT||"artifacts/s1";fs.mkdirSync(out,{recursive:true});
const root=process.env.S1_URL||"http://127.0.0.1:8787";
const url=root+"/#experience-s1";
(async()=>{
 const name=process.env.S1_BROWSER||"chromium",browser=await (name==="webkit"?webkit:chromium).launch({headless:true,...(process.env.S1_CHROMIUM_PATH?{executablePath:process.env.S1_CHROMIUM_PATH,args:["--no-sandbox"]}:{})});
 try{
  for(const [kind,viewport,mobile] of [["desktop",{width:1280,height:800},false],["mobile",{width:390,height:844},true]]){
   const ctx=await browser.newContext({viewport,hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1});const page=await ctx.newPage();const errors=[];page.on("pageerror",e=>errors.push(e.message));
   const shell=page.locator(".s1-shell");
   async function view(){return page.evaluate(()=>fetch("/api/s1/state").then(r=>r.json()));}
   async function shot(tag){await page.locator(".s1-stage[data-ready=true]").waitFor();await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()));await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});await page.screenshot({path:out+"/"+kind+"-"+tag+".png"});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);if(mobile&&await page.locator(".s1-speech.you").isVisible()){const overlap=await page.evaluate(()=>{const a=document.querySelector(".s1-speech.you").getBoundingClientRect(),b=document.querySelector(".s1-goal").getBoundingClientRect();return Math.min(a.right,b.right)>Math.max(a.left,b.left)&&Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top);});assert.equal(overlap,false,"player speech must not obscure the current arrangement");}}
   async function action(id){let button=page.locator('[data-action="'+id+'"]');if(!await button.isVisible()){await page.getByRole("button",{name:/其他行动/}).click();button=page.locator('[data-action="'+id+'"]');}const old=(await view()).revision;await button.click();await page.waitForFunction(n=>fetch("/api/s1/state").then(r=>r.json()).then(s=>s.revision>n),old);await page.waitForTimeout(120);}
   await page.goto(url);await shell.waitFor();await page.locator(".s1-stage[data-ready=true]").waitFor();assert.equal((await view()).status,"requested");await shot("01-opening");
   // Optional movement and direct return to NPC, without altering the authoritative request.
   if(!mobile){await page.keyboard.press("Shift");await page.keyboard.down("s");await page.waitForTimeout(250);await page.keyboard.up("s");assert.equal((await view()).revision,0);await page.getByRole("button",{name:/与陈岚/}).click();await page.locator('[data-action="accept"]').waitFor();}
   await action("accept");assert.equal((await view()).status,"accepted");await shot("02-accepted");
   if(mobile){await action("work_report");assert.match((await view()).outcome,/迟交15分钟/);}
   else{await action("negotiate");assert.equal((await view()).task.due,"16:50");await shot("03-offer");await action("agree");assert.equal((await view()).task.due,"17:20");await shot("04-confirmed");await action("work_minutes");assert.match((await view()).outcome,/均在确认后的期限内/);}
   await shot("05-outcome");await action("replay");assert.equal((await view()).attempt,2);assert.equal((await view()).status,"requested");
   await action("ask_scope");await action("ask_time");await shot("06-clarify");await action("defer");await shot("07-deferred");await action("next");
   await page.waitForFunction(()=>document.querySelector(".s1-shell")?.dataset.scene==="social");await shot("08-social");await action("ask_scope");await action("ask_time");await action("ask_condition");await action("accept");await shot("09-social-consequence");await action("next");
   await page.waitForFunction(()=>document.querySelector(".s1-shell")?.dataset.scene==="consumer");
   const fresh=await view();assert.equal(fresh.mode,"independent");assert.equal(fresh.known.length,0);assert.equal(fresh.choices.some(c=>c.id==="help"),false);assert.doesNotMatch(JSON.stringify(fresh),/200元|无自动续费/);await shot("10-transfer");
   await action("ask_scope");await action("ask_time");await shot("11-known-conditions");
   if(mobile){await page.getByRole("button",{name:/其他行动/}).click();await page.locator('[data-action="sample"]').click();await page.locator("#s1-text").fill("我想先确认总价和使用条件，再作决定。");await page.getByRole("button",{name:"保存这句话"}).click();await page.waitForFunction(()=>fetch("/api/s1/state").then(r=>r.json()).then(s=>s.expressionSample));await page.locator('[data-action="accept"]').waitFor();}
   await action("accept");await shot("12-transfer-outcome");await action("next");await page.waitForFunction(()=>document.querySelector(".s1-shell")?.dataset.phase==="complete");await shot("13-complete");const report=await view();assert.equal(report.history.length,4);assert.equal(report.history[0].hinted,false);assert.equal(report.history[1].hinted,true);assert.equal(report.history[3].expressionSample,mobile);assert.equal(report.history[3].actions.find(e=>e.action==="accept").knownCount,2);
   assert.deepEqual(errors,[]);await ctx.close();console.log(kind+" S1 full loop OK");
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
