import React,{useEffect,useRef,useState} from "react";
import type {SandboxTarget,SandboxView} from "../server/social-sandbox.js";
import {WORLD,ROOMS,camera,distance,move,direction,pathTo,walkable,type Point,type Direction} from "./rpg-world.js";
import {SpriteAtlas,directionRow,walkFrame,preloadSprites} from "./rpg-sprites.js";
import "./experience-rpg.css";
import "./experience-sandbox.css";
const room=ROOMS.office;
const coords:Record<Exclude<SandboxTarget,"manager">,{display:Point;approach:Point;icon:string;name:string}>={
 report:{display:{x:309,y:390},approach:{x:382,y:386},icon:"▤",name:"我的周报"},
 request:{display:{x:632,y:327},approach:{x:555,y:358},icon:"▱",name:"临时材料"},
 inbox:{display:{x:315,y:456},approach:{x:382,y:456},icon:"▣",name:"接入待办"},
 workstation:{display:{x:318,y:519},approach:{x:382,y:517},icon:"▰",name:"工作台"},
 return:{display:{x:823,y:352},approach:{x:810,y:364},icon:"↩",name:"退回材料"},
 agreement:{display:{x:654,y:260},approach:{x:635,y:355},icon:"✎",name:"确认新安排"},
 door:{display:{x:851,y:554},approach:{x:825,y:570},icon:"↗",name:"出口"},
};
type PointPose={position:Point;facing:Direction;frame:number;moving:boolean};
const keyVectors:Record<string,Point>={w:{x:0,y:-1},a:{x:-1,y:0},s:{x:0,y:1},d:{x:1,y:0},arrowup:{x:0,y:-1},arrowdown:{x:0,y:1},arrowleft:{x:-1,y:0},arrowright:{x:1,y:0}};
async function api(path:string,body?:unknown,method?:string):Promise<SandboxView>{
 const r=await fetch("/api/sandbox/"+path,body===undefined?{method:method??"GET"}:{method:method??"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
 if(!r.ok)throw Object.assign(Error((await r.json().catch(()=>({}))).error??"连接失败"),{status:r.status});
 return r.json();
}
export function SandboxExperience({art}:{art:Record<string,string>}){
 const [state,setState]=useState<SandboxView>(),[busy,setBusy]=useState(false),[error,setError]=useState(""),[removed,setRemoved]=useState(false),[generation,setGeneration]=useState(0);
 const pending=useRef(false);
 useEffect(()=>{api("state").catch(e=>e.status===400?api("session",{}):Promise.reject(e)).then(setState).catch(e=>setError(String(e.message??e)));},[]);
 async function interact(target:SandboxTarget){
  if(!state||pending.current||state.ended)return;
  pending.current=true;setBusy(true);setError("");
  try{setState(await api("command",{target,expected_revision:state.revision,command_id:crypto.randomUUID()}));}
  catch(e){setError(e instanceof Error?e.message:"动作失败");try{setState(await api("state"));}catch{/* remain */}}
  finally{pending.current=false;setBusy(false);}
 }
 async function reset(){
  if(pending.current)return;pending.current=true;setBusy(true);setError("");
  try{setState(await api("session",{}));setRemoved(false);setGeneration(n=>n+1);}catch(e){setError(String(e));}finally{pending.current=false;setBusy(false);}
 }
 async function remove(){
  if(pending.current)return;pending.current=true;setBusy(true);
  try{await api("session",undefined,"DELETE");setRemoved(true);setState(undefined);}catch(e){setError(String(e));}finally{pending.current=false;setBusy(false);}
 }
 if(!state||removed)return <main className="sb-loading"><h1>社会护盾 · 社交沙盘</h1><p>{removed?"本次临时记录已删除。":error||"正在载入办公室…"}</p>{removed&&<button onClick={reset} disabled={busy}>重新进入</button>}{error&&<button onClick={()=>location.reload()}>重试</button>}</main>;
 return <SandboxRoom key={generation} state={state} busy={busy} error={error} art={art} interact={interact} reset={reset} remove={remove}/>;
}
function SandboxRoom({state,busy,error,art,interact,reset,remove}:{state:SandboxView;busy:boolean;error:string;art:Record<string,string>;interact:(target:SandboxTarget)=>Promise<void>;reset:()=>Promise<void>;remove:()=>Promise<void>}){
 const pos=useRef<Point>(room.spawn),face=useRef<Direction>("north"),route=useRef<Point[]>([]),intent=useRef<SandboxTarget|null>(null),keys=useRef(new Set<string>()),walked=useRef(0),moving=useRef(false);
 const [pose,setPose]=useState<PointPose>({position:room.spawn,facing:"north",frame:0,moving:false}),[size,setSize]=useState({width:1000,height:625}),[ready,setReady]=useState(false),[assetError,setAssetError]=useState(false),[target,setTarget]=useState<SandboxTarget|null>(null),[working,setWorking]=useState(false),[npcFrame,setNpcFrame]=useState(0),[showLog,setShowLog]=useState(false),[showMap,setShowMap]=useState(false),[pause,setPause]=useState(false),[confirmDelete,setConfirmDelete]=useState(false),[notice,setNotice]=useState("");
 const [speech,setSpeech]=useState(true),[goalOpen,setGoalOpen]=useState(false);
 const stage=useRef<HTMLDivElement>(null),world=useRef<HTMLDivElement>(null),map=useRef<HTMLImageElement>(null),workTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 const interactRef=useRef(interact);interactRef.current=interact;
 const stateRef=useRef(state);stateRef.current=state;
 const [actor,setActor]=useState<Point>(room.npc),actorRef=useRef(actor);actorRef.current=actor;
 const allowed=ready&&!state.ended&&!busy&&!working&&!pause&&!showLog&&!showMap&&!goalOpen;
 const allowedRef=useRef(allowed);allowedRef.current=allowed;
 const small=size.width<680;
 // Free exploration tracks the player, not a fixed conversational camera.
 const baseView=camera(size.width,size.height,pose.position,small);
 const mobileScale=Math.max(.48,size.width/560),mobileWidth=WORLD.width*mobileScale,mobileHeight=WORLD.height*mobileScale;
 const view=small?{scale:mobileScale,left:Math.max(size.width-mobileWidth,Math.min(0,size.width/2-(pose.position.x+30)*mobileScale)),top:Math.max(0,(size.height-mobileHeight)/2)}:baseView;
 const activeTarget=useRef(false),mapDestination=useRef<SandboxTarget|null>(null);
 const stop=()=>{route.current=[];keys.current.clear();intent.current=null;setTarget(null);};
 function arrive(id:SandboxTarget){
  if(activeTarget.current||!allowedRef.current)return;activeTarget.current=true;route.current=[];intent.current=null;setTarget(null);
  const subject=id==="manager"?actorRef.current:coords[id].display;face.current=direction(subject.x-pos.current.x,subject.y-pos.current.y,face.current);setPose({position:pos.current,facing:face.current,frame:0,moving:false});
  const current=stateRef.current;
  const canWork=id==="workstation"&&(current.selected==="report"&&current.reportResult==="未交付"||current.selected==="request"&&current.request==="accepted");
  const perform=()=>{setWorking(false);setSpeech(true);interactRef.current(id).finally(()=>{activeTarget.current=false;});};
  if(canWork){setWorking(true);workTimer.current=setTimeout(perform,650);}else perform();
 }
 function go(id:SandboxTarget,interactOnArrival=true){
  if(!allowedRef.current||activeTarget.current)return;
  let approach=id==="manager"?(state.managerVisit?{x:495,y:465}:{x:770,y:352}):coords[id].approach;
  if(id==="request"&&state.request==="accepted")approach={x:505,y:429};
  if(id==="request"&&["returned","declined","reassigned","delivered"].includes(state.request))approach={x:810,y:364};
  const way=pathTo(pos.current,approach,room);
  if(distance(pos.current,approach)<20){stop();if(interactOnArrival)arrive(id);return;}
  if(!way){setNotice("这条路被挡住了，试着走到空旷地面。");return;}
  stop();intent.current=interactOnArrival?id:null;route.current=way;setTarget(interactOnArrival?id:null);setNotice("");setSpeech(false);setShowMap(false);
 }
 function directGo(id:SandboxTarget){mapDestination.current=id;setShowMap(false);/* navigation changes no request, time or topic */}
 useEffect(()=>{let active=true;Promise.all([preloadSprites(),map.current?.decode()]).then(()=>{if(active)setReady(true);}).catch(()=>{if(active)setAssetError(true);});return()=>{active=false;clearTimeout(workTimer.current);};},[]);
 useEffect(()=>{const observer=new ResizeObserver(()=>{if(stage.current)setSize({width:stage.current.clientWidth,height:stage.current.clientHeight});});if(stage.current)observer.observe(stage.current);return()=>observer.disconnect();},[]);
 useEffect(()=>{
  const target=state.managerVisit?{x:456,y:444}:room.npc;
  if(distance(actorRef.current,target)<10)return;
  if(matchMedia("(prefers-reduced-motion: reduce)").matches){setActor(target);return;}
  const route=state.managerVisit?[{x:770,y:359},{x:535,y:359},target]:[{x:535,y:359},{x:770,y:359},target];
  let i=0;setActor(route[i]);const timer=setInterval(()=>{i++;if(i<route.length)setActor(route[i]);else clearInterval(timer);},410);
  return()=>clearInterval(timer);
 },[state.managerVisit]);
 useEffect(()=>{setNpcFrame(state.npc?2:0);if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;let i=0;const frames=state.npc?[2,3,2,1]:[0,1,3,0];const timer=setInterval(()=>{if(!document.hidden&&!pause)setNpcFrame(frames[++i%frames.length]);},1000);return()=>clearInterval(timer);},[state.revision,pause]);
 useEffect(()=>{if(state.npc||state.player){setSpeech(true);const timer=setTimeout(()=>setSpeech(false),9000);return()=>clearTimeout(timer);}},[state.revision]);
 useEffect(()=>{if(!allowed)stop();else if(mapDestination.current){const id=mapDestination.current;mapDestination.current=null;go(id,false);}},[allowed]);
 useEffect(()=>{
  const down=(e:KeyboardEvent)=>{const k=e.key.toLowerCase();if(!allowedRef.current||e.altKey||e.metaKey||e.ctrlKey||!keyVectors[k]||/INPUT|TEXTAREA|BUTTON/.test((e.target as HTMLElement)?.tagName??""))return;e.preventDefault();route.current=[];intent.current=null;setTarget(null);keys.current.add(k);setSpeech(false);};
  const up=(e:KeyboardEvent)=>keys.current.delete(e.key.toLowerCase()),blur=()=>stop();
  window.addEventListener("keydown",down);window.addEventListener("keyup",up);window.addEventListener("blur",blur);
  let frame=0,last=performance.now();function tick(now:number){const dt=Math.min(.08,(now-last)/1000);last=now;const before=pos.current;let delta={x:0,y:0};
   if(allowedRef.current){
    for(const k of keys.current){delta.x+=keyVectors[k].x;delta.y+=keyVectors[k].y;}
    if(delta.x||delta.y){const length=Math.hypot(delta.x,delta.y);delta={x:delta.x/length*260*dt,y:delta.y/length*260*dt};}
    else if(route.current.length){const t=route.current[0],d=distance(before,t),step=285*dt;if(d<=step){delta={x:t.x-before.x,y:t.y-before.y};route.current.shift();}else if(d>0)delta={x:(t.x-before.x)/d*step,y:(t.y-before.y)/d*step};}
    if(delta.x||delta.y){face.current=direction(delta.x,delta.y,face.current);pos.current=move(before,delta,room);}
    if(intent.current&&!route.current.length){const id=intent.current;intent.current=null;arrive(id);}
   }
   const traveled=distance(before,pos.current),m=traveled>.05&&allowedRef.current;
   if(m){walked.current+=traveled;setPose({position:pos.current,facing:face.current,frame:walkFrame(walked.current),moving:true});}
   else if(moving.current){walked.current=0;setPose({position:pos.current,facing:face.current,frame:0,moving:false});}
   moving.current=m;frame=requestAnimationFrame(tick);
  }frame=requestAnimationFrame(tick);return()=>{cancelAnimationFrame(frame);window.removeEventListener("keydown",down);window.removeEventListener("keyup",up);window.removeEventListener("blur",blur);};
 },[]);
 function ground(e:React.PointerEvent){if(!allowed||!world.current||e.target!==world.current)return;const rect=world.current.getBoundingClientRect(),p={x:(e.clientX-rect.left)/rect.width*WORLD.width,y:(e.clientY-rect.top)/rect.height*WORLD.height};const path=pathTo(pos.current,p,room);if(path){stop();route.current=path;setSpeech(false);setNotice("");}else setNotice("这里不是可行走的地面。");}
 const requestPoint=state.request==="accepted"?{x:445,y:420}:["returned","declined","reassigned","delivered"].includes(state.request)?{x:820,y:285}:coords.request.display;
 const items=(Object.entries(coords) as [Exclude<SandboxTarget,"manager">,typeof coords.report][]).filter(([id])=>id!=="agreement"||state.proposal).filter(([id])=>id!=="return"||state.selected==="request"&&["pending","accepted"].includes(state.request)).filter(([id])=>id!=="inbox"||state.selected==="request"&&state.request==="pending");
 function display(id:Exclude<SandboxTarget,"manager">){return id==="request"?requestPoint:coords[id].display;}
 function name(id:Exclude<SandboxTarget,"manager">){if(id==="request")return state.request==="accepted"?"我的纪要":state.request==="delivered"?"纪要已交付":["declined","returned","reassigned"].includes(state.request)?"主管安排":state.known?"会议纪要":"临时材料";if(id==="workstation")return state.selected==="report"?"处理周报":state.selected==="request"&&state.request==="accepted"?"处理纪要":"工作台";if(id==="return")return state.request==="accepted"?"交还纪要":"明确不接";if(id==="door")return state.leaveWarning?"确认离开":"出口";if(id==="agreement")return "确认接纪要 / 周报17:20";return coords[id].name;}
 const clamp=(x:number,min:number,max:number)=>Math.max(min,Math.min(max,x));
 const actorX=view.left+actor.x*view.scale,actorY=view.top+(actor.y-132)*view.scale,playerX=view.left+pose.position.x*view.scale,playerY=view.top+pose.position.y*view.scale;
 const nw=Math.min(300,size.width-28),pw=Math.min(260,size.width-28),npcLeft=clamp(actorX-nw*.7,14,size.width-nw-14),npcTop=clamp(actorY-75,small?110:12,size.height-128),playerLeft=clamp(playerX-pw*.5,14,size.width-pw-14),playerTop=clamp(playerY+15,100,size.height-145);
 const onMapShow=()=>{stop();setShowMap(!showMap);setShowLog(false);setGoalOpen(false);};
 return <main className="sb-shell rpg-shell" data-ended={state.ended} data-revision={state.revision}>
  <header className="sb-top"><div><small>社会护盾 · 社交沙盘</small><strong>下班前的办公室</strong></div><div className="sb-time"><b>{state.clock}</b><small>17:30 晚约</small></div><div className="sb-controls"><button disabled={state.ended} onClick={onMapShow} aria-label="地图">地图</button><button onClick={()=>{stop();setShowLog(!showLog);setShowMap(false);setGoalOpen(false);}} aria-label="事件记录">记录</button><button onClick={()=>{stop();setPause(!pause);}} aria-label="暂停">Ⅱ</button></div></header>
  <section className="sb-stage" ref={stage} data-ready={ready} aria-label="可探索办公室">
   {small&&<img className="sb-mobile-backdrop" src={art[room.map]} alt="" draggable={false}/>}
   <div className="rpg-world sb-world" ref={world} style={{width:WORLD.width,height:WORLD.height,transform:"translate("+view.left+"px,"+view.top+"px) scale("+view.scale+")"}} onPointerDown={ground}>
    <img className="rpg-map" ref={map} src={art[room.map]} alt="" draggable={false}/>
    <button className="rpg-npc sb-npc" data-object="manager" aria-label="陈岚" disabled={!allowed} style={{left:actor.x,top:actor.y,zIndex:Math.round(actor.y)}} onPointerDown={e=>e.stopPropagation()} onClick={()=>go("manager")}>
     <SpriteAtlas kind="office" row={Math.floor(npcFrame/2)} col={npcFrame%2} label="陈岚" onFailure={()=>setAssetError(true)}/><span>陈岚{state.managerVisit?" · 来确认进度":""}</span>
    </button>
    <div className={"rpg-player"+(pose.moving?" moving":"")} style={{left:pose.position.x,top:pose.position.y,zIndex:Math.round(pose.position.y)}} data-moving={pose.moving} data-direction={pose.facing}>
     <SpriteAtlas kind="player" row={directionRow[pose.facing]} col={pose.frame} onFailure={()=>setAssetError(true)}/><span>你</span>
     {state.selected&&<i className="sb-held" aria-label={state.selected==="report"?"手中周报主题":"手中材料主题"}>▤</i>}
    </div>
    {items.map(([id,c])=>{const point=display(id),selected=state.selected===id;return <button key={id} data-object={id} className={"sb-object "+(selected?" selected ":"")+(target===id?" target ":"")+(id==="agreement"?" offer":"")} style={{left:point.x,top:point.y,zIndex:600}} aria-label={name(id)} aria-pressed={id==="report"||id==="request"?selected:undefined} disabled={!allowed} onPointerDown={e=>e.stopPropagation()} onClick={()=>go(id)}><i aria-hidden="true">{c.icon}</i><span>{name(id)}</span></button>})}
   </div>
   <div className="sb-goal"><small>你的安排</small><b>周报 · 35分钟 / {state.reportDue} 前</b><span data-testid="report-state">{state.reportResult}</span><span data-testid="request-state">临时材料 · {state.requestResult}</span>{state.requestFacts&&<span>{state.requestFacts.duration} / {state.requestFacts.deadline} 前</span>}</div>
   {speech&&state.npc&&!state.ended&&<div className="sb-speech npc" style={{left:npcLeft,top:npcTop,width:nw,"--tail":clamp(actorX-npcLeft-7,12,nw-24)+"px"} as React.CSSProperties} aria-live="polite"><small>陈岚{actorX<0||actorX>size.width?" · 远处":""}</small><p>{state.npc}</p></div>}
   {speech&&state.player&&!state.ended&&<div className="sb-speech player" style={{left:playerLeft,top:playerTop,width:pw,"--tail":clamp(playerX-playerLeft-7,12,pw-24)+"px"} as React.CSSProperties}><small>你</small><p>{state.player}</p></div>}
   {working&&<div className="sb-working" style={{left:clamp(playerX-52,8,size.width-116),top:clamp(playerY-50,8,size.height-60)}}>处理中…<i/></div>}
   <div className="sb-status" aria-live="polite"><span className="sb-held-label">{state.selected==="report"?"▤ 当前：周报":state.selected==="request"?"▱ 当前：临时材料":"空着手 · 点击文件选中"}</span><p>{error||notice||(target?"正在前往场景中的目标…":state.note)}</p></div>
   {!ready&&<div className="sb-overlay"> {assetError?"美术载入失败":"载入场景…"}{assetError&&<button onClick={()=>location.reload()}>重试</button>}</div>}
   {showMap&&<div className="sb-map-panel"><div><b>办公室地图</b><button onClick={()=>setShowMap(false)}>关闭</button></div><div className="sb-mini-map" aria-label="场景位置地图"><img alt="" src={art[room.map]}/>{([{id:"report",p:{x:315,y:455},label:"工作区"},{id:"request",p:requestPoint,label:"材料位置"},{id:"manager",p:actor,label:"主管"},{id:"door",p:{x:850,y:554},label:"出口"}] as {id:SandboxTarget;p:Point;label:string}[]).map(z=><button key={z.id} data-map-target={z.id} style={{left:z.p.x/WORLD.width*100+"%",top:z.p.y/WORLD.height*100+"%"}} aria-label={"前往"+z.label} onClick={()=>directGo(z.id)}>{z.label}</button>)}<i className="mini-you" style={{left:pose.position.x/WORLD.width*100+"%",top:pose.position.y/WORLD.height*100+"%"}}>你</i></div><p>点地图上的地点，角色会走过去；抵达后点击场景中的物件互动。</p></div>}
   {showLog&&<section className="sb-panel"><button className="sb-close" onClick={()=>setShowLog(false)}>关闭</button><h2>事件记录</h2>{state.records.map((line,i)=><p key={i}>{line}</p>)}</section>}
   {pause&&<section className="sb-panel"><h2>暂停体验</h2><p>暂停不消耗虚构时间，不代表答应或拒绝任何请求。</p><button onClick={()=>setPause(false)}>继续</button><button onClick={()=>setConfirmDelete(true)}>删除本次记录</button>{confirmDelete&&<><p>只删除本次临时沙盘记录。</p><button onClick={remove}>确认删除</button></>}</section>}
   {state.ended&&state.outcome&&!showLog&&!pause&&<section className="sb-ending"><small>当天事件结束</small><h2>你的真实安排</h2><div><b>周报</b><span>{state.outcome.report}</span></div><div><b>临时材料</b><span>{state.outcome.request}</span></div><div><b>离开办公室</b><span>{state.outcome.departure}</span></div><div><b>预计赴约</b><span>{state.outcome.arrival}</span></div><p>这是实际发生的剧情，不是能力评分。想试另一种安排，可以重新进入。</p><button onClick={reset} disabled={busy}>重新进入办公室</button><button onClick={()=>setShowLog(true)}>回看事件</button></section>}
  </section>
  <footer className="sb-foot"><span>点地面移动 · 点场景中的物品或人物交互</span><span>虚构时间仅随实际工作推进</span></footer>
 </main>;
}
