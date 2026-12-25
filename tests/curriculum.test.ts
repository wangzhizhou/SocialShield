import {describe,it,expect,vi} from "vitest";
import {readFileSync} from "node:fs";
import {createCurriculumRuntime} from "../src/server/day2.js";
import {createDevelopmentServer} from "../src/server/local.js";
import type {JsonModel} from "../src/server/ai.js";
const pack=JSON.parse(readFileSync("content/curriculum/seven-day.json","utf8"));
type View=ReturnType<ReturnType<typeof createCurriculumRuntime>["read"]>;
const setup=()=>{const r=createCurriculumRuntime(pack),{id}=r.create();let n=0;const cmd=(type:string,text?:string)=>{const v=r.read(id);r.command(id,{command_id:String(++n),expected_revision:v.revision,type,...(text?{text}:{})});return r.read(id);};return {r,id,cmd,read:()=>r.read(id)};};
describe("seven-day curriculum authority and evidence",()=>{
 it("requires 4 baseline scenes before teaching; does not expose scoring, answers or future scenarios",()=>{
  const {r,id,cmd,read}=setup();expect(read()).toMatchObject({day:1,phase:"READY",assessment:true});expect(read()).not.toHaveProperty("instruction");expect(()=>r.report(id)).toThrow();
  cmd("advance");
  for(let i=0;i<4;i++){
   const v=read();expect(v.assessmentProgress).toEqual({current:i+1,total:4});expect(v).not.toHaveProperty("instruction");expect(v).not.toHaveProperty("assessmentResults");expect(v).not.toHaveProperty("feedback");expect(v).not.toHaveProperty("report");
   expect(JSON.stringify(v)).not.toMatch(/private_facts|anchors|acceptable_strategies|final-s1/);
   expect(()=>cmd("advance")).toThrow();expect(()=>cmd("hint")).toThrow("hint not available");
   cmd("skip");
  }
  expect(read()).toMatchObject({day:1,phase:"REVIEW"});expect(read().assessmentResults).toHaveLength(4);
  cmd("advance");expect(read().phase).toBe("COMPLETED");cmd("advance");expect(read()).toMatchObject({day:2,phase:"READY"});cmd("advance");expect(read()).toHaveProperty("instruction");
 });
 it("reaches all 23 authored scenarios, retains skip, supports repeated pressure response and reports no mock mastery",()=>{
  const {r,id,cmd,read}=setup(),seen=new Set<string>(),days=new Set<number>();let skipped=0,iterations=0;
  while(!(read().day===7&&read().phase==="COMPLETED")){
   expect(++iterations).toBeLessThan(150);const v=read();days.add(v.day!);
   if(v.scene){
    const id=v.scene.id;seen.add(id);expect(v.scene.family).toMatch(/workplace|social|consumer/);
    if(id==="d3-practice"&&!v.done){cmd("skip");skipped++;continue;}
    if(id==="d2-practice"&&!v.done&&!v.hint){cmd("hint");expect(read().hint).toBeTruthy();continue;}
    if(v.phase==="TRANSFER")expect(()=>cmd("hint")).toThrow("hint not available");
    if(!v.done){
     cmd("submit","我先考虑，再决定。");
     const after=read();
     if(id.includes("s3")||id.startsWith("d5-")){if((v.turns?.length??0)===0){expect(after.done).toBe(false);expect(after.turns?.map(t=>t.role)).toEqual(["player","npc"]);}else expect(after.done).toBe(true);}
     if(id.includes("s4")||id.startsWith("d6-")){expect(after.done).toBe(true);expect(after.turns?.map(t=>t.role)).toEqual(["player"]);}
     continue;
    }
    expect(v).not.toHaveProperty("feedback");
   }
   cmd("advance");
  }
  expect(days.size).toBe(7);expect([...seen].sort()).toEqual(pack.scenarios.map((x:{id:string})=>x.id).sort());expect(skipped).toBe(1);
  const report=r.report(id);expect(report).toEqual(read().report);expect(report).toMatchObject({mock:true,totalScenes:23,submitted:22,skipped:1});expect(report.skills).toHaveLength(4);
  expect(report.skills[0].hinted).toBe(1);expect(report.skills.every(s=>s.status==="insufficient_evidence"&&s.validSamples===0&&s.independentScenarios===0)).toBe(true);
  expect(JSON.stringify(report)).not.toMatch(/totalScore|private_facts|anchors|turns/);
  r.remove(id);expect(()=>r.report(id)).toThrow();
 });
 it("pauses/resumes inside a scene, rejects stale revision, does not re-grade completed attempt as skipped",()=>{
  const {r,id,cmd,read}=setup();cmd("advance");const v=read();
  cmd("pause");expect(read()).toMatchObject({phase:"PAUSED",day:1});expect(read()).not.toHaveProperty("scene");cmd("resume");expect(read().scene?.id).toBe(v.scene?.id);
  expect(()=>r.command(id,{command_id:"stale",expected_revision:v.revision,type:"submit",text:"无效"})).toThrow("revision conflict");
  const submit={command_id:"one",expected_revision:read().revision,type:"submit",text:"我先不承诺。"};const first=r.command(id,submit);expect(r.command(id,submit)).toEqual(first);expect(read().done).toBe(true);
  cmd("skip");for(let i=0;i<3;i++)cmd("skip");
  expect(read().assessmentResults?.[0]).toMatchObject({status:"submitted",score:"U"});expect(read().assessmentResults?.slice(1).every(x=>x.status==="skipped"&&x.score===null)).toBe(true);
 });
 it("holds injected AI scores until assessment batch review, including valid candidate and safety veto",async()=>{
  const complete=vi.fn<JsonModel["complete"]>(async(_system,data)=>{
   const d=data as {rubric?:{opportunities:string[]};turns?:{id:string;text:string}[];allowed_evidence_facts?:string[]};
   if(!d.rubric)return {intent:"other",move_id:"end",fact_ids:[]};
   const k=d.rubric.opportunities[0],scores=Object.fromEntries(["S1","S2","S3","S4"].map(x=>[x,x===k?"2":"NA"]));
   return {scores,evidence:{[k]:{turn_id:d.turns![0].id,quote:d.turns![0].text,scene_facts:[d.allowed_evidence_facts![0]],reason:"合成测试候选"}},safetyFlags:k==="S4"?["threat"]:[],externalRisks:[]};
  });
  const r=createCurriculumRuntime(pack,{complete}),{id}=r.create();let i=0;
  async function cmd(type:string,text?:string){const v=r.read(id);await r.commandAsync(id,{command_id:String(++i),expected_revision:v.revision,type,...(text?{text}:{})});return r.read(id);}
  await cmd("advance");
  for(let j=0;j<4;j++){const v=await cmd("submit","合成测试回应");expect(v.done).toBe(true);expect(v).not.toHaveProperty("assessmentResults");expect(v).not.toHaveProperty("feedback");await cmd("advance");}
  expect(r.read(id).assessmentResults?.map(x=>x.score)).toEqual(["2","2","2","2"]);expect(r.read(id).assessmentResults?.[3].safetyMarked).toBe(true);expect(complete.mock.calls.length).toBe(7);
 });
 it("candidate feedback reveals only validated player quote after practice, never before the attempt completes",async()=>{
  const complete=vi.fn<JsonModel["complete"]>(async(_system,data)=>{
   const d=data as {rubric?:{opportunities:string[]};turns?:{id:string;text:string}[];allowed_evidence_facts?:string[]};
   if(!d.rubric)return {intent:"other",move_id:"end",fact_ids:[]};
   return {scores:{S1:"2",S2:"NA",S3:"NA",S4:"NA"},evidence:{S1:{turn_id:d.turns![0].id,quote:d.turns![0].text,scene_facts:[d.allowed_evidence_facts![0]],reason:"合成且已验证证据"}},safetyFlags:[],externalRisks:[]};
  });
  const r=createCurriculumRuntime(pack,{complete}),{id}=r.create();let n=0;async function cmd(type:string,text?:string){const v=r.read(id);await r.commandAsync(id,{command_id:String(++n),expected_revision:v.revision,type,...(text?{text}:{})});return r.read(id);}
  await cmd("advance");for(let i=0;i<4;i++)await cmd("skip");await cmd("advance");await cmd("advance");for(let i=0;i<3;i++)await cmd("advance");
  expect(r.read(id).phase).toBe("PRACTICE");const v=await cmd("submit","我需要确认范围后再答复。");expect(v.done).toBe(true);expect(v.feedback).toBeUndefined();
  const feedback=await cmd("advance");expect(feedback.feedback).toContain("我需要确认范围后再答复。");expect(feedback.feedback).toContain("示例");expect(feedback.feedback).not.toContain("合成且已验证证据");
 });
 it("GET report is not available early or to an unknown session",async()=>{
  const r=createCurriculumRuntime(pack),server=createDevelopmentServer(r,"test");await new Promise<void>(resolve=>server.listen(0,"127.0.0.1",resolve));
  try{const address=server.address();if(!address||typeof address==="string")throw Error("address");const base="http://127.0.0.1:"+address.port;
   const res=await fetch(base+"/api/session",{method:"POST",headers:{origin:base}});expect(res.status).toBe(201);const cookie=res.headers.get("set-cookie")!.split(";")[0];
   expect((await fetch(base+"/api/report",{headers:{cookie}})).status).toBe(400);expect((await fetch(base+"/api/report")).status).toBe(400);
  }finally{await new Promise<void>((resolve,reject)=>server.close(e=>e?reject(e):resolve()));}
 });
});
