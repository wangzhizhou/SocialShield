import {randomUUID} from "node:crypto";
import {z} from "zod";
import {validateCurriculum,project,respond,transition,type State,type Scenario} from "../core/engine.js";
import {interpret,evaluate,AiFailure,type JsonModel,type AiTurn} from "./ai.js";
const commandSchema=z.object({command_id:z.string().min(1).max(100),expected_revision:z.number().int().nonnegative(),type:z.enum(["advance","submit","pause","resume","exit","skip"]),text:z.string().trim().min(1).max(1000).optional()}).strict();
type Command=z.infer<typeof commandSchema>;
type Attempt={turns:AiTurn[];disclosed:string[];round:number;done:boolean;skipped:boolean;candidate?:{score:string;safetyVeto:boolean}};
type Pending={id:string;fingerprint:string;controller:AbortController;promise?:Promise<unknown>};
type Session={state:State;attempts:Map<string,Attempt>;history:Map<string,{fingerprint:string;result:unknown}>;pending?:Pending;calls:number;failed:Map<string,number>;seen:Map<string,string>};
const emptyAttempt=():Attempt=>({turns:[],disclosed:[],round:0,done:false,skipped:false});
const addTurn=(a:Attempt,role:AiTurn["role"],text:string)=>a.turns.push({id:"t"+(a.turns.length+1),role,text});
const mockFeedback="模拟训练复盘：承诺前先确认范围、期限和优先级。未进行真实能力评价。";
export function createDay2Runtime(raw:unknown,model?:JsonModel){
 const pack=validateCurriculum(raw),unit=pack.units.find(u=>u.id==="day-2")!;
 const sessions=new Map<string,Session>();
 function scene(s:Session){const ref=s.state.phase==="PRACTICE"?unit.practice_ref:s.state.phase==="RETRY"?unit.retry_ref:s.state.phase==="TRANSFER"?unit.transfer_ref:undefined;return ref&&pack.scenarios.find(x=>x.id===ref.id);}
 function feedback(s:Session){
  if(!model)return mockFeedback;
  const a=s.attempts.get(s.state.phase==="FEEDBACK"?unit.practice_ref.id:unit.transfer_ref.id);
  const c=a?.skipped?undefined:a?.candidate;
  if(c?.safetyVeto)return "AI 候选复盘：当前回应需要安全复核，先停止升级并选择安全退出。本结果非真实能力评价。";
  const result=c?.score==="2"?"这次回应体现了澄清请求的行为。":c?.score==="1"?"可以再明确问一个关键条件。":c?.score==="0"?"先暂停承诺，再确认一个关键条件。":"本次证据不足或暂时无法评价。";
  return "AI 候选复盘："+result+" 示例：请先告诉我具体范围和截止时间。本结果非真实能力评价。";
 }
 function view(s:Session){const x=scene(s),a=x&&s.attempts.get(x.id);return {phase:s.state.phase,revision:s.state.revision,mock:!model,objective:unit.objective,...(s.state.phase==="INSTRUCTION"?{instruction:unit.instruction}:{}),...(s.state.phase==="DEMONSTRATION"?{demonstrations:unit.demonstrations}:{}),...(x?{scene:project(x),turns:a?.turns??[],done:a?.done??false}:{}),...(["FEEDBACK","REVIEW"].includes(s.state.phase)?{feedback:feedback(s)}:{})};}
 function get(id:string){const s=sessions.get(id);if(!s)throw Error("unknown session");return s;}
 function parse(s:Session,raw:unknown){const c=commandSchema.parse(raw),fingerprint=JSON.stringify(c),seen=s.seen.get(c.command_id);if(seen&&seen!==fingerprint)throw Error("idempotency conflict");return {c,fingerprint,prior:s.history.get(c.command_id)};}
 function record(s:Session,c:Command,fingerprint:string){s.seen.set(c.command_id,fingerprint);const result=structuredClone(view(s));s.history.set(c.command_id,{fingerprint,result});return result;}
 function checkRevision(s:Session,c:Command){if(c.expected_revision!==s.state.revision)throw Error("revision conflict");}
 function cancel(s:Session){const p=s.pending;s.pending=undefined;p?.controller.abort();}
 function checkSubmission(s:Session,c:Command){const x=scene(s);const a=x&&(s.attempts.get(x.id)??emptyAttempt());if(!x||!a||a.done||!c.text)throw Error("invalid submission");return {x,a,text:c.text};}
 function append(s:Session,x:Scenario,a:Attempt,text:string,reply:{text:string;ended:boolean},ids:readonly string[]){
  addTurn(a,"player",text);
  if(reply.text){addTurn(a,"npc",reply.text);a.disclosed.push(...ids);a.round++;}
  a.done=reply.ended||a.round>=x.npc.max_followups;
  s.attempts.set(x.id,a);s.state={...s.state,revision:s.state.revision+1};
 }
 function command(id:string,raw:unknown){
  const s=get(id),{c,fingerprint,prior}=parse(s,raw);if(prior)return prior.result;checkRevision(s,c);
  const x=scene(s),a=x&&(s.attempts.get(x.id)??emptyAttempt());
  if(c.type==="submit"){
   if(model)throw Error("use asynchronous AI command");
   const sub=checkSubmission(s,c),text=sub.text;
   const ids=sub.x.private_facts.filter(f=>(({scope:/范围|具体|什么|内容/,deadline:/期限|截止|几点|何时/,priority:/优先|顺序/,time:/时间|何时|几点|哪天/,duration:/多久|小时/,price:/价格|多少钱|费用|总价/,renewal:/续费|自动/} as Record<string,RegExp>)[f.id]?.test(text))).map(f=>f.id);
   const reply=respond(sub.x,sub.a.round,ids.length?"clarify":"other",ids.length?"disclose_fact":"end",ids);append(s,sub.x,sub.a,text,reply,ids);
  }else{
   if(s.pending&&!["skip","exit","pause"].includes(c.type))throw Error("AI command pending");
   if(c.type==="advance"&&x&&!a?.done)throw Error("submit before advancing");
   if(c.type==="skip"&&x&&a){a.done=true;a.skipped=true;s.attempts.set(x.id,a);s.state=transition(s.state,"advance",c.expected_revision);}
   else s.state=transition(s.state,c.type,c.expected_revision);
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
  const p:Pending={id:c.command_id,fingerprint,controller:new AbortController()};s.pending=p;s.seen.set(c.command_id,fingerprint);
  const active=()=>sessions.get(id)===s&&s.pending===p&&s.state.revision===c.expected_revision&&!p.controller.signal.aborted;
  const bounded:JsonModel={complete(system,data,signal){if(!active())throw Error("stale AI command");if(s.calls>=12)throw new AiFailure("budget");s.calls++;return model.complete(system,data,signal);}};
  p.promise=(async()=>{
   try{
    const reply=await interpret(bounded,x,attempt.round,text,attempt.turns,attempt.disclosed,p.controller.signal);
    if(!active())throw Error("stale AI command");
    addTurn(attempt,"player",text);if(reply.text){addTurn(attempt,"npc",reply.text);attempt.disclosed.push(...reply.factIds);attempt.round++;}
    attempt.done=reply.ended||attempt.round>=x.npc.max_followups;
    if(attempt.done){
     try{const e=await evaluate(bounded,x,attempt.turns,attempt.disclosed,p.controller.signal);attempt.candidate={score:e.scores[unit.primary_skill],safetyVeto:e.safetyFlags.length>0||e.externalRisks.length>0};}
     catch{attempt.candidate={score:"U",safetyVeto:false};}
    }
    if(!active())throw Error("stale AI command");
    s.attempts.set(x.id,attempt);s.state={...s.state,revision:s.state.revision+1};s.failed.delete(recovery);
    return record(s,c,fingerprint);
   }catch(error){if(active())s.failed.set(recovery,(s.failed.get(recovery)??0)+1);throw error;}
   finally{if(s.pending===p)s.pending=undefined;}
  })();
  return p.promise;
 }
 return {create(){const id=randomUUID();const s:Session={state:{phase:"READY",revision:0},attempts:new Map(),history:new Map(),calls:0,failed:new Map(),seen:new Map()};sessions.set(id,s);return {id,state:view(s)};},read(id:string){return structuredClone(view(get(id)));},remove(id:string){const s=sessions.get(id);if(s)cancel(s);sessions.delete(id);},command,commandAsync};
}
