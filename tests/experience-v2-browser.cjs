const assert=require("node:assert/strict"),fs=require("node:fs"),{chromium,webkit}=require("playwright");
const output=process.env.V2_OUTPUT||"artifacts/v2";
fs.mkdirSync(output,{recursive:true});
(async()=>{
 const type=process.env.V2_BROWSER==="webkit"?webkit:chromium, browser=await type.launch({headless:true,...(process.env.V2_CHROMIUM_PATH&&type===chromium?{executablePath:process.env.V2_CHROMIUM_PATH}: {})});
 try{
  for(const viewport of [{width:390,height:844},{width:1280,height:800}]){
   const page=await browser.newPage({viewport});const errors=[];page.on("pageerror",err=>errors.push(err.message));const url="http://127.0.0.1:8787";
   await page.goto(url+"/#experience-v2");const root=page.locator(".experience-v2");await root.waitFor();
   const press=async(name)=>{await root.getByRole("button",{name,exact:true}).click();await page.waitForFunction(()=>!document.querySelector(".v2-panel[aria-busy=true]"));};
   const shot=async(name)=>{
    await page.locator(".v2-art").evaluate(i=>i.decode());await page.evaluate(()=>document.fonts.ready);
    const layout=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,buttons:[...document.querySelectorAll(".experience-v2 button:not(:disabled)")].map(x=>{const r=x.getBoundingClientRect();return {name:x.textContent,w:r.width,h:r.height}})}));
    assert.equal(layout.overflow,false);assert.ok(layout.buttons.every(x=>x.w>=44&&x.h>=44),JSON.stringify(layout));
    const ratios=await page.evaluate(()=>{const lum=s=>s.match(/\d+/g).slice(0,3).map(v=>{v=Number(v)/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);const bg=e=>{for(let n=e;n;n=n.parentElement){const c=getComputedStyle(n).backgroundColor;if(c!=="rgba(0, 0, 0, 0)"&&c!=="transparent")return c;}return "rgb(255,255,255)"};return [...document.querySelectorAll(".v2-choice:not(:disabled),.v2-primary:not(:disabled),.v2-day,.v2-dialogue p,.v2-dialogue span,.v2-panel .v2-text:not(:disabled),.v2-lesson p,.v2-input-note")].filter(e=>e.getClientRects().length).map(e=>{const a=lum(getComputedStyle(e).color),b=lum(bg(e));return {text:e.textContent,ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)}})});
    assert.ok(ratios.every(x=>x.ratio>=4.5),JSON.stringify(ratios));
    await page.screenshot({path:output+"/"+viewport.width+"-"+name+".png",fullPage:true});
   };
   await shot("ready");await press("开始冒险");await shot("instruction");await press("继续");await shot("demo");
   while(await root.getByRole("button",{name:"下一个示例",exact:true}).count())await press("下一个示例");
   await press("继续");await root.getByRole("button",{name:/具体要做哪些内容/}).waitFor();
   assert.equal(await root.locator("textarea").count(),0);await shot("practice");
   await press("情境与目标");await root.getByText(/你的回应|目标：/).first().waitFor();await press("情境与目标");
   await press("暂停");await root.getByRole("heading",{name:"游戏已暂停"}).waitFor();await press("恢复游戏");
   await root.locator(".v2-choice").first().click();await root.getByText("整理两页会议纪要",{exact:true}).waitFor();await shot("practice-response");
   await press("自己回答");await root.locator("textarea").fill("截止期限是什么？");await press("返回选项");
   await root.locator(".v2-choice").first().click();await root.getByRole("heading",{name:"对话已结束"}).waitFor();await shot("practice-end");
   await press("继续");await root.getByRole("heading",{name:"回顾刚才的选择"}).waitFor();await shot("feedback");await press("继续");
   await root.getByRole("button",{name:/具体是什么事情/}).waitFor();await shot("retry");
   await root.locator(".v2-choice").nth(1).click();await root.getByRole("heading",{name:"对话已结束"}).waitFor();await press("继续");
   await root.locator("#v2-input").waitFor();assert.equal(await root.locator(".v2-choice").count(),0);await shot("transfer");
   if(viewport.width===390){await root.locator("#v2-input").focus();await page.setViewportSize({width:390,height:460});await root.locator("#v2-input").fill("总价是多少钱？");await root.getByRole("button",{name:"提交回应"}).scrollIntoViewIfNeeded();assert.equal(await page.evaluate(()=>{let b=[...document.querySelectorAll("button")].find(x=>x.textContent==="提交回应");let r=b.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest("button")===b}),true);await page.setViewportSize(viewport);}
   await root.locator("#v2-input").fill("总价是多少钱？");await press("提交回应");await root.getByText(/总价200元/).first().waitFor();await root.locator("#v2-input").fill("我先考虑一下。");await press("提交回应");await root.getByRole("heading",{name:"对话已结束"}).waitFor();await press("继续");await shot("review");await press("继续");await root.getByRole("heading",{name:"今日挑战完成"}).waitFor();await shot("complete");
   await press("重新开始");await root.getByRole("button",{name:"开始冒险"}).waitFor();await press("退出");await root.getByRole("dialog").waitFor();await press("继续游戏");await press("退出");await press("确认退出");await root.getByRole("heading",{name:"已退出"}).waitFor();
   await press("重新开始");await press("开始冒险");await press("继续");while(await root.getByRole("button",{name:"下一个示例",exact:true}).count())await press("下一个示例");await press("继续");
   await press("自己回答");await root.locator("#v2-input").fill("具体范围是什么？");
   await press("提交回应");await root.getByText("整理两页会议纪要",{exact:true}).waitFor();
   await press("返回选项");await press("跳过");await root.getByRole("heading",{name:"回顾刚才的选择"}).waitFor();
   assert.deepEqual(errors,[]);await page.close();console.log("V2_VIEWPORT_PASS",viewport.width)
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
