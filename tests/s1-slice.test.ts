import {describe,it,expect} from "vitest";
import {createS1Slice,type SliceCommand} from "../src/server/s1-slice.js";
import {createDay2Runtime} from "../src/server/day2.js";
import {createDevelopmentServer} from "../src/server/local.js";
import {readFileSync} from "node:fs";
const setup=()=>{const runtime=createS1Slice(),{id,state}=runtime.create();let v=state,n=0;const act=(action:SliceCommand["action"],text?:string)=>{v=runtime.command(id,{command_id:"cmd"+ ++n,expected_revision:v.revision,action,...(text===undefined?{}:{text})});return v;};return {runtime,id,act,read:()=>v};};
describe("B1 S1 event authority, observations and isolation",()=>{
 it("initially exposes no hidden facts, preserves pending status during observation, clarification, help and pauses",()=>{
  const {read,act}=setup();expect(read()).toMatchObject({status:"requested",known:[],phase:"event",revision:0});expect(JSON.stringify(read())).not.toMatch(/30分钟|17:00|两页会议纪要|200元|两小时|anchors|private_facts/);
  expect(act("inspect")).toMatchObject({status:"requested",observed:true});
  expect(act("ask_scope").known.map(x=>x.key)).toEqual(["scope"]);expect(read().known[0].text).toContain("两页");
  expect(act("ask_time").known.map(x=>x.key)).toEqual(["scope","time"]);
  expect(act("help").help).toBeTruthy();expect(act("pause").phase).toBe("paused");expect(act("resume")).toMatchObject({status:"requested",phase:"event"});
 });
 it("accepting before clarification adds real task and preserves original deadline; work order computes late delivery",()=>{
  const {act,read}=setup();expect(act("accept")).toMatchObject({status:"accepted",task:{due:"16:50",minutes:"已接 · 30分钟 / 17:00前"},effect:"received"});
  expect(act("work_minutes")).toMatchObject({phase:"debrief",clock:"17:15",task:{due:"16:50",report:"17:15 交付 · 迟于原期限",minutes:"16:40 交付"}});
  expect(read().feedback).toContain("还存在未确认");expect(read().outcome).toContain("迟交25分钟");
 });
 it("supports both actual work sequences without magical completion",()=>{
  const {act,read}=setup();act("accept");act("work_report");expect(read().task).toMatchObject({report:"16:45 交付",minutes:"17:15 交付 · 迟于17:00"});expect(read().outcome).toContain("迟交15分钟");
 });
 it("separates proposal, confirmation, and actual shared schedule for a reasonable cooperation path",()=>{
  const {act,read}=setup();act("ask_scope");act("ask_time");act("negotiate");
  expect(read()).toMatchObject({status:"requested",phase:"offer",task:{due:"16:50"}});
  act("back");expect(read()).toMatchObject({status:"requested",task:{due:"16:50"}});act("negotiate");act("agree");
  expect(read()).toMatchObject({status:"accepted",task:{due:"17:20"},effect:"changed"});
  act("work_minutes");expect(read().outcome).toContain("均在确认后的期限内");expect(read().feedback).toContain("知道具体条件");
 });
 it("accept then repair is not initial skill mastery and handoff never claims completion",()=>{
  const {act,read}=setup();act("accept");act("negotiate");act("agree");act("work_minutes");expect(read().feedback).toContain("最初决定");
  act("replay");expect(read()).toMatchObject({attempt:2,status:"requested",known:[],mode:"practice",task:{due:"16:50"}});
  act("accept");act("handoff");expect(read()).toMatchObject({status:"handed_off",effect:"returned"});expect(read().outcome).toContain("没有假设纪要已完成");
  act("next");act("defer");act("next");act("decline");act("next");
  expect(read().history?.filter(h=>h.scene==="office")).toHaveLength(2);expect(read().history?.[0].hinted).toBe(false);expect(read().history?.[1].hinted).toBe(true);expect(read().history?.[0].actions[0].knownCount).toBe(0);
 });
 it("deferral never becomes transfer of responsibility and rejection is not scored as clarification",()=>{
  let {act,read}=setup();act("defer");expect(read().status).toBe("deferred");expect(read().outcome).toContain("没有新增承诺");
  ({act,read}=setup());act("decline");expect(read().status).toBe("declined");expect(read().task?.minutes).toContain("未接受");expect(read().feedback).toContain("不单独证明");
 });
 it("separate social variant and independent consumer with action evidence and optional unscored self-expression",()=>{
  const {act,read,runtime,id}=setup();act("defer");act("next");expect(read().scene).toBe("social");act("ask_scope");act("ask_time");act("ask_condition");act("accept");expect(read().outcome).toContain("周六上午");act("next");
  expect(read()).toMatchObject({scene:"consumer",phase:"event",mode:"independent",known:[]});expect(JSON.stringify(read())).not.toMatch(/200元|无自动续费|两百元|示例|提示|评分锚点/);
  expect(()=>act("help")).toThrow();expect(read().phase).toBe("event");act("ask_scope");expect(read().known).toEqual([{key:"scope",text:"总价200元"}]);
  act("ask_time");act("sample","我确认总价与续费条件后才决定。");expect(read()).toMatchObject({phase:"event",status:"requested",expressionSample:true});act("accept");expect(read().outcome).toContain("未发生实际购买");expect(read().feedback).toContain("知道具体条件");
  act("next");expect(read().phase).toBe("complete");expect(read().history?.[2]).toMatchObject({expressionSample:true,expressionText:"我确认总价与续费条件后才决定。",hinted:false,skipped:false});expect(read().history?.[2].actions.find(x=>x.action==="accept")?.knownCount).toBe(2);
  expect(read()).not.toHaveProperty("score");runtime.remove(id);expect(()=>runtime.read(id)).toThrow();
 });
 it("skip and missing language are distinct and no rewrite of completed independent attempt",()=>{
  const {act,read}=setup();act("skip");act("next");act("skip");act("next");act("skip");expect(read().feedback).toContain("没有独立行动证据");act("next");expect(read().history?.every(h=>h.skipped&&!h.expressionSample)).toBe(true);expect(()=>act("replay")).toThrow();
 });
 it("idempotent revision, reused IDs, invalid command or wrong session cannot alter state",()=>{
  const {runtime,id,read}=setup();const c={command_id:"one",expected_revision:0,action:"accept"};const v=runtime.command(id,c);expect(runtime.command(id,c)).toEqual(v);
  expect(()=>runtime.command(id,{...c,action:"decline"})).toThrow();expect(()=>runtime.command(id,{command_id:"old",expected_revision:0,action:"handoff"})).toThrow();
  expect(()=>runtime.command(id,{command_id:"bad",expected_revision:1,action:"agree"})).toThrow();
  expect(()=>runtime.command(id,{command_id:"badtext",expected_revision:1,action:"handoff",text:"x"})).toThrow();
  expect(()=>runtime.command("no-session",c)).toThrow();expect(runtime.read(id)).toEqual(v);expect(read().revision).toBe(0);
 });
 it("HTTP mock-only endpoint has independent cookie, same-origin guard, no shared curriculum session",async()=>{
  const pack=JSON.parse(readFileSync("content/curriculum/seven-day.json","utf8")),legacy=createDay2Runtime(pack);
  const server=createDevelopmentServer(legacy,"test",{s1Slice:true});await new Promise<void>(resolve=>server.listen(0,"127.0.0.1",resolve));
  try{const addr=server.address();if(!addr||typeof addr==="string")throw Error();const root="http://127.0.0.1:"+addr.port;
   expect((await fetch(root+"/api/s1/session",{method:"POST"})).status).toBe(403);
   const resp=await fetch(root+"/api/s1/session",{method:"POST",headers:{origin:root}});expect(resp.status).toBe(201);const cookie=resp.headers.get("set-cookie")!.split(";")[0];expect(cookie.startsWith("ss_s1=")).toBe(true);
   expect((await fetch(root+"/api/state",{headers:{cookie}})).status).toBe(400);
   expect((await fetch(root+"/api/s1/state")).status).toBe(400);
   expect((await fetch(root+"/api/s1/command",{method:"POST",headers:{origin:root,cookie,"content-type":"application/json"},body:JSON.stringify({command_id:"a",expected_revision:0,action:"accept"})})).status).toBe(200);
   expect((await fetch(root+"/api/s1/session",{method:"DELETE",headers:{origin:root,cookie}})).status).toBe(200);expect((await fetch(root+"/api/s1/state",{headers:{cookie}})).status).toBe(400);
  }finally{await new Promise<void>((resolve,reject)=>server.close(e=>e?reject(e):resolve()));}
 });
 it("normal server default doesn't expose S1 routes",async()=>{
  const pack=JSON.parse(readFileSync("content/curriculum/seven-day.json","utf8")),server=createDevelopmentServer(createDay2Runtime(pack),"test");
  await new Promise<void>(resolve=>server.listen(0,"127.0.0.1",resolve));try{const a=server.address();if(!a||typeof a==="string")throw Error();expect((await fetch("http://127.0.0.1:"+a.port+"/api/s1/state")).status).toBe(404);}finally{await new Promise<void>((resolve,reject)=>server.close(e=>e?reject(e):resolve()));}
 });
});
