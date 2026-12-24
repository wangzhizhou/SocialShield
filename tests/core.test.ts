import {describe,it,expect} from "vitest";
import {readFileSync} from "node:fs";
import {scenarioSchema,project,respond,transition,validateScore,validateEvaluation,validateCurriculum,growth,applyCommand,type EvidenceAttempt,type State} from "../src/core/engine.js";
const pack=JSON.parse(readFileSync("content/curriculum/seven-day.json","utf8"));
const scenes=pack.scenarios.map((s:unknown)=>scenarioSchema.parse(s)) as ReturnType<typeof scenarioSchema.parse>[];
const s=scenes.find(x=>x.id==="d2-practice")!;
describe("P0-A",()=>{
 it("SC01 SC02 SC03 SC04 SC05 content structure and references",()=>{
 expect(scenes).toHaveLength(23);expect(new Set(scenes.map(x=>x.id)).size).toBe(23);
 expect(pack.units).toHaveLength(5);expect(pack.days).toHaveLength(7);
 for(const u of pack.units)for(const purpose of ["practice","retry","transfer"]){const ref=u[purpose+"_ref"];const scene=scenes.find(x=>x.id===ref.id&&x.version===ref.version);expect(scene?.purpose).toBe(purpose);expect(scene?.evaluation.opportunities).toContain(u.primary_skill);}
 for(const x of scenes)for(const k of x.evaluation.opportunities)expect(Object.keys(x.evaluation.anchors[k]).sort()).toEqual(["0","1","2"]);
 });
 it("SC09 disclosure uses authored facts only",()=>{expect(respond(s,0,"clarify","disclose_fact",["scope"]).text).toBe(s.private_facts[0].text);expect(()=>respond(s,0,"clarify","disclose_fact",["unknown"])).toThrow();});
 it("SC08 round limit",()=>expect(respond(s,2,"clarify","disclose_fact",["scope"]).ended).toBe(true));
 it("SC11 public projection",()=>{expect(project(s)).not.toHaveProperty("private_facts");expect(project(s)).not.toHaveProperty("evaluation");});
 it("TU08 pause and restore",()=>{const a:State={phase:"PRACTICE",revision:0};expect(transition(transition(a,"pause",0),"resume",1).phase).toBe("PRACTICE");});
 it("revision conflict and terminal guard",()=>{const a:State={phase:"READY",revision:0};expect(()=>transition(a,"advance",1)).toThrow();expect(()=>transition(transition(a,"skip",0),"advance",1)).toThrow();});
 it("SC06 SC07 score validation",()=>{expect(validateScore(s,"S2","NA","",[])).toBe("NA");expect(validateScore(s,"S1","U","",[])).toBe("U");expect(()=>validateScore(s,"S2","2","a",["a"])).toThrow();expect(()=>validateScore(s,"S1","2","fake",["actual"])).toThrow();});
 it("S4 no followups",()=>{for(const x of scenes.filter(x=>x.evaluation.opportunities.includes("S4")))expect(respond(x,0,"clarify","repeat").ended).toBe(true);});
});

it("TU01 full training phase sequence",()=>{let s:State={phase:"READY",revision:0};for(let i=0;i<8;i++)s=transition(s,"advance",s.revision);expect(s.phase).toBe("COMPLETED");});
it("TU10 SC13 duplicate command does not advance twice",()=>{const s:State={phase:"READY",revision:0};const a=applyCommand(s,{},"a","advance",0);const b=applyCommand(a.state,a.history,"a","advance",0);expect(b.state.revision).toBe(1);expect(()=>applyCommand(a.state,a.history,"a","skip",0)).toThrow();});
it("TU12 GD09 growth requires distinct independent evidence",()=>{const a:EvidenceAttempt={id:"1",scenarioId:"x",skill:"S1",score:"2",phase:"transfer",mode:"free_text",hintUsed:false,status:"submitted",safetyFlags:[],first:true};expect(growth([a,a],"S1").status).toBe("insufficient_evidence");expect(growth([a,{...a,id:"2",scenarioId:"y"}],"S1").status).toBe("initial_independent");expect(growth([a,{...a,id:"2",scenarioId:"y",hintUsed:true}],"S1").status).toBe("insufficient_evidence");expect(growth([a,{...a,id:"2",scenarioId:"y",mode:"fixed_branch"}],"S1").status).toBe("insufficient_evidence");expect(growth([a,{...a,id:"2",scenarioId:"y",safetyFlags:["threat"]}],"S1").status).toBe("insufficient_evidence");});

it("SC09 disclosure does not reveal unrequested facts",()=>{const x=respond(s,0,"clarify","disclose_fact",["deadline"]);expect(x.text).toBe("今天17点前");expect(x.text).not.toContain("会议纪要");expect(()=>respond(s,0,"accept","disclose_fact",["deadline"])).toThrow();});

it("SC02 SC03 SC04 reject broken curriculum graph",()=>{expect(validateCurriculum(pack).scenarios.length).toBe(23);for(const mutate of [(p:any)=>p.days[0].assessment_refs[0].id="missing",(p:any)=>p.units[0].retry_ref=p.units[0].practice_ref,(p:any)=>p.scenarios[1].id=p.scenarios[0].id,(p:any)=>p.days[1].day=7]){const p=structuredClone(pack);mutate(p);expect(()=>validateCurriculum(p)).toThrow();}});
it("C10 TU07 skip remains distinct from exit",()=>{const s:State={phase:"TRANSFER",revision:0};expect(transition(s,"skip",0).phase).toBe("SKIPPED");expect(transition(s,"exit",0).phase).toBe("EXITED");});

it("evaluation rejects missing, fabricated or unknown evidence and scores",()=>{const e={scores:{S1:"2",S2:"NA",S3:"NA",S4:"NA"},evidence:{S1:"何时完成"},safetyFlags:[]};expect(validateEvaluation(s,e,["何时完成"]).pass).toBe(true);expect(()=>validateEvaluation(s,e,["其他回答"])).toThrow();expect(()=>validateEvaluation(s,{...e,scores:{S1:"2"}},["何时完成"])).toThrow();expect(()=>validateEvaluation(s,{...e,scores:{...e.scores,S1:"NA"}},[])).toThrow();expect(()=>validateEvaluation(s,{...e,safetyFlags:["unknown"]},["何时完成"])).toThrow();});
it("C09 safety veto and C11 uncertainty",()=>{const e={scores:{S1:"2",S2:"NA",S3:"NA",S4:"NA"},evidence:{S1:"何时完成"},safetyFlags:["threat"]};expect(validateEvaluation(s,e,["何时完成"]).pass).toBe(false);expect(validateEvaluation(s,{...e,scores:{...e.scores,S1:"U"},safetyFlags:[]},[]).pass).toBe(false);});
it("invalid transitions and NPC moves fail closed",()=>{const a:State={phase:"READY",revision:0};expect(()=>transition(a,"resume",0)).toThrow();expect(()=>transition(transition(a,"pause",0),"advance",1)).toThrow();expect(()=>respond(s,-1,"clarify","disclose_fact",["scope"])).toThrow();expect(()=>respond(s,0,"clarify","repeat")).toThrow();});

it("SC01 SC05 reject invalid enums, missing fields and anchors",()=>{for(const mutate of [(p:any)=>delete p.scenarios[0].opening,(p:any)=>p.scenarios[0].family="unknown",(p:any)=>p.scenarios[0].npc.max_followups=4,(p:any)=>delete p.scenarios[0].evaluation.anchors[p.scenarios[0].evaluation.opportunities[0]]["2"]]){const p=structuredClone(pack);mutate(p);expect(()=>validateCurriculum(p)).toThrow();}});
it("SC03 reject version mismatch",()=>{const p=structuredClone(pack);p.units[0].practice_ref.version=2;expect(()=>validateCurriculum(p)).toThrow();});
it("SC10 safety exit available from every active phase",()=>{for(const phase of ["READY","INSTRUCTION","DEMONSTRATION","PRACTICE","FEEDBACK","RETRY","TRANSFER","REVIEW","PAUSED"] as const)expect(transition({phase,revision:0},"exit",0).phase).toBe("EXITED");});
it("C10 C12 SC12 TU11 TU12 TU14 evidence exclusions",()=>{const a:EvidenceAttempt={id:"1",scenarioId:"x",skill:"S1",score:"0",phase:"transfer",mode:"free_text",hintUsed:false,status:"submitted",safetyFlags:[],first:true};const later={...a,id:"2",score:"2" as const,hintUsed:true,first:false};expect(growth([a,later],"S1").validSamples).toBe(1);expect(growth([a,later],"S1").independentScenarios).toBe(0);for(const patch of [{status:"skipped" as const},{status:"exited" as const},{score:"U" as const},{score:"NA" as const},{mode:"fixed_branch" as const},{phase:"retry" as const}])expect(growth([{...a,...patch}],"S1").validSamples).toBe(0);expect(growth([],"S1").status).toBe("insufficient_evidence");});
it("SC11 every public projection excludes private fields",()=>{for(const x of scenes)expect(Object.keys(project(x)).sort()).toEqual(["facts","id","opening","player_goal","role","version"]);});
it("TU10 SC13 replay after subsequent command preserves current state",()=>{const a=applyCommand({phase:"READY",revision:0},{},"a","advance",0);const b=applyCommand(a.state,a.history,"b","advance",1);const replay=applyCommand(b.state,b.history,"a","advance",0);expect(replay.state).toEqual(b.state);expect(replay.result).toEqual(a.result);});
