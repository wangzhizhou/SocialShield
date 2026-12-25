const assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path"),{spawn}=require("node:child_process");
const dir=fs.mkdtempSync(path.join(os.tmpdir(),"socialshield-restart-")),base="http://127.0.0.1:8789";let child;
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function start(){child=spawn(process.execPath,["dist/src/server/local.js"],{env:{...process.env,SOCIALSHIELD_AI_MODE:"mock",SOCIALSHIELD_DATA_DIR:dir,SOCIALSHIELD_DEV_PORT:"8789",SOCIALSHIELD_DEV_HOST:"127.0.0.1",SOCIALSHIELD_DEV_DAY2:"0",SOCIALSHIELD_ACCESS_SECRET:"",SOCIALSHIELD_TLS_CERT:"",SOCIALSHIELD_TLS_KEY:""},stdio:["ignore","ignore","inherit"]});for(let i=0;i<50;i++){if(child.exitCode!==null)throw Error("server exited");try{if((await fetch(base)).ok)return;}catch{}await delay(100);}throw Error("server not ready");}
async function stop(){if(!child)return;const p=child;child=undefined;if(p.exitCode!==null)return;await new Promise(resolve=>{p.once("exit",resolve);p.kill("SIGTERM");});}
(async()=>{try{
 await start();const c=await fetch(base+"/api/session",{method:"POST",headers:{origin:base}});assert.equal(c.status,201);const cookie=c.headers.get("set-cookie").split(";")[0];
 const cmd=body=>fetch(base+"/api/command",{method:"POST",headers:{origin:base,cookie,"content-type":"application/json"},body:JSON.stringify(body)});
 const advance={command_id:"a",expected_revision:0,type:"advance"};const first=await cmd(advance);assert.equal(first.status,200);const recorded=await first.json();
 const respond=await cmd({command_id:"r",expected_revision:1,type:"submit",text:"虚构训练响应"});assert.equal(respond.status,200);const committed=await respond.json();
 await stop();await start();const recovered=await fetch(base+"/api/state",{headers:{cookie}});assert.equal(recovered.status,200);assert.deepEqual(await recovered.json(),committed);const replay=await cmd(advance);assert.equal(replay.status,200);assert.deepEqual(await replay.json(),recorded);
 const deletion=await fetch(base+"/api/session",{method:"DELETE",headers:{origin:base,cookie}});assert.equal(deletion.status,200);assert.match(deletion.headers.get("set-cookie"),/Max-Age=0/);
 await stop();await start();assert.equal((await fetch(base+"/api/state",{headers:{cookie}})).status,400);
 console.log("PERSISTENT_HTTP_RESTART_PASS same session, replay, durable delete; mock only");
}finally{await stop();fs.rmSync(dir,{recursive:true,force:true});}})().catch(e=>{console.error(e);process.exitCode=1;});
