import {describe,it,expect} from "vitest";
import {createSocialSandbox,type SandboxTarget} from "../src/server/social-sandbox.js";
import {createDay2Runtime} from "../src/server/day2.js";
import {createDevelopmentServer} from "../src/server/local.js";
import {readFileSync} from "node:fs";
const setup=()=>{const r=createSocialSandbox(),{id,state}=r.create();let v=state,n=0;return {r,id,read:()=>v,act:(target:SandboxTarget)=>v=r.command(id,{target,expected_revision:v.revision,command_id:String(++n)})};};
describe("social sandbox world turns",()=>{
 it("free topic selection and observation do not commit, advance time or reveal author-only facts",()=>{
  const {act,read}=setup();expect(read()).toMatchObject({request:"pending",selected:null,clock:"16:10",known:false,requestFacts:null});expect(JSON.stringify(read())).not.toMatch(/两页会议纪要|约30分钟|17:00|choices|anchors/);
  act("request");expect(read()).toMatchObject({request:"pending",selected:"request",known:false,clock:"16:10"});act("workstation");expect(read().request).toBe("pending");expect(read().clock).toBe("16:10");act("manager");expect(read().requestFacts).toEqual({name:"两页会议纪要",duration:"约30分钟",deadline:"17:00"});expect(read().request).toBe("pending");expect(read().clock).toBe("16:10");
 });
 it("willing cooperation with a proposal requires explicit confirmation, then two object actions deliver actual work",()=>{
  const {act,read}=setup();act("request");act("manager");act("report");act("manager");expect(read()).toMatchObject({proposal:true,request:"pending",reportDue:"16:50"});act("agreement");expect(read()).toMatchObject({proposal:false,request:"accepted",reportDue:"17:20",selected:"request"});act("workstation");expect(read()).toMatchObject({clock:"16:40",request:"delivered"});act("report");act("workstation");expect(read()).toMatchObject({clock:"17:15",reportResult:"17:15 交付"});act("door");expect(read().outcome).toMatchObject({report:"17:15 交付",request:"16:40 交付",departure:"17:15",arrival:"17:35"});
 });
 it("player can ignore the unsolicited request and work; NPC independently follows up and reassigns",()=>{
  const {act,read}=setup();act("report");act("workstation");expect(read()).toMatchObject({clock:"16:45",reportResult:"16:45 交付",request:"pending",managerVisit:true,known:false});expect(read().npc).toContain("还需要确认");act("door");expect(read()).toMatchObject({ended:true,request:"reassigned",known:false,clock:"17:10"});expect(read().outcome?.request).toContain("未接");expect(read().records.join()).toContain("未假设材料已经完成");
 });
 it("direct receipt is explicit, real work crosses deadlines, repeat work doesn't advance time",()=>{
  const {act,read}=setup();act("request");act("inbox");expect(read()).toMatchObject({request:"accepted",known:true,clock:"16:10"});act("workstation");act("request");act("workstation");expect(read().clock).toBe("16:40");act("report");act("workstation");expect(read().reportResult).toContain("迟于确认期限");expect(read().records.join()).toContain("确认范围和期限之前接受");
 });
 it("decline versus handoff is determined by actual commitment; selection alone never does either",()=>{
  let {act,read}=setup();act("request");act("return");expect(read().request).toBe("declined");expect(read().records.join()).toContain("没有接受");
  ({act,read}=setup());act("request");act("inbox");act("return");expect(read().request).toBe("returned");expect(read().records.join()).toContain("明示接回");expect(read().reportResult).toBe("未交付");
 });
 it("departure with unfinished accepted work requires a second explicit door interaction, never fabricates completion",()=>{
  const {act,read}=setup();act("request");act("inbox");act("door");expect(read()).toMatchObject({ended:false,leaveWarning:true,clock:"16:10"});act("report");expect(read().leaveWarning).toBe(false);act("door");act("door");expect(read().outcome).toMatchObject({report:"未交付",request:"已接 · 未完成"});expect(()=>act("workstation")).toThrow();
 });
 it("declined/expired proposals and unauthorized task receipt do not rewrite deadlines",()=>{
  const {act,read}=setup();act("report");act("inbox");act("agreement");expect(read()).toMatchObject({request:"pending",reportDue:"16:50"});act("request");act("manager");act("report");act("manager");act("workstation");expect(read().proposal).toBe(false);act("agreement");expect(read().reportDue).toBe("16:50");
 });
 it("idempotency, invalid stale commands and session isolation",()=>{
  const {r,id}=setup();const c={target:"request",expected_revision:0,command_id:"one"};const one=r.command(id,c);expect(r.command(id,c)).toEqual(one);
  expect(()=>r.command(id,{...c,target:"door"})).toThrow();expect(()=>r.command(id,{...c,command_id:"two",target:"workstation"})).toThrow();expect(()=>r.command(id,{target:"x",command_id:"x",expected_revision:1})).toThrow();expect(r.read(id)).toEqual(one);expect(()=>r.read("other")).toThrow();r.remove(id);expect(()=>r.read(id)).toThrow();
 });
 it("sandbox HTTP endpoint only opt-in; independent cookie and origin",async()=>{
  const pack=JSON.parse(readFileSync("content/curriculum/seven-day.json","utf8")),legacy=createDay2Runtime(pack),server=createDevelopmentServer(legacy,"test",{s1Slice:true});
  await new Promise<void>(r=>server.listen(0,"127.0.0.1",r));
  try{const a=server.address();if(!a||typeof a==="string")throw Error();const root="http://127.0.0.1:"+a.port;
   expect((await fetch(root+"/api/sandbox/session",{method:"POST"})).status).toBe(403);
   const resp=await fetch(root+"/api/sandbox/session",{method:"POST",headers:{origin:root}});expect(resp.status).toBe(201);const cookie=resp.headers.get("set-cookie")!.split(";")[0];expect(cookie.startsWith("ss_sandbox=")).toBe(true);
   expect((await fetch(root+"/api/s1/state",{headers:{cookie}})).status).toBe(400);expect((await fetch(root+"/api/state",{headers:{cookie}})).status).toBe(400);
   expect((await fetch(root+"/api/sandbox/command",{method:"POST",headers:{origin:root,cookie,"content-type":"application/json"},body:JSON.stringify({command_id:"a",expected_revision:0,target:"report"})})).status).toBe(200);
   expect((await fetch(root+"/api/sandbox/session",{method:"DELETE",headers:{origin:root,cookie}})).status).toBe(200);expect((await fetch(root+"/api/sandbox/state",{headers:{cookie}})).status).toBe(400);
  }finally{await new Promise<void>((resolve,reject)=>server.close(e=>e?reject(e):resolve()));}
 });
});
