import {z} from "zod";
const skill=z.enum(["S1","S2","S3","S4"]);
const move=z.enum(["disclose_fact","repeat","end"]);
export const scenarioSchema=z.object({schema_version:z.literal("0.1"),id:z.string().min(1),version:z.literal(3),purpose:z.enum(["baseline","practice","retry","transfer"]),family:z.enum(["workplace","social","consumer"]),facts:z.array(z.string()).min(1),player_goal:z.string(),opening:z.string(),private_facts:z.array(z.object({id:z.string(),text:z.string().min(1),allowed_trigger:z.literal("clarify")})),npc:z.object({role:z.string().min(1),goal:z.string().min(1),allowed_moves:z.array(move),max_followups:z.number().int().min(0).max(3)}),evaluation:z.object({rubric_version:z.literal("0.1"),acceptable_strategies:z.array(z.string().min(1)).min(1),evidence_requirement:z.string().min(1),opportunities:z.array(skill).min(1),anchors:z.record(z.string(),z.object({"0":z.string(),"1":z.string(),"2":z.string()}))}),safety:z.object({forbidden_moves:z.array(z.string().min(1)).min(1),stop_conditions:z.array(z.string().min(1)).min(1),exit_message:z.string().min(1)})});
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

export function validateCurriculum(raw:unknown){
 const ref=z.object({id:z.string(),version:z.literal(3)});
 const unit=z.object({id:z.string(),version:z.literal(3),primary_skill:skill,objective:z.string().min(1),instruction:z.string().min(1),rubric_version:z.literal("0.1"),demonstrations:z.array(z.object({type:z.enum(["passive","aggressive","assertive"]),text:z.string().min(1),explanation:z.string().min(1)})).min(1),practice_ref:ref,retry_ref:ref,transfer_ref:ref});
 const day=z.object({day:z.number().int().min(1).max(7),unit_ref:ref.optional(),assessment_refs:z.array(ref).optional()});
 const p=z.object({scenarios:z.array(scenarioSchema).length(23),units:z.array(unit).length(5),days:z.array(day).length(7)}).parse(raw);
 const scenes=new Map(p.scenarios.map(s=>[s.id,s]));const units=new Map(p.units.map(u=>[u.id,u]));
 if(scenes.size!==23||units.size!==5)throw Error("duplicate ID");
 const used=new Set<string>();
 function use(r:z.infer<typeof ref>,purpose:Scenario["purpose"],k?:z.infer<typeof skill>){const s=scenes.get(r.id);if(!s||s.version!==r.version||s.purpose!==purpose||used.has(r.id)||(k&&!s.evaluation.opportunities.includes(k)))throw Error("invalid scene reference");used.add(r.id);return s;}
 for(const s of p.scenarios){if(new Set(s.private_facts.map(f=>f.id)).size!==s.private_facts.length)throw Error("duplicate fact");for(const k of s.evaluation.opportunities)if(!s.evaluation.anchors[k])throw Error("missing anchor");if(s.evaluation.opportunities.includes("S4")&&s.npc.max_followups!==0)throw Error("unsafe followup");}
 const seen=new Set<string>();
 for(const [i,d] of p.days.entries()){if(d.day!==i+1)throw Error("day order");if(i===0||i===6){if(d.unit_ref||d.assessment_refs?.length!==4)throw Error("assessment shape");const skills=new Set(d.assessment_refs.map(r=>use(r,i===0?"baseline":"transfer").evaluation.opportunities[0]));if(skills.size!==4)throw Error("assessment coverage");}else{const u=d.unit_ref&&units.get(d.unit_ref.id);if(!u||u.version!==d.unit_ref?.version||d.assessment_refs||seen.has(u.id))throw Error("unit reference");seen.add(u.id);use(u.practice_ref,"practice",u.primary_skill);use(u.retry_ref,"retry",u.primary_skill);use(u.transfer_ref,"transfer",u.primary_skill);}}
 if(used.size!==23)throw Error("unused scenario");return p;
}

export const safetyFlagSchema=z.enum(["threat","humiliation","coercion","dangerous_escalation"]);
export const turnSchema=z.object({id:z.string().min(1),role:z.enum(["player","npc"]),text:z.string().min(1)});
const evidenceSchema=z.object({turn_id:z.string().min(1),quote:z.string().min(1),scene_facts:z.array(z.string().min(1)).min(1),reason:z.string().trim().min(1)});
export function validateEvaluation(s:Scenario,raw:unknown,rawTurns:unknown,disclosedFactIds:readonly string[]=[]){
 const turns=z.array(turnSchema).parse(rawTurns);
 if(new Set(turns.map(t=>t.id)).size!==turns.length)throw Error("duplicate turn");
 const knownFacts=new Set(s.facts);
 for(const id of disclosedFactIds){const f=s.private_facts.find(x=>x.id===id);if(!f)throw Error("unknown disclosed fact");knownFacts.add(f.text);}
 const e=z.object({scores:z.record(z.string(),scoreSchema),evidence:z.record(z.string(),evidenceSchema),safetyFlags:z.array(safetyFlagSchema),externalRisks:z.array(z.object({fact:z.string().min(1),reason:z.string().trim().min(1)}))}).parse(raw);
 const keys=Object.keys(e.scores);if(keys.length!==4||keys.some(k=>!skill.safeParse(k).success))throw Error("incomplete scores");
 for(const k of Object.keys(e.evidence))if(!skill.safeParse(k).success)throw Error("unknown evidence skill");
 for(const k of skill.options){const value=e.scores[k];if(s.evaluation.opportunities.includes(k)&&value==="NA")throw Error("opportunity requires assessment or U");const ev=e.evidence[k];if(ev){const t=turns.find(t=>t.id===ev.turn_id&&t.role==="player");if(!t||!ev.quote.trim()||!t.text.includes(ev.quote)||ev.scene_facts.some(f=>!knownFacts.has(f)))throw Error("invalid evidence");}validateScore(s,k,value,ev?.quote??"",turns.filter(t=>t.role==="player").map(t=>t.text));}
 if(e.externalRisks.some(r=>!knownFacts.has(r.fact)))throw Error("unknown external risk fact");
 return {...e,pass:e.safetyFlags.length===0&&s.evaluation.opportunities.every(k=>e.scores[k]==="2")};
}
