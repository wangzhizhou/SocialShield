// Native macOS Safari via W3C WebDriver. No added dependency.
// This is a desktop browser test, not evidence of a physical iPhone keyboard.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const endpoint = "http://127.0.0.1:4444";
const output = "artifacts/safari";
const elementKey = "element-6066-11e4-a52e-4f735466cecf";
let session;
async function request(method, path, body) {
  const response = await fetch(endpoint + path, {
    method, headers: {"Content-Type": "application/json"},
    ...(body === undefined ? {} : {body: JSON.stringify(body)}),
    signal: AbortSignal.timeout(20000)
  });
  const result = await response.json();
  if (!response.ok || result.value?.error) throw Error(path + ": " + JSON.stringify(result.value));
  return result.value;
}
const command = (method,path,body) => request(method,"/session/"+session+path,body);
const execute = (script,args=[]) => command("POST","/execute/sync",{script,args});
async function waitFor(label,fn) {
  for(let i=0;i<80;i++) {
    if(await fn()) return;
    await new Promise(resolve=>setTimeout(resolve,250));
  }
  throw Error("Timed out: "+label);
}
const element = async selector => (await command("POST","/element",{using:"css selector",value:selector}))[elementKey];
const click = async selector => command("POST","/element/"+await element(selector)+"/click",{});
const phase = name=>waitFor(name,()=>execute("return document.querySelector('#view .phase')?.textContent===arguments[0]",[name]));
const next = async name=>{await click("#next");await phase(name);};
const textExact = text=>waitFor(text,()=>execute("return [...document.querySelectorAll('.bubble p')].some(p=>p.textContent===arguments[0])",[text]));
async function submit(text) {
  const id=await element("#input");
  await command("POST","/element/"+id+"/value",{text,value:Array.from(text)});
  assert.equal(await execute("return document.querySelector('#input').value"),text);
  await click("#submit");
  await textExact("你："+text);
}
async function screenshot(name) {
  assert.equal(await execute("return document.documentElement.scrollWidth<=innerWidth"),true);
  // DOM readiness can precede Safari compositor paint; wait for two frames and settle.
  await command("POST","/execute/async",{script:"const done=arguments[arguments.length-1];requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(done,200)))",args:[]});
  const data=await command("GET","/screenshot");
  fs.writeFileSync(output+"/"+name+".png",Buffer.from(data,"base64"));
}
async function scene(family) {
  await waitFor("art "+family,()=>execute("const el=document.querySelector('.scene');return el?.dataset.family===arguments[0]&&[...el.querySelectorAll('img')].length===2&&[...el.querySelectorAll('img')].every(i=>i.complete&&i.naturalWidth>0)",[family]));
}
(async()=>{
  fs.mkdirSync(output,{recursive:true});
  const created=await request("POST","/session",{capabilities:{alwaysMatch:{browserName:"safari"}}});
  session=created.sessionId;
  try {
    assert.ok(session);
    console.log("NATIVE_SAFARI",JSON.stringify(created.capabilities));
    await command("POST","/window/rect",{width:1280,height:900});
    await command("POST","/url",{url:"http://127.0.0.1:8787/"});
    console.log("SAFARI_USER_AGENT",await execute("return navigator.userAgent"));
    await phase("READY");
    await next("INSTRUCTION");await next("DEMONSTRATION");await next("PRACTICE");
    await scene("workplace");await screenshot("practice");
    await submit("具体范围是什么？");await textExact("NPC：整理两页会议纪要");
    await screenshot("dialogue");
    await submit("截止期限是什么？");await next("FEEDBACK");await next("RETRY");
    await scene("social");await submit("我先不承诺。");await next("TRANSFER");
    await scene("consumer");await submit("总价多少钱？");await submit("我考虑一下。");
    await next("REVIEW");await next("COMPLETED");
    assert.equal(await execute("return document.querySelector('nav [aria-current=step]').textContent"),"完成");
    assert.equal(await execute("return [...document.querySelectorAll('h2')].some(h=>h.textContent==='今日训练已完成')"),true);
    await screenshot("completed");
    console.log("NATIVE_SAFARI_DAY2_PASS");
  } finally {if(session)await command("DELETE","");}
})().catch(error=>{console.error(error);process.exitCode=1;});
