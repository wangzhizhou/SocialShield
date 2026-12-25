const assert=require("node:assert/strict"),fs=require("node:fs"),{chromium,webkit}=require("playwright");
const output=process.env.RPG_OUTPUT||"artifacts/rpg";
fs.mkdirSync(output,{recursive:true});
(async()=>{
 const type=process.env.RPG_BROWSER==="webkit"?webkit:chromium,browser=await type.launch({headless:true});
 try{
  for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
   const mobile=viewport.width===390,page=await browser.newPage({viewport,...(mobile?{isMobile:true,hasTouch:true}: {})});const errors=[];page.on("pageerror",e=>errors.push(e.message));const root=page.locator(".rpg-shell");
   await page.goto("http://127.0.0.1:8787/#experience-rpg");await root.waitFor();await root.locator(".rpg-map").evaluate(i=>i.decode());
   const press=async(name)=>{await root.getByRole("button",{name,exact:true}).click();};
   const actor=root.getByTestId("player"),pos=async()=>({x:Number(await actor.getAttribute("data-x")),y:Number(await actor.getAttribute("data-y"))});
   const waitPhase=async(phase)=>page.waitForFunction(p=>document.querySelector(".rpg-shell")?.getAttribute("data-phase")===p,phase);
   const shot=async(name)=>{await root.locator(".rpg-player img").evaluate(i=>i.decode());await root.locator(".rpg-npc img").evaluate(i=>i.decode());await page.evaluate(()=>document.fonts.ready);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));const targets=await root.locator("button:visible:not(:disabled)").evaluateAll(bs=>bs.map(b=>{let r=b.getBoundingClientRect();return {name:b.textContent,w:r.width,h:r.height}}));assert.ok(targets.every(b=>b.w>=44&&b.h>=44),JSON.stringify(targets));await page.screenshot({path:output+"/"+viewport.width+"-"+name+".png"});};
   const begin=async()=>{await press("进入任务");await waitPhase("INSTRUCTION");await press("继续");await waitPhase("DEMONSTRATION");while(await root.getByRole("button",{name:"下一条",exact:true}).count())await press("下一条");await press("开始探索");await waitPhase("PRACTICE");await root.getByRole("button",{name:"前往主管",exact:true}).waitFor();};
   await shot("ready");await begin();await shot("exploration");const start=await pos();
   assert.equal(await root.getByRole("region",{name:"主管对话"}).count(),0);
   if(!mobile){
    await page.keyboard.press("e");await root.getByText("请走到主管身边再按 E",{exact:true}).waitFor();
    await page.keyboard.down("w");try{await page.waitForFunction(y=>Number(document.querySelector("[data-testid=player]").getAttribute("data-y"))<y-15,start.y,{timeout:8000,polling:100})}finally{await page.keyboard.up("w");}let after=await pos();assert.ok(after.y<start.y-15,JSON.stringify({start,after}));
    assert.equal(await actor.getAttribute("data-direction"),"north");
    // A real click to a known walkable point (manager approach) navigates around obstacles.
    let r=await root.getByTestId("rpg-world").boundingBox();await page.mouse.click(r.x+r.width*770/1000,r.y+r.height*352/625);
    await root.getByRole("button",{name:"与主管交谈",exact:true}).waitFor({timeout:20000});await shot("approach");await page.keyboard.press("e");
   }else{
    await root.getByRole("button",{name:"向上移动"}).tap();await page.waitForTimeout(150);let moved=await pos();assert.ok(moved.y<start.y-5,JSON.stringify({start,moved}));
    let r=await root.getByTestId("rpg-world").boundingBox();const x=r.x+r.width*520/1000,y=r.y+r.height*450/625;assert.ok(x>0&&x<390&&y>100&&y<650,JSON.stringify({x,y,r}));await page.touchscreen.tap(x,y);
    await page.waitForFunction(()=>Math.abs(Number(document.querySelector("[data-testid=player]").getAttribute("data-x"))-520)<3,{},{timeout:12000});
    await shot("touch-move");
    // Accessible touch action navigates to the same NPC in the same room, not a separate game.
    await press("前往主管");
   }
   const dialogue=root.getByRole("region",{name:"主管对话"});await dialogue.waitFor({timeout:20000});await dialogue.getByRole("heading",{name:"今天把材料弄好。"}).waitFor();const facing=await pos(),expected=Math.abs(760-facing.x)>Math.abs(282-facing.y)?(760<facing.x?"west":"east"):(282<facing.y?"north":"south");assert.equal(await actor.getAttribute("data-direction"),expected);await shot("dialogue");
   const locked=await pos();await page.keyboard.down("d");await page.waitForTimeout(180);await page.keyboard.up("d");assert.deepEqual(await pos(),locked);
   await dialogue.getByRole("button",{name:/具体要做哪些内容/}).click();await dialogue.getByRole("heading",{name:"整理两页会议纪要"}).waitFor();await shot("response");
   await press("自己回答");const input=root.locator("#rpg-input");await input.fill("截止期限是什么？");
   if(mobile){await page.setViewportSize({width:390,height:460});await root.getByRole("button",{name:"提交回应",exact:true}).scrollIntoViewIfNeeded();assert.ok(await page.evaluate(()=>{const b=[...document.querySelectorAll("button")].find(e=>e.textContent==="提交回应");const r=b.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest("button")===b}));await page.setViewportSize(viewport);}
   await press("提交回应");await dialogue.getByRole("heading",{name:"今天17点前"}).waitFor();await press("结束对话");await waitPhase("FEEDBACK");await root.getByRole("heading",{name:"职场任务已结束"}).waitFor();await shot("feedback");
   await press("重新探索");await waitPhase("READY");await begin();
   if(!mobile){await root.getByRole("button",{name:"主管 NPC，前往交谈"}).click();await dialogue.waitFor({timeout:20000});await press("跳过");await waitPhase("FEEDBACK");}
   else {await press("暂停");await waitPhase("PAUSED");await press("继续游戏");await waitPhase("PRACTICE");await press("退出");await root.getByRole("dialog").waitFor();await press("取消");await press("退出");await press("确认退出");await waitPhase("EXITED");}
   assert.deepEqual(errors,[]);await page.close();console.log("RPG_VIEWPORT_PASS",type.name(),viewport.width);
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
