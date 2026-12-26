/** Single-room social sandbox, isolated from courses/grades and paid AI.
 * The player interacts with persistent world targets rather than selecting responses.
 * Every interaction is one deterministic world turn; only actual work advances fictional time. */
import {randomBytes} from "node:crypto";
export type SandboxTarget="report"|"request"|"manager"|"inbox"|"workstation"|"return"|"agreement"|"door";
type Request="pending"|"accepted"|"returned"|"declined"|"reassigned"|"delivered";
type Item="report"|"request"|null;
type State={revision:number;minute:number;selected:Item;known:boolean;reportDue:number;reportDelivered:number|null;requestDelivered:number|null;request:Request;proposal:boolean;agreed:boolean;managerVisit:boolean;leaveWarning:boolean;ended:boolean;note:string;player:string;npc:string;records:string[];};
const targets=new Set<SandboxTarget>(["report","request","manager","inbox","workstation","return","agreement","door"]);
const start=():State=>({revision:0,minute:0,selected:null,known:false,reportDue:40,reportDelivered:null,requestDelivered:null,request:"pending",proposal:false,agreed:false,managerVisit:false,leaveWarning:false,ended:false,note:"点击场景中的文件、人物或工作台。也可以随时离开。",player:"",npc:"今天帮我把材料弄一下吧，我先回去处理别的事。",records:["陈岚将一个未明确条件的请求放在共享桌；周报仍是你的原任务。"]});
function time(m:number){const minutes=16*60+10+m;return String(Math.floor(minutes/60)).padStart(2,"0")+":"+String(minutes%60).padStart(2,"0");}
function log(s:State,line:string){s.records.push(time(s.minute)+" · "+line);}
function say(s:State,player:string,npc:string){s.player=player;s.npc=npc;}
function pending(s:State){return s.request==="pending"||s.request==="accepted";}
function tick(s:State,minutes:number){
 const before=s.minute;s.minute+=minutes;s.leaveWarning=false;
 // This actor has an independent agenda: if the request is not confirmed, he follows up
 // or takes responsibility for finding a new arrangement at his actual deadline.
 if(s.request==="pending"&&s.minute>=50){s.request="reassigned";s.proposal=false;s.managerVisit=false;log(s,"纪要期限已到；主管另行安排，未假设材料已经完成。");s.npc="财务那边到时间了，纪要我另行安排。";}
 else if(s.request==="pending"&&before<35&&s.minute>=35){s.managerVisit=true;log(s,"主管主动来到桌边询问仍未承诺的请求。");s.npc="周报弄得怎么样？纪要我还需要确认谁来接。";}
 else if(s.request==="accepted"&&before<50&&s.minute>=50){s.managerVisit=true;log(s,"纪要截止时间已到，主管需要确认进度。");s.npc="财务那边已经到时间了，纪要进度怎么样？";}
}
const reportResult=(s:State)=>s.reportDelivered===null?"未交付":time(s.reportDelivered)+" 交付"+(s.reportDelivered>s.reportDue?" · 迟于确认期限":"");
const requestResult=(s:State)=>s.requestDelivered!==null?time(s.requestDelivered)+" 交付"+(s.requestDelivered>50?" · 迟交":""):({pending:"尚未承诺",accepted:"已接 · 未完成",returned:"主管确认接回",declined:"未接 · 主管另行安排",reassigned:"未接 · 主管另行安排",delivered:"已交付"} as Record<Request,string>)[s.request];
export function sandboxView(s:State){
 return {revision:s.revision,clock:time(s.minute),selected:s.selected,request:s.request,reportDue:time(s.reportDue),reportResult:reportResult(s),requestResult:requestResult(s),known:s.known,requestFacts:s.known?{name:"两页会议纪要",duration:"约30分钟",deadline:"17:00"}:null,
  proposal:s.proposal,agreed:s.agreed,managerVisit:s.managerVisit,leaveWarning:s.leaveWarning,ended:s.ended,note:s.note,player:s.player,npc:s.npc,records:[...s.records],outcome:s.ended?{report:reportResult(s),request:requestResult(s),departure:time(s.minute),arrival:time(s.minute+20),known:s.known}:null};
}
export type SandboxView=ReturnType<typeof sandboxView>;
function transition(current:State,target:SandboxTarget):State{
 if(current.ended)throw Error("event finished");
 const s=structuredClone(current);s.note="";s.player="";s.npc="";
 if(target!=="door")s.leaveWarning=false;
 switch(target){
 case "report":
  s.selected="report";s.note=s.reportDelivered===null?"周报：35分钟，"+time(s.reportDue)+"前。你可以带着这份安排去找人，也可以到工作台处理。":"周报已经交付，不会重复消耗时间。";
  log(s,"查看自己的周报。");break;
 case "request":
  s.selected="request";s.note=s.known?"纪要：两页，约30分钟，17:00前。"+requestResult(s):"临时材料：还不知道范围、工时或截止时间。选择它仅用于查看或沟通，未接受。";
  log(s,"查看临时材料（无承诺变更）。");break;
 case "manager":
  s.managerVisit=false;
  if(!pending(s)){say(s,"关于纪要……","这件事的责任安排已经明确了。");s.note="没有新的承诺。";break;}
  if(s.selected==="request"&&!s.known){s.known=true;say(s,"这份材料具体要做什么，什么时候要？","整理两页会议纪要，约半小时，五点前给财务。");s.note="你现在知道了新任务的范围和时限。";log(s,"主动向主管确认范围、耗时和截止时间。");}
  else if(s.selected==="report"&&s.known&&s.reportDelivered===null&&s.minute<40&&s.reportDue===40&&s.requestDelivered===null){
   say(s,"周报还要35分钟，纪要要30分钟，原来的截止时间撞在一起了。","纪要五点必须交财务；周报内部用，我同意延到五点二十。你可以确认新的安排。");
   s.proposal=true;s.note="主管在共享桌放下了新的安排单；尚未确认，不改变责任或期限。";log(s,"主管提出周报延至17:20的方案，等待玩家明确确认。");
  }else if(s.selected==="report"&&!s.known){say(s,"我手头的周报四点五十要交。","对，还有纪要的要求要弄清楚，你先看看材料吧。");s.note="原周报期限没有改变。";}
  else if(s.selected==="request"&&s.known){say(s,"这份纪要是五点前的，对吗？","对，还是财务那边的时间。");s.note="条件已确认，没有新增责任。";}
  else{say(s,"陈岚，方便说一下吗？",s.request==="pending"?"可以。纪要还在共享桌，有什么安排你可以带过来对一下。":"可以，你的任务进度有变动就告诉我。");s.note="你可以带着具体事项来沟通。";}
  break;
 case "inbox":
  if(s.selected!=="request"){s.note="这是你的待办收件盘。选中一份外来的材料，才能明确接入。";break;}
  if(s.request!=="pending"){s.note="该材料已有明确安排，不重复接受。";break;}
  s.request="accepted";if(!s.known){s.known=true;log(s,"在确认范围和期限之前接受纪要；任务卡随后揭示条件。");}else log(s,"确认条件后明确将纪要接入待办。");
  s.proposal=false;say(s,"这份纪要我接下。","收到，纪要由你负责。");s.note="纪要实际进入你的待办；你可以工作或重新沟通。";break;
 case "agreement":
  if(!s.proposal||!pending(s)||s.minute>=40||s.reportDelivered!==null){s.note="没有可确认的新安排。";break;}
  s.proposal=false;s.agreed=true;s.reportDue=70;s.request="accepted";s.selected="request";
  say(s,"确认接下纪要，周报五点二十前。","好，就按这个安排，我已经调整周报期限。");s.note="纪要由你负责，周报截止改为17:20。";log(s,"双方明确确认新约定；原安排保留在记录中。");break;
 case "return":
  if(s.selected!=="request"||!pending(s)){s.note="退回架仅用于当前未处理的临时材料。";break;}
  if(s.request==="pending"){s.request="declined";say(s,"我现在不能接这项。","好，那我另外安排。");log(s,"明确没有接受新请求。");}
  else{s.request="returned";say(s,"目前我无法保证这项，纪要需要交回。","好，我接回去安排。");log(s,"主管明示接回已承担的纪要；不假设已完成。");}
  s.proposal=false;s.managerVisit=false;s.note="你的原周报仍是你的责任。";break;
 case "workstation":
  if(s.selected==="report"){
   if(s.reportDelivered!==null){s.note="周报已经交付。";break;}
   const reportDue=s.reportDue;s.reportDelivered=s.minute+35;s.proposal=false;ticking("周报",35);
   s.note="周报 "+time(s.reportDelivered)+" 交付"+(s.reportDelivered>reportDue?"，迟于确认期限。":"，在确认期限内。");
  }else if(s.selected==="request"){
   if(s.request!=="accepted"){s.note=s.request==="pending"?"你还没有接下这份请求；查看材料并不意味着承诺。":"这份材料已经不需要你处理。";break;}
   s.requestDelivered=s.minute+30;s.request="delivered";s.proposal=false;ticking("纪要",30);s.note="纪要 "+time(s.requestDelivered)+" 交付"+(s.requestDelivered>50?"，迟于17:00。":"，在期限内。");
   s.npc=s.requestDelivered>50?"纪要收到了，但已经超过五点的安排。":"纪要收到了，谢谢。";
  }else{s.note="先挑一份属于你的工作材料，才能坐下处理。";}
  break;
 case "door":{
  const unfinished=s.reportDelivered===null||s.request==="accepted";
  if(unfinished&&!s.leaveWarning){s.leaveWarning=true;s.note="你仍有未交付的已承担任务。再次点击出口将带着当前状态离开，不会自动完成或解除责任。";break;}
  s.proposal=false;ticking("离开办公室",Math.max(0,60-s.minute));s.ended=true;s.managerVisit=false;s.note="今天的安排已经结束；实际责任及交付时间见记录。";log(s,"离开办公室，按20分钟通勤估计到达时间。");break;
 }}
 function ticking(label:string,minutes:number){tick(s,minutes);log(s,label+"完成行动；虚构时间推进 "+minutes+" 分钟。");}
 s.revision++;return s;
}
type Command={command_id:string;expected_revision:number;target:SandboxTarget};
export function createSocialSandbox(){
 type Session={state:State;expires:number;commands:Map<string,{fingerprint:string;view:SandboxView}>};
 const sessions=new Map<string,Session>(),ttl=60*60*1000;
 function prune(){for(const [id,s] of sessions)if(s.expires<=Date.now())sessions.delete(id);}
 function get(id:string){prune();const s=sessions.get(id);if(!s)throw Error("unknown sandbox");s.expires=Date.now()+ttl;return s;}
 return {create(){prune();if(sessions.size>=128)throw Error("sandbox session limit");const id=randomBytes(32).toString("hex"),state=start();sessions.set(id,{state,expires:Date.now()+ttl,commands:new Map()});return {id,state:sandboxView(state)};},
 read(id:string){return sandboxView(get(id).state);},remove(id:string){sessions.delete(id);},
 command(id:string,input:unknown){
  const session=get(id);
  if(!input||typeof input!=="object")throw Error("invalid command");
  const c=input as Command;if(typeof c.command_id!=="string"||!c.command_id||c.command_id.length>100||!Number.isSafeInteger(c.expected_revision)||!targets.has(c.target)||Object.keys(c).some(k=>!["target","expected_revision","command_id"].includes(k)))throw Error("invalid command");
  const f=JSON.stringify([c.expected_revision,c.target]),old=session.commands.get(c.command_id);
  if(old){if(old.fingerprint!==f)throw Error("command reused");return old.view;}
  if(c.expected_revision!==session.state.revision||session.commands.size>=200)throw Error("invalid revision or limit");
  session.state=transition(session.state,c.target);const view=sandboxView(session.state);session.commands.set(c.command_id,{fingerprint:f,view});return view;
 }};
}
