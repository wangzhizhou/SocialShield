const assert=require("node:assert/strict"),fs=require("node:fs"),{chromium,webkit}=require("playwright");
const output=process.env.RPG_OUTPUT||"artifacts/rpg";
fs.mkdirSync(output,{recursive:true});
(async()=>{
 const type=process.env.RPG_BROWSER==="webkit"?webkit:chromium,browser=await type.launch({headless:true});
 try{
  for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
   const mobile=viewport.width===390,page=await browser.newPage({viewport,...(mobile?{isMobile:true,hasTouch:true}: {})});const errors=[],imageFailures=[];page.on("pageerror",e=>errors.push(e.message));page.on("requestfailed",r=>{if(/rpg-(?:player|npc|manager|social|consumer|office)/.test(r.url()))imageFailures.push(r.url());});const root=page.locator(".rpg-shell");
   await page.goto("http://127.0.0.1:8787/#experience-rpg");await root.waitFor();await root.locator(".rpg-map:not([hidden])").evaluate(i=>i.decode());await page.waitForFunction(()=>!document.querySelector(".rpg-asset-status"));
   const press=async(name)=>{await root.getByRole("button",{name,exact:true}).click();};
   const actor=root.getByTestId("player"),playerSprite=actor.locator(".rpg-atlas img"),npcSprite=root.locator(".rpg-npc .rpg-atlas img"),pos=async()=>({x:Number(await actor.getAttribute("data-x")),y:Number(await actor.getAttribute("data-y"))});
   const waitPhase=async(phase)=>page.waitForFunction(p=>document.querySelector(".rpg-shell")?.getAttribute("data-phase")===p,phase);
   const playerSource=await playerSprite.getAttribute("src"),npcSources=new Set();
   assert.ok(playerSource.startsWith("data:image/png;base64,"));
   assert.equal(await playerSprite.evaluate(i=>i.complete&&i.naturalWidth===512&&i.naturalHeight===768),true);
   const assertRoom=async(room,label)=>{assert.equal(await root.getAttribute("data-room"),room);const visible=root.locator(".rpg-map:not([hidden])");assert.equal(await visible.count(),1);assert.ok((await visible.getAttribute("src")).includes("rpg-"+room));assert.equal(await visible.evaluate(i=>i.complete&&i.naturalWidth>1000),true);const src=await npcSprite.getAttribute("src");assert.ok(src.startsWith("data:image/png;base64,"));assert.equal(await npcSprite.evaluate(i=>i.complete&&i.naturalWidth===288&&i.naturalHeight===384),true);assert.ok((await playerSprite.getAttribute("src"))===playerSource);npcSources.add(src);await root.getByRole("button",{name:"前往"+label,exact:true}).waitFor();};
   const assertCover=async()=>{const r=await root.getByTestId("rpg-world").boundingBox(),v=page.viewportSize();assert.ok(r.x<=.1&&r.y<=.1&&r.x+r.width>=v.width-.1&&r.y+r.height>=v.height-.1,JSON.stringify({r,v}));};
   const shot=async(name)=>{await assertCover();await playerSprite.evaluate(i=>i.decode());await npcSprite.evaluate(i=>i.decode());await page.evaluate(()=>document.fonts.ready);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));const targets=await root.locator("button:visible:not(:disabled)").evaluateAll(bs=>bs.map(b=>{let r=b.getBoundingClientRect();return {name:b.textContent,w:r.width,h:r.height}}));assert.ok(targets.every(b=>b.w>=44&&b.h>=44),JSON.stringify(targets));await page.screenshot({path:output+"/"+viewport.width+"-"+name+".png"});};
   const begin=async()=>{await press("进入任务");await waitPhase("INSTRUCTION");await press("继续");await waitPhase("DEMONSTRATION");assert.equal(await root.locator(".rpg-example").count(),3);assert.equal(await root.getByRole("button",{name:"下一条",exact:true}).count(),0);await press("开始探索");await waitPhase("PRACTICE");await root.getByRole("button",{name:"前往主管",exact:true}).waitFor();};
   const moveAndTalk=async(npc)=>{if(mobile)await press("前往"+npc);else await root.getByRole("button",{name:npc+" NPC，前往交谈"}).click();const d=root.getByRole("region",{name:npc+"对话"});await d.waitFor({timeout:20000});return d;};
   await shot("ready");await begin();await assertRoom("office","主管");await shot("office-explore");const start=await pos();
   assert.equal(await root.getByRole("region",{name:"主管对话"}).count(),0);
   await page.waitForFunction(()=>document.querySelector(".rpg-npc")?.getAttribute("data-npc-frame")==="1",{},{polling:100,timeout:6000});await shot("office-npc-working");
   if(!mobile){
    await page.keyboard.press("e");await root.getByText("请走到主管身边再按 E",{exact:true}).waitFor();
    await page.keyboard.down("w");try{
     await page.waitForFunction(()=>Number(document.querySelector("[data-testid=player]").getAttribute("data-frame"))>0,{},{timeout:8000,polling:80});
     const first=Number(await actor.getAttribute("data-frame"));await page.waitForFunction(f=>{const val=Number(document.querySelector("[data-testid=player]").getAttribute("data-frame"));return val>0&&val!==f},first,{timeout:8000,polling:50});
     assert.ok((await playerSprite.getAttribute("src"))===playerSource);assert.equal(await playerSprite.evaluate(i=>i.complete&&i.naturalWidth===512),true);
     await shot("office-walking");
    }finally{await page.keyboard.up("w");}
    let after=await pos();assert.ok(after.y<start.y-15,JSON.stringify({start,after}));assert.equal(await actor.getAttribute("data-direction"),"north");
    let r=await root.getByTestId("rpg-world").boundingBox();await page.mouse.click(r.x+r.width*770/1000,r.y+r.height*352/625);
    await root.getByRole("button",{name:"与主管交谈",exact:true}).waitFor({timeout:20000});await shot("office-approach");await page.keyboard.press("e");
   }else{
    await root.getByRole("button",{name:"向上移动"}).tap();await page.waitForTimeout(150);let moved=await pos();assert.ok(moved.y<start.y-5,JSON.stringify({start,moved}));
    let r=await root.getByTestId("rpg-world").boundingBox();const x=r.x+r.width*550/1000,y=r.y+r.height*435/625;assert.ok(x>0&&x<390&&y>100&&y<650,JSON.stringify({x,y,r}));await page.touchscreen.tap(x,y);
    await page.waitForFunction(()=>Number(document.querySelector("[data-testid=player]").getAttribute("data-frame"))>0,{},{polling:50,timeout:8000});
    assert.ok((await playerSprite.getAttribute("src"))===playerSource);
    await page.waitForFunction(()=>Math.abs(Number(document.querySelector("[data-testid=player]").getAttribute("data-x"))-550)<3,{},{timeout:12000});
    await shot("office-touch-move");await press("前往主管");
   }
   let dialogue=root.getByRole("region",{name:"主管对话"});await dialogue.waitFor({timeout:20000});await dialogue.getByRole("heading",{name:"今天把材料弄好。"}).waitFor();await page.waitForFunction(()=>["2","3"].includes(document.querySelector(".rpg-npc").getAttribute("data-npc-frame")));assert.ok((await playerSprite.getAttribute("src"))===playerSource);const facing=await pos(),expected=Math.abs(760-facing.x)>Math.abs(282-facing.y)?(760<facing.x?"west":"east"):(282<facing.y?"north":"south");assert.equal(await actor.getAttribute("data-direction"),expected);await shot("office-dialogue");
   assert.equal(await dialogue.locator('[data-speaker="npc"]').count(),1);
   assert.equal(await dialogue.locator('[data-speaker="player"]').count(),1);
   assert.equal(await dialogue.locator(".rpg-dialog-panel").count(),0);
   const speakerBox=await dialogue.locator(".rpg-speaker-bubble").boundingBox(), actionBox=await dialogue.locator(".rpg-player-action").boundingBox();
   assert.equal(await dialogue.locator(".rpg-speaker-bubble").evaluate(e=>getComputedStyle(e).opacity),"1");
   if(mobile){const playerBox=await actor.boundingBox();assert.ok(actionBox.y-(playerBox.y+playerBox.height)<65,JSON.stringify({actionBox,playerBox}));}
   assert.ok(speakerBox.y+speakerBox.height<actionBox.y||speakerBox.x+speakerBox.width<actionBox.x||actionBox.x+actionBox.width<speakerBox.x,JSON.stringify({speakerBox,actionBox}));
   assert.equal(await dialogue.locator(".rpg-action-header").count(),0);
   assert.equal(await dialogue.getByRole("button",{name:"跳过",exact:true}).count(),0);
   assert.equal(await dialogue.getByRole("button",{name:"暂时离开",exact:true}).count(),0);
   assert.equal(await dialogue.getByRole("button",{name:"更多对话操作",exact:true}).count(),1);
   assert.equal(await dialogue.locator(".rpg-player-action").evaluate(e=>getComputedStyle(e).backgroundColor),"rgba(0, 0, 0, 0)");
   if(!mobile){await page.setViewportSize({width:1920,height:1080});await page.waitForFunction(()=>document.querySelector(".rpg-world").getBoundingClientRect().width>=1920);await assertCover();await page.screenshot({path:output+"/1920-office-focus.png"});await page.setViewportSize(viewport);await page.waitForFunction(()=>document.querySelector(".rpg-world").getBoundingClientRect().width<1920);}
   const locked=await pos();await page.keyboard.down("d");await page.waitForTimeout(180);await page.keyboard.up("d");assert.deepEqual(await pos(),locked);
   if(mobile)await dialogue.getByRole("button",{name:/具体要做哪些内容/}).click();else await page.keyboard.press("1");await dialogue.getByRole("heading",{name:"整理两页会议纪要"}).waitFor();await shot("office-response");
   await dialogue.getByText("“具体要做哪些内容？”",{exact:true}).waitFor();assert.equal(await dialogue.locator(".rpg-player-spoken").evaluate(e=>getComputedStyle(e).opacity),"1");
   await press("更多对话操作");await shot("office-more");await press("暂时离开");await root.getByRole("region",{name:"主管对话"}).waitFor({state:"detached"});
   await press("现场记录 · 1");await root.getByRole("dialog").getByText("✓ 整理两页会议纪要",{exact:true}).waitFor();
   assert.equal(await root.getByRole("dialog").getByText("今天17点前",{exact:true}).count(),0);
   await shot("office-discovered-journal");await press("返回场景");
   await press("与主管交谈");await dialogue.getByRole("heading",{name:"整理两页会议纪要"}).waitFor();
   await press("自己回答");let input=root.locator("#rpg-input");await input.fill("截止期限是什么？");
   await press("提交回应");await dialogue.getByRole("heading",{name:"今天17点前"}).waitFor();await press("结束对话");await waitPhase("FEEDBACK");await root.getByRole("heading",{name:"职场任务已结束"}).waitFor();await shot("office-feedback");
   // Scene 2: same avatar and movement engine, role-specific map and atlas.
   await press("继续：社交重练");await waitPhase("RETRY");await assertRoom("social","朋友");assert.deepEqual(await pos(),{x:490,y:480});await shot("social-explore");
   await root.getByRole("button",{name:"查看周末安排",exact:true}).click();await root.getByRole("dialog").getByText("朋友请你周末帮忙，但未说明时长",{exact:true}).waitFor({timeout:20000});
   assert.equal(await root.getByRole("dialog").getByText("约两小时",{exact:true}).count(),0);await shot("social-inspect");await press("返回场景");
   await page.waitForFunction(()=>document.querySelector(".rpg-npc")?.getAttribute("data-npc-frame")==="1",{},{polling:100,timeout:6000});await shot("social-npc-idle");
   dialogue=await moveAndTalk("朋友");await dialogue.getByRole("heading",{name:"周末来帮我一下吧。"}).waitFor();await shot("social-dialogue");
   await dialogue.getByRole("button",{name:/具体是什么事情/}).click();await dialogue.getByRole("heading",{name:"帮忙整理物品"}).waitFor();
   await dialogue.getByRole("button",{name:/大概需要多久/}).click();await dialogue.getByRole("heading",{name:"约两小时"}).waitFor();await shot("social-response");await press("结束对话");
   // Scene 3: no authored choices in the independent transfer challenge.
   await waitPhase("TRANSFER");await assertRoom("consumer","商家");assert.deepEqual(await pos(),{x:490,y:480});assert.equal(npcSources.size,3);await shot("consumer-explore");
   assert.equal(await root.locator(".rpg-world-object").count(),0);assert.equal(await root.locator(".rpg-journal").count(),0);
   dialogue=await moveAndTalk("商家");await dialogue.getByRole("heading",{name:"这个套餐很划算，先订吧。"}).waitFor();assert.equal(await dialogue.locator(".rpg-choices").count(),0);assert.equal(await dialogue.getByRole("button",{name:"返回选项",exact:true}).count(),0);await dialogue.getByText(/独立挑战 · 用自己的话回应/).waitFor();assert.equal(await dialogue.locator(".rpg-action-choices").count(),0);assert.equal(await dialogue.locator(".rpg-speech-composer").count(),1);await shot("consumer-independent");
   input=root.locator("#rpg-input");await input.fill("总价是多少钱？");
   if(mobile){await page.setViewportSize({width:390,height:460});await root.getByRole("button",{name:"提交回应",exact:true}).scrollIntoViewIfNeeded();assert.ok(await page.evaluate(()=>{const b=[...document.querySelectorAll("button")].find(e=>e.getAttribute("aria-label")==="提交回应");const r=b.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest("button")===b}));await page.setViewportSize(viewport);}
   if(mobile)await press("提交回应");else await input.press("Enter");await dialogue.getByRole("heading",{name:"总价200元"}).waitFor();await shot("consumer-response");await input.fill("我先考虑一下。");await press("提交回应");await press("结束对话");await waitPhase("REVIEW");await root.getByRole("heading",{name:"今日复盘"}).waitFor();await shot("review");await press("完成今日任务");await waitPhase("COMPLETED");await root.getByRole("heading",{name:"Day 2 已完成"}).waitFor();await shot("complete");
   await press("重新探索");await waitPhase("READY");await begin();
   if(!mobile){dialogue=await moveAndTalk("主管");await dialogue.getByRole("button",{name:"好，我马上处理。",exact:true}).click();
    await dialogue.getByRole("heading",{name:"对话结束，未收到新的回应。"}).waitFor();await dialogue.getByText("本次没有获得新的信息。",{exact:true}).waitFor();assert.equal(await dialogue.locator('[data-speaker="npc"]').count(),0);await shot("office-no-disclosure");await press("结束对话");await waitPhase("FEEDBACK");await press("继续：社交重练");await waitPhase("RETRY");await assertRoom("social","朋友");dialogue=await moveAndTalk("朋友");await press("更多对话操作");await press("跳过");await waitPhase("TRANSFER");await assertRoom("consumer","商家");}
   else {await press("暂停");await waitPhase("PAUSED");await press("继续游戏");await waitPhase("PRACTICE");await press("退出");await root.getByRole("dialog").waitFor();await press("取消");await press("退出");await press("确认退出");await waitPhase("EXITED");}
   assert.deepEqual(errors,[]);assert.deepEqual(imageFailures,[]);assert.ok((await playerSprite.getAttribute("src"))===playerSource);await page.close();console.log("RPG_DAY2_VIEWPORT_PASS",type.name(),viewport.width);
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
