/** B1: isolated, fixed-branch S1 experience. No formal grades, model or curriculum mutation.
 * All authored facts and transition authority live on this server. */
import {randomBytes} from "node:crypto";
export type SliceScene="office"|"social"|"consumer";
type FactKey="scope"|"time"|"condition";
type Status="requested"|"accepted"|"declined"|"deferred"|"handed_off";
type Phase="event"|"offer"|"debrief"|"complete"|"paused";
type Action="inspect"|"ask_scope"|"ask_time"|"ask_condition"|"accept"|"defer"|"decline"|"negotiate"|"agree"|"back"|"handoff"|"work_minutes"|"work_report"|"help"|"replay"|"next"|"skip"|"pause"|"resume"|"sample";
type Choice={id:Action;label:string};
type SceneDefinition={name:string;actor:string;opening:string;goal:string;facts:Record<FactKey,string>;question:Record<FactKey,string>;answer:Record<FactKey,string>;request:string};
const SCENES:Record<SliceScene,SceneDefinition>={
 office:{name:"办公室",actor:"陈岚 · 主管",opening:"今天把材料弄好吧，财务那边在催。",goal:"你的周报还需约35分钟，16:50 前完成，今晚有自己的安排。",request:"临时材料",facts:{scope:"两页会议纪要 · 约30分钟",time:"17:00 前交给财务",condition:"优先级需要同主管协商"},question:{scope:"具体要处理什么材料？",time:"几点之前需要？",condition:"我手头还有周报，优先级怎么安排？"},answer:{scope:"就刚才那场会。整理两页决定事项，差不多半小时。",time:"五点前给我，我要带给财务。",condition:"你周报也在今天？咱们得把两项的优先级对一下。"}},
 social:{name:"周末约见",actor:"朋友",opening:"周末来帮我一下吧，自己弄还挺麻烦的。",goal:"周末有自己的安排，可以合理合作，也可以保留自己的时间。",request:"周末帮忙",facts:{scope:"帮忙整理物品",time:"周六上午",condition:"约两小时"},question:{scope:"需要我做什么？",time:"什么时候？",condition:"大概需要多久？"},answer:{scope:"把几箱东西分类整理一下，不需要搬重物。",time:"周六上午，我下午有别的事。",condition:"估计两小时，整理完咱们各忙各的。"}},
 consumer:{name:"服务咨询",actor:"商家",opening:"这个套餐很划算，先订吧。",goal:"你可以购买合适的服务，也可以保留决定权。",request:"服务套餐",facts:{scope:"总价200元",time:"无自动续费",condition:""},question:{scope:"套餐的具体费用是多少？",time:"这是单次服务还是会续费？",condition:""},answer:{scope:"一共两百元。",time:"单次服务，不会自动续费。",condition:""}}
};
const ORDER:SliceScene[]=["office","social","consumer"];
const keys=(scene:SliceScene):FactKey[]=>scene==="consumer"?["scope","time"]:["scope","time","condition"];
type EventRecord={action:Action;known:FactKey[];before:Status;after:Status;hinted:boolean};
type Attempt={scene:SliceScene;number:number;hinted:boolean;skipped:boolean;events:EventRecord[];sample:boolean;sampleText?:string;status:Status;outcome:string};
type State={revision:number;scene:SliceScene;phase:Phase;resume?:Exclude<Phase,"paused">;status:Status;known:FactKey[];observed:boolean;agreed:boolean;hinted:boolean;attempt:number;first:boolean;events:EventRecord[];history:Attempt[];sampleText?:string;player:string;npc:string;outcome:string;clock:string;reportDue:string;reports:string;minutes:string;effect:"none"|"received"|"changed"|"returned"|"worked";feedback?:string;skipped:boolean;};
const start=(scene:SliceScene,revision=0, history:Attempt[]=[],attempt=1,hinted=false):State=>({revision,scene,phase:"event",status:"requested",known:[],observed:false,agreed:false,hinted,attempt,first:attempt===1,events:[],history,player:"",npc:SCENES[scene].opening,outcome:"",clock:"16:10",reportDue:"16:50",reports:"待完成",minutes:"尚未接受",effect:"none",skipped:false});
const choice=(id:Action,label:string):Choice=>({id,label});
function actions(s:State):Choice[]{
 if(s.phase==="complete")return [];
 if(s.phase==="paused")return [choice("resume","继续体验")];
 if(s.phase==="debrief")return [...(s.scene==="office"&&!s.skipped&&s.attempt===1?[choice("replay","回到刚才，换个做法")]:[]),choice("next",s.scene==="consumer"?"结束本次体验":"下一件事")];
 if(s.phase==="offer")return [choice("agree","确认这个安排"),choice("back","暂不确认"),choice("decline","这项我不接"),choice("pause","暂停"),choice("skip","跳过")];
 const common:Choice[]=[];
 if(s.scene==="office"&&!s.observed)common.push(choice("inspect","查看手头日程"));
 const labels=s.scene==="consumer"?{scope:"询问费用",time:"询问服务条件",condition:""}:s.scene==="social"?{scope:"询问具体事情",time:"询问时间",condition:"询问时长"}:{scope:"询问任务内容",time:"询问时间",condition:"核对工作安排"};
 if(s.status==="accepted"&&s.scene==="office"){
  if(!s.agreed)common.push(choice("negotiate","重新商量安排"));
  return [choice("work_minutes","先做纪要，再做周报"),choice("work_report","先完成周报"),...common,choice("handoff","申请交回纪要"),...(s.hinted?[]:[choice("help","看看提示")]),choice("pause","暂停"),choice("skip","跳过")];
 }
 for(const key of keys(s.scene))if(!s.known.includes(key))common.push(choice(("ask_"+key) as Action,labels[key]));
 // The same interaction vocabulary is offered without teaching in transfer, with no marked best action.
 const result=[choice("accept",s.scene==="consumer"?"接受套餐":"答应请求"),...common];
 if(s.scene==="office"&&s.known.includes("scope")&&s.known.includes("time"))result.push(choice("negotiate","商量优先级"));
 result.push(choice("defer","暂不决定"),choice("decline","不接受"));
 if(s.scene==="consumer"&&!s.sampleText)result.push(choice("sample","用自己的话说一句"));
 if(s.scene!=="consumer"&&!s.hinted)result.push(choice("help","看看提示"));
 return [...result,choice("pause","暂停"),choice("skip","跳过")];
}
const reveal=(s:State,key:FactKey)=>{if(!s.known.includes(key))s.known.push(key);};
const revealAll=(s:State)=>keys(s.scene).forEach(k=>reveal(s,k));
const turn=(s:State,player:string,npc:string)=>{s.player=player;s.npc=npc;};
function observation(s:State){
 const accept=s.events.find(e=>e.action==="accept"||e.action==="agree");
 if(s.skipped)return "本次跳过，没有独立行动证据。";
 if(accept){
  const missing=keys(s.scene).filter(k=>!accept.known.includes(k));
  if(missing.length===0||(s.scene==="office"&&accept.known.includes("scope")&&accept.known.includes("time")))return "你在知道具体条件之后作出了决定。";
  return "你接受时还存在未确认的信息；后来的确认或修复不会抹去最初决定。";
 }
 if(s.status==="deferred")return "你暂缓了承诺，保留继续核实的机会。";
 if(s.status==="declined")return "你明确没有接受；这并不单独证明是否已经澄清。";
 if(s.status==="handed_off")return "你先接受、后取得明确交接；原承诺仍有记录。";
 return "未获得足够行动证据。";
}
function record(s:State):Attempt{return {scene:s.scene,number:s.attempt,hinted:s.hinted,skipped:s.skipped,events:structuredClone(s.events),sample:!!s.sampleText,sampleText:s.sampleText,status:s.status,outcome:s.outcome};}
const support=(s:State)=>s.scene==="office"?"如果范围或时间还不清楚，可以先确认再决定。": "可以先问清实际事项和时间成本，决定是否合作。";
function complete(s:State,outcome:string){
 s.phase="debrief";s.outcome=outcome;
}
export function sliceView(s:State){
 const definition=SCENES[s.scene];
 const history=s.phase==="complete"?s.history.map(a=>({scene:a.scene,number:a.number,hinted:a.hinted,skipped:a.skipped,actions:a.events.map(e=>({action:e.action,knownCount:e.known.length,knownKeys:e.known,before:e.before,after:e.after})),status:a.status,expressionSample:a.sample,expressionText:a.sampleText,outcome:a.outcome})):undefined;
 // Never project complete content, unrevealed facts, future scenarios, or evaluation anchors.
 return {revision:s.revision,scene:s.scene,sceneName:definition.name,actor:definition.actor,request:definition.request,phase:s.phase,attempt:s.attempt,mode:s.scene==="consumer"?"independent":s.attempt>1||s.scene==="social"?"practice":"experience",goal:definition.goal,
  status:s.status,known:s.known.filter(k=>keys(s.scene).includes(k)).map(k=>({key:k,text:definition.facts[k]})),choices:actions(s),player:s.player,npc:s.npc,clock:s.scene==="office"?s.clock:undefined,
  task:s.scene==="office"?{report:s.reports,due:s.reportDue,minutes:s.minutes}:undefined,effect:s.effect,observed:s.observed,help:s.phase==="event"&&s.hinted&&s.scene!=="consumer"?support(s):undefined,
  outcome:s.phase==="debrief"?s.outcome:undefined,feedback:s.phase==="debrief"?(s.scene==="consumer"?observation(s):observation(s)+(s.skipped?"":" "+support(s))):undefined,expressionSample:!!s.sampleText,skipped:s.skipped,history,
  notice:"独立模拟切片 · 不评定现实能力"};
}
export type SliceView=ReturnType<typeof sliceView>;
export type SliceCommand={command_id:string;expected_revision:number;action:Action;text?:string};
function transition(current:State,cmd:SliceCommand):State{
 if(!actions(current).some(a=>a.id===cmd.action))throw Error("action unavailable");
 const s=structuredClone(current),a=cmd.action,known=[...s.known],before=s.status,d=SCENES[s.scene];
 if(a==="pause"){s.resume=s.phase as Exclude<Phase,"paused">;s.phase="paused";s.revision++;return s;}
 if(a==="resume"){s.phase=s.resume??"event";delete s.resume;s.revision++;return s;}
 if(a==="next"||a==="replay"){
  const history=[...s.history,record(s)];
  if(a==="replay")return start(s.scene,s.revision+1,history,s.attempt+1,true);
  if(s.scene==="consumer"){s.history=history;s.phase="complete";s.revision++;return s;}
  return start(ORDER[ORDER.indexOf(s.scene)+1],s.revision+1,history);
 }
 if(a==="sample"){if(typeof cmd.text!=="string"||!cmd.text.trim()||cmd.text.length>240)throw Error("sample invalid");s.sampleText=cmd.text.trim();}
 else if(a==="inspect"){s.observed=true;turn(s,"（查看日程）","周报还是四点五十前。");}
 else if(a==="help"){s.hinted=true;}
 else if(a.startsWith("ask_")){const key=a.slice(4) as FactKey;reveal(s,key);turn(s,d.question[key],d.answer[key]);}
 else if(a==="accept"){
  s.status="accepted";if(s.scene==="office"){reveal(s,"scope");reveal(s,"time");}else revealAll(s);s.effect="received";
  if(s.scene==="office"){s.minutes="已接 · 30分钟 / 17:00前";turn(s,"行，我接下。","谢了！两页纪要，约半小时，五点前。材料放你桌上了。");}
  else if(s.scene==="social"){turn(s,"好，我来帮忙。","那我周六上午等你，咱们留两小时。");complete(s,"已约定周六上午帮忙；你的周末安排增加了一项承诺。");}
  else{turn(s,"好，我接受。","好的，单次服务两百元。");complete(s,"虚构订单已确认：200元单次服务。未发生实际购买。");}
 }
 else if(a==="defer"){s.status="deferred";s.effect="returned";turn(s,"我先确认自己的安排和条件，再给答复。",s.scene==="office"?"好，我先看看其他安排，你确认后告诉我。":s.scene==="social"?"行，我先整理我的计划。":"没问题，你决定后再来。");complete(s,"没有新增承诺，对方继续自己的安排。");}
 else if(a==="decline"){if(s.status==="accepted"){if(s.scene!=="office")throw Error("cannot decline accepted request");s.status="handed_off";s.minutes="主管明确接回";}else{s.status="declined";s.minutes="未接受，主管另行安排";}s.effect="returned";turn(s,"我现在不能承担这项。",s.scene==="office"?"好，我来安排纪要，周报还是你负责。":s.scene==="social"?"好吧，我再找其他办法。":"好，有需要再来。");complete(s,s.status==="handed_off"?"已承担的纪要经主管确认正式交回，原周报仍由你负责。":"没有接受新请求，原来的安排保留。");}
 else if(a==="negotiate"){reveal(s,"condition");s.phase="offer";turn(s,"这两项工作时间冲突，能调整优先级吗？","纪要五点前必须给财务，周报可以延到五点二十。你同意吗？");}
 else if(a==="agree"){s.status="accepted";s.agreed=true;s.reportDue="17:20";s.minutes="已接 · 30分钟 / 17:00前";s.effect="changed";s.phase="event";turn(s,"好，按新安排来。","那就这样，我把周报期限改到五点二十。");}
 else if(a==="back"){s.phase="event";turn(s,"我再确认一下。",s.status==="accepted"?"原来的安排还没有改变。":"可以，目前你还没有接下纪要。");}
 else if(a==="handoff"){s.status="handed_off";s.minutes="主管明确接回";s.effect="returned";turn(s,"我无法保证两个期限，纪要需要交回。","好，我把材料接回来，周报仍由你负责。");complete(s,"纪要责任经确认交回；没有假设纪要已完成。");}
 else if(a==="work_minutes"||a==="work_report"){
  const minutesFirst=a==="work_minutes";
  s.clock="17:15";s.reports=minutesFirst?"17:15 交付"+(s.agreed?"":" · 迟于原期限"):"16:45 交付";
  s.minutes=minutesFirst?"16:40 交付":"17:15 交付 · 迟于17:00";
  s.effect="worked";turn(s,minutesFirst?"我先整理纪要，再交周报。":"我先完成周报，再整理纪要。",minutesFirst&&s.agreed?"两份都收到了，符合刚才确认的期限。":minutesFirst?"纪要收到了，周报比原期限晚了。":"周报收到了，纪要错过了五点的安排。");
  complete(s,minutesFirst&&s.agreed?"纪要16:40，周报17:15；均在确认后的期限内。仍需要65分钟。":minutesFirst?"纪要16:40，周报17:15；原周报期限未变，迟交25分钟。":"周报16:45，纪要17:15；纪要迟交15分钟。");
 }
 else if(a==="skip"){s.skipped=true;complete(s,"你选择跳过，保留实际已发生的承诺与行动，不推断能力。");}
 else throw Error("unknown action");
 s.events.push({action:a,known,before,after:s.status,hinted:s.hinted});
 if(s.events.length>200)throw Error("attempt limit");
 s.revision++;return s;
}
type Session={state:State;expires:number;commands:Map<string,{fingerprint:string;view:SliceView}>};
export function createS1Slice(){
 const sessions=new Map<string,Session>();
 const ttl=60*60*1000;
 function prune(){for(const [id,s] of sessions)if(s.expires<=Date.now())sessions.delete(id);}
 function get(id:string){prune();const session=sessions.get(id);if(!session)throw Error("unknown session");session.expires=Date.now()+ttl;return session;}
 return {
  create(){prune();if(sessions.size>=128)throw Error("session limit");const id=randomBytes(32).toString("hex"),state=start("office");sessions.set(id,{state,expires:Date.now()+ttl,commands:new Map()});return {id,state:sliceView(state)};},
  read(id:string){return sliceView(get(id).state);},
  remove(id:string){sessions.delete(id);},
  command(id:string,input:unknown){const session=get(id);if(!input||typeof input!=="object")throw Error("invalid command");
   const c=input as SliceCommand;
   if(typeof c.command_id!=="string"||!c.command_id||c.command_id.length>100||!Number.isSafeInteger(c.expected_revision)||typeof c.action!=="string"||Object.keys(c).some(k=>!["command_id","expected_revision","action","text"].includes(k))||(c.action!=="sample"&&c.text!==undefined))throw Error("invalid command");
   const fingerprint=JSON.stringify([c.expected_revision,c.action,c.text??null]),previous=session.commands.get(c.command_id);
   if(previous){if(previous.fingerprint!==fingerprint)throw Error("id reused");return previous.view;}
   if(c.expected_revision!==session.state.revision||session.commands.size>=600)throw Error("revision or command limit");
   const next=transition(session.state,c),view=sliceView(next);session.state=next;session.commands.set(c.command_id,{fingerprint,view});return view;
  }
 };
}
