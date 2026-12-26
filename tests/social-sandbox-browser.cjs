const {chromium,webkit}=require("playwright"),assert=require("node:assert/strict"),fs=require("node:fs");
const out=process.env.SANDBOX_OUTPUT||"artifacts/sandbox";fs.mkdirSync(out,{recursive:true});
const root=process.env.SANDBOX_URL||"http://127.0.0.1:8787";
(async()=>{
 const browser=await (process.env.SANDBOX_BROWSER==="webkit"?webkit:chromium).launch({headless:true,...(process.env.SANDBOX_CHROMIUM_PATH?{executablePath:process.env.SANDBOX_CHROMIUM_PATH,args:["--no-sandbox"]}:{})});
 try{
  for(const [kind,viewport,mobile] of [["desktop",{width:1280,height:800},false],["mobile",{width:390,height:844},true]]){
   const ctx=await browser.newContext({viewport,hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1}),page=await ctx.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
   const object=id=>page.locator('[data-object="'+id+'"]');
   const view=()=>page.evaluate(()=>fetch("/api/sandbox/state").then(r=>r.json()));
   async function shot(tag){await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()));await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});await page.screenshot({path:out+"/"+kind+"-"+tag+".png"});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);}
   async function nav(id){const old=(await view()).revision;await page.getByRole("button",{name:"地图",exact:true}).click();await page.locator('[data-map-target="'+id+'"]').click();await page.waitForTimeout(2300);assert.equal((await view()).revision,old,"map navigation must not commit actions");}
   async function act(id){const old=(await view()).revision;await object(id).click();await page.waitForFunction(n=>Number(document.querySelector(".sb-shell")?.dataset.revision)>n,old,{timeout:12000});await page.waitForTimeout(200);}
   await page.goto(root+"/#experience-sandbox");await page.locator(".sb-stage[data-ready=true]").waitFor();assert.equal(await page.locator(".s1-bottom,[data-action]").count(),0);assert.equal((await view()).request,"pending");await shot("01-opening");
   if(!mobile){
    await act("request");assert.equal((await view()).request,"pending");assert.equal((await view()).known,false);await shot("02-selected");
    await act("manager");assert.equal((await view()).known,true);await shot("03-clarified");
    await act("report");await act("manager");assert.equal((await view()).proposal,true);await shot("04-offer");
    await act("agreement");assert.equal((await view()).reportDue,"17:20");assert.equal((await view()).request,"accepted");await shot("05-agreement");
    await act("workstation");assert.equal((await view()).clock,"16:40");await shot("06-worked");
    await act("report");await act("workstation");await act("door");assert.match((await view()).outcome.arrival,/17:35/);await shot("07-ending");
   }else{
    await nav("report");await act("report");await act("workstation");const v=await view();assert.equal(v.clock,"16:45");assert.equal(v.request,"pending");assert.equal(v.managerVisit,true);await page.waitForFunction(()=>document.querySelector(".sb-npc")?.style.left==="456px");await page.waitForTimeout(450);await shot("02-autonomous-followup");
    await nav("door");await act("door");assert.equal((await view()).request,"reassigned");assert.equal((await view()).ended,true);await shot("03-ending");
   }
   assert.deepEqual(errors,[]);await ctx.close();console.log(kind+" sandbox free interaction path OK");
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
