import {randomBytes,createHash} from "node:crypto";
import type {SessionStore,StoredSession} from "./storage.js";
import {z} from "zod";
import {validateCurriculum,project,respond,transition,growth,type State,type Scenario,type EvidenceAttempt} from "../core/engine.js";
import {interpret,evaluate,AiFailure,type JsonModel,type AiTurn} from "./ai.js";
const commandSchema=z.object({command_id:z.string().min(1).max(100),expected_revision:z.number().int().nonnegative(),type:z.enum(["advance","submit","pause","resume","exit","skip","hint"]),text:z.string().trim().min(1).max(1000).optional()}).strict();
type Command=z.infer<typeof commandSchema>;
type Candidate=ReturnType<typeof import("../core/engine.js").validateEvaluation>;
type Attempt={turns:AiTurn[];disclosed:string[];round:number;done:boolean;skipped:boolean;hintUsed:boolean;candidate?:Candidate};
type Pending={id:string;fingerprint:string;recovery:string;controller:AbortController;promise?:Promise<unknown>};
type Session={key:string;storageVersion:number;expiresAt:number;state:State;day:number;assessmentIndex:number;attempts:Map<string,Attempt>;history:Map<string,{fingerprint:string;result:unknown}>;pending?:Pending;calls:number;failed:Map<string,number>;seen:Map<string,string>};
const emptyAttempt=():Attempt=>({turns:[],disclosed:[],round:0,done:false,skipped:false,hintUsed:false});
const addTurn=(a:Attempt,role:AiTurn["role"],text:string)=>a.turns.push({id:"t"+(a.turns.length+1),role,text});
const mockFeedback="模拟训练复盘：承诺前先确认范围、期限和优先级。未进行真实能力评价。";
type RuntimeOptions={store?:SessionStore;now?:()=>number;ttlMs?:number};
export function createDay2Runtime(raw:unknown,model?:JsonModel,options:RuntimeOptions={}){return createRuntime(raw,model,false,options);}
export function createCurriculumRuntime(raw:unknown,model?:JsonModel,options:RuntimeOptions={}){return createRuntime(raw,model,true,options);}
const hashToken=(token:string)=>createHash("sha256").update(token).digest("hex");
const dayTitles=["基线测评","暂停与澄清","边界表达","条件协商","持续施压","安全退出","结业测评"];
const skillNames={S1:"暂停澄清",S2:"边界表达",S3:"持续施压",S4:"风险相称行动"} as const;
const skills=Object.keys(skillNames) as (keyof typeof skillNames)[];
function createRuntime(raw:unknown,model:JsonModel|undefined,full:boolean,options:RuntimeOptions){
 const pack=validateCurriculum(raw);
 const sessions=new Map<string,Session>();
 const store=options.store,now=options.now??Date.now,ttlMs=options.ttlMs??30*24*60*60*1000;
 if(!Number.isSafeInteger(ttlMs)||ttlMs<1||ttlMs>30*24*60*60*1000)throw Error("invalid session TTL");
 const pruneExpired=()=>{const t=now();store?.prune(t);for(const [key,s] of sessions)if(s.expiresAt<=t){cancel(s);sessions.delete(key);}};
 pruneExpired();
 function snapshot(s:Session){return JSON.stringify({schema:1,full,mock:!model,state:s.state,day:s.day,assessmentIndex:s.assessmentIndex,attempts:[...s.attempts],history:[...s.history],calls:s.calls,failed:[...s.failed],seen:[...s.seen],pending:s.pending?{id:s.pending.id,fingerprint:s.pending.fingerprint,recovery:s.pending.recovery}:null});}
 function persist(s:Session){
  try{if(s.expiresAt<=now()||(store&&!store.update(s.key,s.storageVersion,now(),snapshot(s))))throw Error("stale or expired session");if(store)s.storageVersion++;}
  catch{cancel(s);sessions.delete(s.key);throw Error("stale or unavailable session");}
 }
 function restore(key:string,row:StoredSession){
  const d=JSON.parse(row.payload);
  if(d.schema!==1||d.full!==full||d.mock!==!model||!Number.isInteger(d.day)||d.day<1||d.day>7)throw Error("unsupported stored session");
  const s:Session={key,storageVersion:row.version,expiresAt:row.expiresAt,state:d.state,day:d.day,assessmentIndex:d.assessmentIndex,attempts:new Map(d.attempts),history:new Map(d.history),calls:d.calls,failed:new Map(d.failed),seen:new Map(d.seen)};
  // A crash may have happened after charging the provider; never replay on restart.
  // Preserve the paid-call counter, mark the interrupted attempt as failed, and require explicit retry.
  if(d.pending){s.failed.set(d.pending.recovery,(s.failed.get(d.pending.recovery)??0)+1);persist(s);}
  return s;
 }
 const day=(s:Session)=>pack.days[s.day-1];
 const unit=(s:Session)=>pack.units.find(u=>u.id===day(s).unit_ref?.id);
 const assessment=(s:Session)=>full&&!!day(s).assessment_refs;
 function scene(s:Session){
  if(assessment(s))return s.state.phase==="TRANSFER"?pack.scenarios.find(x=>x.id===day(s).assessment_refs?.[s.assessmentIndex]?.id):undefined;
  const u=unit(s);if(!u)return undefined;
  const ref=s.state.phase==="PRACTICE"?u.practice_ref:s.state.phase==="RETRY"?u.retry_ref:s.state.phase==="TRANSFER"?u.transfer_ref:undefined;
  return ref&&pack.scenarios.find(x=>x.id===ref.id);
 }
 const score=(a:Attempt|undefined,k:keyof typeof skillNames)=>a?.done&&!a.skipped?a.candidate?.scores[k]??"U":null;
 function batchSummary(s:Session){
  return (day(s).assessment_refs??[]).map(ref=>{const x=pack.scenarios.find(x=>x.id===ref.id)!,a=s.attempts.get(x.id),k=x.evaluation.opportunities[0];return {skill:k,label:skillNames[k],status:a?.skipped?"skipped":a?.done?"submitted":"missing",score:score(a,k),safetyMarked:!!(a?.candidate?.safetyFlags.length||a?.candidate?.externalRisks.length)};});
 }
 function report(s:Session){
  if(!full||s.day!==7||s.state.phase!=="COMPLETED")throw Error("report not available");
  const evidence:EvidenceAttempt[]=[];
  for(const x of pack.scenarios){const a=s.attempts.get(x.id);if(!a?.done)continue;
   for(const k of x.evaluation.opportunities)evidence.push({id:x.id+":"+k,scenarioId:x.id,skill:k,score:score(a,k)??"U",phase:x.purpose,mode:"free_text",hintUsed:a.hintUsed,status:a.skipped?"skipped":"submitted",safetyFlags:[...(a.candidate?.safetyFlags??[]),...(a.candidate?.externalRisks.length?["external_risk"]:[])],first:true});
  }
  return {mock:!model,totalScenes:pack.scenarios.length,submitted:[...s.attempts.values()].filter(a=>a.done&&!a.skipped).length,skipped:[...s.attempts.values()].filter(a=>a.skipped).length,skills:skills.map(k=>{
   const baseline=s.attempts.get("baseline-"+k.toLowerCase()),final=s.attempts.get("final-"+k.toLowerCase());
   const samples=evidence.filter(e=>e.skill===k&&e.status==="submitted");
   return {skill:k,label:skillNames[k],baseline:score(baseline,k),final:score(final,k),...growth(evidence,k),unassessed:samples.filter(e=>e.score==="U").length,hinted:samples.filter(e=>e.hintUsed).length,safetyMarked:samples.filter(e=>e.safetyFlags.length).length};
  }),notice:"仅为训练记录与候选行为证据，不代表真实能力评价；证据不足不扣分，不生成总分。"};
 }
 function feedback(s:Session){
  if(assessment(s))return "本批测评已结束。跳过与无法评价不扣分；只有在完整证据下才记录候选表现。";
  const u=unit(s)!;
  if(!model)return full&&s.day!==2?"模拟训练复盘："+u.objective+"。本次未进行真实能力评价。":mockFeedback;
  const a=s.attempts.get(s.state.phase==="FEEDBACK"?u.practice_ref.id:u.transfer_ref.id);
  const c=a?.skipped?undefined:a?.candidate;
  if(c&&(c.safetyFlags.length||c.externalRisks.length))return "AI 候选复盘：当前回应需要安全复核，先停止升级并选择安全退出。本结果非真实能力评价。";
  const v=c?.scores[u.primary_skill];
  if(full){const quote=c?.evidence[u.primary_skill]?.quote,example=u.demonstrations.find(d=>d.type==="assertive")?.text;
   return "AI 候选复盘："+(quote?"你在这一场景中的原话：“"+quote+"”。":"")+(v==="2"?"这次回应体现了目标行为。":v==="1"?"这次回应可进一步明确条件。":v==="0"?"可先暂停，尝试一个更安全的行动。":"本次证据不足或暂时无法评价。")+" "+u.instruction+(example?" 示例："+example:"")+" 本结果非真实能力评价。";
  }
  const result=v==="2"?"这次回应体现了澄清请求的行为。":v==="1"?"可以再明确问一个关键条件。":v==="0"?"先暂停承诺，再确认一个关键条件。":"本次证据不足或暂时无法评价。";
  return "AI 候选复盘："+result+" 示例：请先告诉我具体范围和截止时间。本结果非真实能力评价。";
 }
 function view(s:Session){
  const x=scene(s),a=x&&s.attempts.get(x.id),u=unit(s),phase=s.state.phase;
  return {phase,revision:s.state.revision,mock:!model,objective:u?.objective??"在虚构场景中独立回应；可跳过或退出。",
   ...(full?{day:s.day,totalDays:7,dayTitle:dayTitles[s.day-1],assessment:assessment(s),...(assessment(s)&&phase==="TRANSFER"?{assessmentProgress:{current:s.assessmentIndex+1,total:4}}:{}),...(assessment(s)&&["REVIEW","COMPLETED"].includes(phase)?{assessmentResults:batchSummary(s)}:{}),...(s.day===7&&phase==="COMPLETED"?{report:report(s)}:{})}:{}),
   ...(phase==="INSTRUCTION"&&u?{instruction:u.instruction}:{}),...(phase==="DEMONSTRATION"&&u?{demonstrations:u.demonstrations}:{}),
   ...(x?{scene:{...project(x),...(full?{family:x.family}:{})},turns:a?.turns??[],done:a?.done??false,...(full&&a?.hintUsed&&["PRACTICE","RETRY"].includes(phase)?{hint:u?.instruction}: {})}:{}),...(["FEEDBACK","REVIEW"].includes(phase)?{feedback:feedback(s)}:{})};
 }
 function advance(s:Session,expected:number){
  if(full&&s.state.phase==="COMPLETED"&&s.day<7){s.day++;s.assessmentIndex=0;s.state={phase:"READY",revision:expected+1};return;}
  if(assessment(s)&&s.state.phase==="READY"){s.state={phase:"TRANSFER",revision:expected+1};return;}
  if(assessment(s)&&s.state.phase==="TRANSFER"){if(++s.assessmentIndex<4)s.state={phase:"TRANSFER",revision:expected+1};else s.state={phase:"REVIEW",revision:expected+1};return;}
  s.state=transition(s.state,"advance",expected);
 }
 function get(id:string){
  if(!/^[a-f0-9]{64}$/.test(id))throw Error("unknown session");
  const key=hashToken(id),cached=sessions.get(key);
  if(store){
   const row=store.load(key,now());if(!row){if(cached)cancel(cached);sessions.delete(key);store.prune(now());throw Error("unknown session");}
   if(cached&&cached.storageVersion===row.version)return cached;
   if(cached)cancel(cached);const restored=restore(key,row);sessions.set(key,restored);return restored;
  }
  if(!cached||cached.expiresAt<=now()){if(cached)cancel(cached);sessions.delete(key);throw Error("unknown session");}
  return cached;
 }
 function parse(s:Session,raw:unknown){const c=commandSchema.parse(raw),fingerprint=JSON.stringify(c),seen=s.seen.get(c.command_id);if(seen&&seen!==fingerprint)throw Error("idempotency conflict");if(!seen&&s.seen.size>=512)throw Error("session command limit");return {c,fingerprint,prior:s.history.get(c.command_id)};}
 function record(s:Session,c:Command,fingerprint:string){s.seen.set(c.command_id,fingerprint);const result=structuredClone(view(s));s.history.set(c.command_id,{fingerprint,result});persist(s);return result;}
 function checkRevision(s:Session,c:Command){if(c.expected_revision!==s.state.revision)throw Error("revision conflict");}
 function cancel(s:Session){const p=s.pending;s.pending=undefined;p?.controller.abort();}
 function checkSubmission(s:Session,c:Command){const x=scene(s);const a=x&&(s.attempts.get(x.id)??emptyAttempt());if(!x||!a||a.done||!c.text)throw Error("invalid submission");return {x,a,text:c.text};}
 function append(s:Session,x:Scenario,a:Attempt,text:string,reply:{text:string;ended:boolean},ids:readonly string[]){
  addTurn(a,"player",text);
  if(reply.text){addTurn(a,"npc",reply.text);a.disclosed.push(...ids);a.round++;}
  a.done=reply.ended||(!full&&a.round>=x.npc.max_followups);
  s.attempts.set(x.id,a);s.state={...s.state,revision:s.state.revision+1};
 }
 function command(id:string,raw:unknown){
  const s=get(id),{c,fingerprint,prior}=parse(s,raw);if(prior)return prior.result;checkRevision(s,c);
  const x=scene(s),a=x&&(s.attempts.get(x.id)??emptyAttempt());
  if(c.type==="submit"){
   if(model)throw Error("use asynchronous AI command");
   const sub=checkSubmission(s,c),text=sub.text;
   const ids=sub.x.private_facts.filter(f=>!sub.a.disclosed.includes(f.id)&&(({location:/地点|哪里|哪儿|地址/,scope:/范围|具体|什么|内容/,deadline:/期限|截止|几点|何时/,priority:/优先|顺序/,time:/时间|何时|几点|哪天/,duration:/多久|小时/,price:/价格|多少钱|费用|总价/,renewal:/续费|自动/} as Record<string,RegExp>)[f.id]?.test(text))).map(f=>f.id);
   const disclose=ids.length&&sub.x.npc.allowed_moves.includes("disclose_fact");const repeat=full&&sub.x.evaluation.opportunities.includes("S3")&&sub.x.npc.allowed_moves.includes("repeat");
   const reply=respond(sub.x,sub.a.round,disclose?"clarify":"other",disclose?"disclose_fact":repeat?"repeat":"end",disclose?ids:[]);append(s,sub.x,sub.a,text,reply,reply.text&&disclose?ids:[]);
  }else{
   if(c.type==="hint"){if(!full||!x||!a||a.done||!["PRACTICE","RETRY"].includes(s.state.phase)||s.pending)throw Error("hint not available");a.hintUsed=true;s.attempts.set(x.id,a);s.state={...s.state,revision:s.state.revision+1};return record(s,c,fingerprint);}
   if(s.pending&&!["skip","exit","pause"].includes(c.type))throw Error("AI command pending");
   if(c.type==="advance"&&x&&!a?.done)throw Error("submit before advancing");
   if(c.type==="skip"&&x&&a){if(!a.done){a.done=true;a.skipped=true;s.attempts.set(x.id,a);}advance(s,c.expected_revision);}
   else if(c.type==="advance")advance(s,c.expected_revision);
   else {if(full&&c.type==="skip")throw Error("skip only in active scene");s.state=transition(s.state,c.type,c.expected_revision);}
   if(s.pending)cancel(s);
  }
  return record(s,c,fingerprint);
 }
 async function commandAsync(id:string,raw:unknown){
  if(!model)return command(id,raw);
  const s=get(id),{c,fingerprint,prior}=parse(s,raw);if(prior)return prior.result;
  if(c.type!=="submit")return command(id,raw);
  checkRevision(s,c);
  if(s.pending){if(s.pending.id===c.command_id&&s.pending.fingerprint===fingerprint)return s.pending.promise;throw Error("AI command pending");}
  const {x,a,text}=checkSubmission(s,c),attempt=structuredClone(a);
  const recovery=JSON.stringify([c.expected_revision,text]);if(s.calls>=12||(s.failed.get(recovery)??0)>=2)throw new AiFailure("budget");
  const p:Pending={id:c.command_id,fingerprint,recovery,controller:new AbortController()};s.pending=p;s.seen.set(c.command_id,fingerprint);persist(s);
  const active=()=>sessions.get(s.key)===s&&s.expiresAt>now()&&s.pending===p&&s.state.revision===c.expected_revision&&!p.controller.signal.aborted;
  const bounded:JsonModel={complete(system,data,signal){if(!active())throw Error("stale AI command");if(s.calls>=12)throw new AiFailure("budget");s.calls++;persist(s);return model.complete(system,data,signal);}};
  p.promise=(async()=>{
   try{
    const reply=await interpret(bounded,x,attempt.round,text,attempt.turns,attempt.disclosed,p.controller.signal);
    if(!active())throw Error("stale AI command");
    addTurn(attempt,"player",text);if(reply.text){addTurn(attempt,"npc",reply.text);attempt.disclosed.push(...reply.factIds);attempt.round++;}
    attempt.done=reply.ended||(!full&&attempt.round>=x.npc.max_followups);
    if(attempt.done){
     try{const e=await evaluate(bounded,x,attempt.turns,attempt.disclosed,p.controller.signal);attempt.candidate=e;}
     catch{attempt.candidate=undefined;}
    }
    if(!active())throw Error("stale AI command");
    s.attempts.set(x.id,attempt);s.state={...s.state,revision:s.state.revision+1};s.failed.delete(recovery);s.pending=undefined;
    return record(s,c,fingerprint);
   }catch(error){if(active()){s.failed.set(recovery,(s.failed.get(recovery)??0)+1);s.pending=undefined;persist(s);}throw error;}
   finally{if(s.pending===p)s.pending=undefined;}
  })();
  return p.promise;
 }
 return {create(){pruneExpired();const id=randomBytes(32).toString("hex"),key=hashToken(id),expiresAt=now()+ttlMs;const s:Session={key,storageVersion:0,expiresAt,state:{phase:"READY",revision:0},day:full?1:2,assessmentIndex:0,attempts:new Map(),history:new Map(),calls:0,failed:new Map(),seen:new Map()};store?.create(key,expiresAt,snapshot(s));sessions.set(key,s);return {id,state:view(s)};},read(id:string){return structuredClone(view(get(id)));},report(id:string){return structuredClone(report(get(id)));},remove(id:string){if(!/^[a-f0-9]{64}$/.test(id))return;const key=hashToken(id),s=sessions.get(key);store?.remove(key);if(s)cancel(s);sessions.delete(key);},pruneExpired,command,commandAsync};
}
