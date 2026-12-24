import {z} from "zod";
const skill=z.enum(["S1","S2","S3","S4"]);
const move=z.enum(["disclose_fact","repeat","end"]);
export const scenarioSchema=z.object({id:z.string().min(1),version:z.literal(3),purpose:z.enum(["baseline","practice","retry","transfer"]),family:z.enum(["workplace","social","consumer"]),facts:z.array(z.string()).min(1),player_goal:z.string(),opening:z.string(),private_facts:z.array(z.object({id:z.string(),text:z.string().min(1),allowed_trigger:z.literal("clarify")})),npc:z.object({role:z.string(),allowed_moves:z.array(move),max_followups:z.number().int().min(0).max(3)}),evaluation:z.object({opportunities:z.array(skill).min(1),anchors:z.record(z.string(),z.object({"0":z.string(),"1":z.string(),"2":z.string()}))})});
export type Scenario=z.infer<typeof scenarioSchema>;
export function project(s:Scenario){return {id:s.id,version:s.version,facts:s.facts,player_goal:s.player_goal,opening:s.opening,role:s.npc.role};}
export function respond(s:Scenario,round:number,intent:string,action:string,factIds:string[]=[]):{text:string;ended:boolean}{
 if(!Number.isInteger(round)||round<0)throw Error("invalid round");
 if(action==="end"||round>=s.npc.max_followups)return {text:"",ended:true};
 if(!s.npc.allowed_moves.some(m=>m===action))throw Error("invalid move");
 if(action==="repeat")return {text:s.opening,ended:false};
 if(intent!=="clarify"||!factIds.length)throw Error("invalid disclosure");
 const facts=factIds.map(id=>{const f=s.private_facts.find(x=>x.id===id&&x.allowed_trigger===intent);if(!f)throw Error("unknown fact");return f.text;});
 return {text:facts.join(" "),ended:false};
}
const phases=["READY","INSTRUCTION","DEMONSTRATION","PRACTICE","FEEDBACK","RETRY","TRANSFER","REVIEW","COMPLETED"] as const;
type Phase=typeof phases[number];
export type State={phase:Phase|"PAUSED"|"SKIPPED"|"EXITED";resume?:Phase;revision:number};
export function transition(s:State,command:"advance"|"pause"|"resume"|"skip"|"exit",expected:number):State{
 if(expected!==s.revision)throw Error("revision conflict");
 if(s.phase==="COMPLETED"||s.phase==="SKIPPED"||s.phase==="EXITED")throw Error("terminal");
 const revision=s.revision+1;
 if(command==="skip")return {phase:"SKIPPED",revision};
 if(command==="exit")return {phase:"EXITED",revision};
 if(command==="resume"&&s.phase==="PAUSED"&&s.resume)return {phase:s.resume,revision};
 if(s.phase==="PAUSED")throw Error("paused");
 if(command==="pause")return {phase:"PAUSED",resume:s.phase,revision};
 if(command==="advance"){const next=phases[phases.indexOf(s.phase as Phase)+1];if(next)return {phase:next,revision};}
 throw Error("invalid transition");
}
export const scoreSchema=z.enum(["0","1","2","NA","U"]);
export function validateScore(s:Scenario,k:string,value:unknown,evidence:string,turns:string[]){
 const score=scoreSchema.parse(value);
 if(!skill.safeParse(k).success)throw Error("unknown skill");
 if(!s.evaluation.opportunities.some(x=>x===k)&&score!=="NA")throw Error("no opportunity");
 if(["0","1","2"].includes(score)&&(!evidence.trim()||!turns.some(t=>t.includes(evidence))))throw Error("missing evidence");
 return score;
}

export type EvidenceAttempt={id:string;scenarioId:string;skill:"S1"|"S2"|"S3"|"S4";score:"0"|"1"|"2"|"NA"|"U";phase:"baseline"|"practice"|"retry"|"transfer";mode:"free_text"|"fixed_branch";hintUsed:boolean;status:"submitted"|"skipped"|"exited";safetyFlags:string[];first:boolean};
export function growth(attempts:EvidenceAttempt[],k:EvidenceAttempt["skill"]){
 const unique=new Map<string,EvidenceAttempt>();
 for(const a of attempts)if(!unique.has(a.id))unique.set(a.id,a);
 const valid=[...unique.values()].filter(a=>a.skill===k&&a.phase==="transfer"&&a.mode==="free_text"&&!a.hintUsed&&a.first&&a.status==="submitted");
 const sufficient=new Set(valid.filter(a=>a.score==="2"&&!a.safetyFlags.length).map(a=>a.scenarioId));
 return {independentScenarios:sufficient.size,validSamples:valid.filter(a=>a.score!=="NA"&&a.score!=="U").length,status:sufficient.size>=2&&!valid.some(a=>a.safetyFlags.length)?"initial_independent":"insufficient_evidence"};
}
export function applyCommand(s:State,history:Readonly<Record<string,{command:string;expected:number;result:State}>>,id:string,command:Parameters<typeof transition>[1],expected:number){
 if(!id.trim())throw Error("empty command id");
 const prior=Object.hasOwn(history,id)?history[id]:undefined;
 if(prior){if(prior.command!==command||prior.expected!==expected)throw Error("idempotency conflict");return {state:s,result:prior.result,history};}
 const result=transition(s,command,expected);
 return {state:result,result,history:{...history,[id]:{command,expected,result}}};
}
