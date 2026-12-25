import {describe,it,expect,vi} from "vitest";
import {readFileSync} from "node:fs";
import {once} from "node:events";
import {createDay2Runtime} from "../src/server/day2.js";
import {createDevelopmentServer} from "../src/server/local.js";
import {AiFailure,type JsonModel} from "../src/server/ai.js";
const pack=JSON.parse(readFileSync("content/curriculum/seven-day.json","utf8"));
describe("AI HTTP boundary (injected model and loopback only)",()=>{
 it("sanitizes failures, preserves input state, rejects foreign origin, retries and deletes only own session",async()=>{
  const complete:JsonModel["complete"]=vi.fn().mockRejectedValueOnce(new AiFailure("http")).mockResolvedValueOnce({intent:"clarify",move_id:"disclose_fact",fact_ids:["scope"]});
  const server=createDevelopmentServer(createDay2Runtime(pack,{complete}),"<html></html>");
  server.listen(0,"127.0.0.1");await once(server,"listening");
  try{
   const a=server.address();if(!a||typeof a==="string")throw Error("no address");
   const base="http://127.0.0.1:"+a.port;
   let cookie="";
   const req=(method:string,path:string,body?:unknown,origin=base)=>fetch(base+path,{method,headers:{Origin:origin,Cookie:cookie,"Content-Type":"application/json"},...(body===undefined?{}:{body:JSON.stringify(body)})});
   expect((await req("POST","/api/session",{},"https://evil.invalid")).status).toBe(403);
   const creation=await req("POST","/api/session",{});expect(creation.status).toBe(201);cookie=creation.headers.get("set-cookie")!.split(";")[0];
   for(let i=0;i<3;i++)expect((await req("POST","/api/command",{command_id:String(i),expected_revision:i,type:"advance"})).status).toBe(200);
   const c={command_id:"p",expected_revision:3,type:"submit",text:"具体范围是什么？"};
   const failed=await req("POST","/api/command",c);expect(failed.status).toBe(503);expect(await failed.json()).toEqual({error:"AI 暂时不可用，可重试或跳过。"});
   expect(await (await req("GET","/api/state")).json()).toMatchObject({revision:3,turns:[],mock:false});
   const ok=await req("POST","/api/command",c);expect(ok.status).toBe(200);const view=await ok.json();expect(view.revision).toBe(4);expect(JSON.stringify(view)).toContain("整理两页会议纪要");expect(JSON.stringify(view)).not.toContain("今天17点前");
   const replay=await req("POST","/api/command",c);expect(await replay.json()).toEqual(view);
   const removed=await req("DELETE","/api/session");expect(removed.status).toBe(200);expect(removed.headers.get("set-cookie")).toContain("Max-Age=0");
   expect((await req("GET","/api/state")).status).toBe(400);expect(complete).toHaveBeenCalledTimes(2);
  }finally{server.closeAllConnections();await new Promise<void>((resolve,reject)=>server.close(e=>e?reject(e):resolve()));}
 });
});
