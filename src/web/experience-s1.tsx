import React,{useEffect,useRef,useState} from "react";
import type {SliceView,SliceCommand} from "../server/s1-slice.js";
import {WORLD,ROOMS,camera,distance,move,direction,pathTo,walkable,type Point,type Direction} from "./rpg-world.js";
import {SpriteAtlas,directionRow,walkFrame,preloadSprites} from "./rpg-sprites.js";
import "./experience-rpg.css";
import "./experience-s1.css";
type Pose={position:Point;direction:Direction;frame:number;moving:boolean};
const keys:Record<string,Point>={w:{x:0,y:-1},a:{x:-1,y:0},s:{x:0,y:1},d:{x:1,y:0},arrowup:{x:0,y:-1},arrowdown:{x:0,y:1},arrowleft:{x:-1,y:0},arrowright:{x:1,y:0}};
const stateLabel={requested:"尚未承诺",accepted:"已接受",declined:"未接受",deferred:"待决定",handed_off:"已明确交回"};
const roomLabel={office:"办公室",social:"朋友约见",consumer:"服务咨询"};
function restPosition(room:typeof ROOMS.office){const p={x:room.npc.x-85,y:room.npc.y+70};return walkable(p,room)?p:room.approach;}
async function request(path:string,body?:unknown,method?:string):Promise<SliceView>{
 const r=await fetch("/api/s1/"+path,body===undefined?{method:method??"GET"}:{method:method??"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
 if(!r.ok)throw Object.assign(Error((await r.json().catch(()=>({}))).error??"连接失败"),{status:r.status});
 return r.json();
}
export function S1Experience({art}:{art:Record<string,string>}){
 const [state,setState]=useState<SliceView>(),[busy,setBusy]=useState(false),[error,setError]=useState(""),[deleted,setDeleted]=useState(false),[confirmDelete,setConfirmDelete]=useState(false);
 const pending=useRef(false);
 useEffect(()=>{request("state").catch(e=>e.status===400?request("session",{}):Promise.reject(e)).then(setState).catch(e=>setError(String(e.message??e)));},[]);
 async function command(action:SliceCommand["action"],text?:string){
  if(!state||pending.current)return false;
  pending.current=true;setBusy(true);setError("");
  try{const c={command_id:crypto.randomUUID(),expected_revision:state.revision,action,...(text===undefined?{}:{text})};setState(await request("command",c));return true;}
  catch(e){setError(e instanceof Error?e.message:"连接失败");try{setState(await request("state"));}catch{/* preserve previous view */}return false;}
  finally{pending.current=false;setBusy(false);}
 }
 async function reset(){if(pending.current)return;pending.current=true;setBusy(true);setError("");try{setState(await request("session",{}));setDeleted(false);setConfirmDelete(false);}catch(e){setError(String(e));}finally{pending.current=false;setBusy(false);}}
 async function erase(){if(!confirmDelete||pending.current)return;pending.current=true;setBusy(true);try{await request("session",undefined,"DELETE");setDeleted(true);setState(undefined);setConfirmDelete(false);}catch(e){setError(String(e));}finally{pending.current=false;setBusy(false);}}
 if(!state||deleted)return <main className="s1-loading"><h1>社会护盾 · S1</h1><p>{deleted?"本次体验记录已删除。":error||"正在进入场景…"}</p>{deleted&&<button onClick={reset} disabled={busy}>开始新体验</button>}{error&&!deleted&&<button onClick={()=>location.reload()}>重试</button>}</main>;
 return <S1Scene key={state.scene+":"+state.attempt} state={state} busy={busy} error={error} art={art} command={command} reset={reset} erase={erase} confirmDelete={confirmDelete} setConfirmDelete={setConfirmDelete}/>;
}
function S1Scene({state,busy,error,art,command,reset,erase,confirmDelete,setConfirmDelete}:{state:SliceView;busy:boolean;error:string;art:Record<string,string>;command:(a:SliceCommand["action"],text?:string)=>Promise<boolean>;reset:()=>void;erase:()=>void;confirmDelete:boolean;setConfirmDelete:(v:boolean)=>void}){
 const room=ROOMS[state.scene],initial=restPosition(room),pos=useRef(initial),facing=useRef<Direction>("east"),route=useRef<Point[]>([]),pressed=useRef(new Set<string>()),walked=useRef(0),moving=useRef(false),autoTalk=useRef(false);
 const [pose,setPose]=useState<Pose>({position:initial,direction:"east",frame:0,moving:false}),[talk,setTalk]=useState(true),[more,setMore]=useState(false),[details,setDetails]=useState(false),[menu,setMenu]=useState(false),[sample,setSample]=useState(false),[text,setText]=useState(""),[compose,setCompose]=useState(false),[npcFrame,setNpcFrame]=useState(2),[ready,setReady]=useState(false),[assetError,setAssetError]=useState(false);
 const [size,setSize]=useState({width:1000,height:625});
 const stage=useRef<HTMLDivElement>(null),world=useRef<HTMLDivElement>(null),map=useRef<HTMLImageElement>(null);
 const active=state.phase==="event"||state.phase==="offer",canWalk=active&&!busy&&!menu&&!sample&&!details&&ready;
 const allow=useRef(canWalk);allow.current=canWalk;
 const mobile=size.width<680,view=camera(size.width,size.height,pose.position,mobile,talk?room.npc:undefined);
 const departed=state.phase==="debrief"&&state.effect==="returned";
 const actorPosition=departed?{x:room.npc.x+(state.scene==="consumer"?-40:40),y:room.npc.y+12}:room.npc;
 const actorX=view.left+actorPosition.x*view.scale,actorY=view.top+(actorPosition.y-135)*view.scale;
 const playerX=view.left+pose.position.x*view.scale,playerY=view.top+(pose.position.y-118)*view.scale;
 const stop=()=>{route.current=[];pressed.current.clear();autoTalk.current=false;};
 function approach(){
  setDetails(false);if(!active||busy)return;
  const target=restPosition(room),path=pathTo(pos.current,target,room);
  if(distance(pos.current,target)<12||!path){stop();setTalk(true);return;}
  stop();route.current=path;autoTalk.current=true;setTalk(false);
 }
 useEffect(()=>{let live=true;Promise.all([preloadSprites(),map.current?.decode()]).then(()=>{if(live)setReady(true);}).catch(()=>{if(live)setAssetError(true);});return()=>{live=false;};},[]);
 useEffect(()=>{const observer=new ResizeObserver(()=>{if(stage.current)setSize({width:stage.current.clientWidth,height:stage.current.clientHeight});});if(stage.current)observer.observe(stage.current);return()=>observer.disconnect();},[]);
 useEffect(()=>{setNpcFrame(talk?2:0);if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;let i=0;const frames=talk?[2,3,2,1]:[0,1,3,0];const timer=setInterval(()=>{if(!document.hidden)setNpcFrame(frames[++i%frames.length]);},1100);return()=>clearInterval(timer);},[talk,state.revision]);
 useEffect(()=>{if(!active){stop();setTalk(true);setMore(false);setDetails(false);setMenu(false);setSample(false);}},[active]);
 useEffect(()=>{if(!canWalk)stop();},[canWalk]);
 useEffect(()=>{
  const down=(e:KeyboardEvent)=>{const k=e.key.toLowerCase();if(!allow.current||e.altKey||e.metaKey||e.ctrlKey||!keys[k]||/INPUT|TEXTAREA|BUTTON/.test((e.target as HTMLElement)?.tagName??""))return;e.preventDefault();route.current=[];autoTalk.current=false;pressed.current.add(k);setTalk(false);};
  const up=(e:KeyboardEvent)=>pressed.current.delete(e.key.toLowerCase()),blur=()=>stop();
  window.addEventListener("keydown",down);window.addEventListener("keyup",up);window.addEventListener("blur",blur);
  let frame=0,last=performance.now();function tick(now:number){
   const dt=Math.min(.08,(now-last)/1000);last=now;const before=pos.current;let delta={x:0,y:0};
   if(allow.current){
    for(const k of pressed.current){delta.x+=keys[k].x;delta.y+=keys[k].y;}
    if(delta.x||delta.y){const length=Math.hypot(delta.x,delta.y);delta={x:delta.x/length*210*dt,y:delta.y/length*210*dt};}
    else if(route.current.length){const target=route.current[0],d=distance(before,target),step=210*dt;if(d<=step){delta={x:target.x-before.x,y:target.y-before.y};route.current.shift();}else if(d>0)delta={x:(target.x-before.x)/d*step,y:(target.y-before.y)/d*step};}
    if(delta.x||delta.y){facing.current=direction(delta.x,delta.y,facing.current);pos.current=move(before,delta,room);}
    if(autoTalk.current&&!route.current.length){autoTalk.current=false;setTalk(true);facing.current=direction(room.npc.x-pos.current.x,room.npc.y-pos.current.y,facing.current);}
   }
   const d=distance(before,pos.current),m=d>.05&&allow.current;
   if(m){walked.current+=d;setPose({position:pos.current,direction:facing.current,frame:walkFrame(walked.current),moving:true});}
   else if(moving.current){walked.current=0;setPose({position:pos.current,direction:facing.current,frame:0,moving:false});}
   moving.current=m;frame=requestAnimationFrame(tick);
  }frame=requestAnimationFrame(tick);return()=>{cancelAnimationFrame(frame);window.removeEventListener("keydown",down);window.removeEventListener("keyup",up);window.removeEventListener("blur",blur);};
 },[]);
 function ground(e:React.PointerEvent){if(!canWalk||!world.current||e.target!==world.current)return;const rect=world.current.getBoundingClientRect(),p={x:(e.clientX-rect.left)/rect.width*WORLD.width,y:(e.clientY-rect.top)/rect.height*WORLD.height};const path=pathTo(pos.current,p,room);if(path){stop();route.current=path;setTalk(false);setMore(false);}}
 async function act(id:SliceCommand["action"]){setMore(false);setDetails(false);setMenu(false);if(id==="sample"){setSample(true);return;}if(id==="pause")setTalk(false);else setTalk(true);await command(id);}
 const choices=state.choices.filter(x=>!["pause","skip","help","sample"].includes(x.id));
 // Show a few neutral action alternatives; keep both accept and decline directly available when pending.
 const wanted=state.phase==="event"&&state.status==="requested"?["accept",choices.find(x=>x.id==="negotiate")?.id??choices.find(x=>x.id.startsWith("ask_"))?.id,"defer","decline"]:choices.slice(0,4).map(c=>c.id);
 const primary=choices.filter(c=>wanted.includes(c.id)),secondary=choices.filter(c=>!wanted.includes(c.id));
 const has=(id:SliceCommand["action"])=>state.choices.some(c=>c.id===id);
 const folderX=state.status==="accepted"?pose.position.x+57:actorPosition.x+36,folderY=state.status==="accepted"?pose.position.y-42:actorPosition.y-22;
 const label=state.scene==="office"?"01 · 工作请求":state.scene==="social"?"02 · 周末约见":"03 · 服务咨询";
 const speechWidth=Math.min(310,size.width-32),clamp=(x:number,min:number,max:number)=>Math.max(min,Math.min(max,x));
 const playerWidth=Math.min(270,speechWidth);
 const npcLeft=mobile?clamp(actorX-speechWidth*.72,12,size.width-speechWidth-12):clamp(actorX+24,16,size.width-speechWidth-16),npcTop=mobile?clamp(actorY-86,12,size.height*.24):clamp(actorY-85,16,size.height*.45);
 const playerLeft=mobile?clamp(playerX-playerWidth*.48,12,size.width-playerWidth-12):clamp(playerX-playerWidth-26,16,size.width-playerWidth-16);
 const playerFoot=view.top+pose.position.y*view.scale;
 const playerTop=mobile?clamp(playerFoot+14,Math.min(size.height-170,npcTop+104),Math.max(10,size.height-174)):clamp(playerY-55,20,size.height-160);
 return <main className="s1-shell rpg-shell" data-phase={state.phase} data-scene={state.scene}>
  <header className="s1-top"><div><small>社会护盾 · 体验切片</small><strong>{label}</strong></div><div className="s1-topright">{state.clock&&<span className="s1-clock">{state.clock}</span>}<button aria-label="查看事件记录" onClick={()=>{setDetails(!details);setMenu(false);}}>记录</button><button aria-label="暂停与退出菜单" onClick={()=>{setMenu(!menu);setDetails(false);}}>⋯</button></div></header>
  <div className="s1-stage" ref={stage} data-ready={ready} aria-label="场景地图">
   <div className="rpg-world s1-world" ref={world} style={{width:WORLD.width,height:WORLD.height,transform:"translate("+view.left+"px,"+view.top+"px) scale("+view.scale+")"}} onPointerDown={ground}>
    <img ref={map} className="rpg-map" src={art[room.map]} alt="" draggable={false}/>
    <button className={"rpg-npc s1-actor"+(departed?" departing":"")} aria-label={"与"+state.actor+"交谈"} onPointerDown={e=>e.stopPropagation()} onClick={approach} style={{left:actorPosition.x,top:actorPosition.y,zIndex:Math.round(actorPosition.y)}} disabled={!active||busy}>
     <SpriteAtlas kind={room.id} row={Math.floor(npcFrame/2)} col={npcFrame%2} label={state.actor} onFailure={()=>setAssetError(true)}/><span>{state.actor}</span>
    </button>
    <div className={"rpg-player"+(pose.moving?" moving":"")} style={{left:pose.position.x,top:pose.position.y,zIndex:Math.round(pose.position.y)}} data-moving={pose.moving} data-direction={pose.direction}>
      <SpriteAtlas kind="player" row={directionRow[pose.direction]} col={pose.frame} onFailure={()=>setAssetError(true)}/><span>你</span>
    </div>
    {state.scene==="office"&&state.effect!=="none"&&<div className={"s1-prop "+state.effect} aria-label="纪要材料位置" style={{left:folderX,top:folderY,zIndex:Math.round(folderY)+120}}><i/>{state.effect==="worked"?"已交付":state.status==="accepted"?"你的材料":"主管安排"}</div>}
    {state.scene!=="office"&&state.effect!=="none"&&<div className="s1-prop" style={{left:pos.current.x+54,top:pos.current.y-45,zIndex:Math.round(pos.current.y)+120}}><i/>{state.status==="accepted"?"已确认":"未承诺"}</div>}
   </div>
   <div className="s1-goal"><small>当前安排</small><b>{state.scene==="office"?"周报 · 35分钟 / "+state.task?.due+"前":state.scene==="social"?"你的周末安排":"自主决定是否购买"}</b><span data-status={state.status}>{state.request} · {stateLabel[state.status]}</span>{state.task&&state.effect!=="none"&&<span data-testid="task-change">{state.task.minutes} / 周报 {state.task.report}</span>}{state.known.length>0&&state.effect==="none"&&<span className="s1-known">{state.known.map(k=>k.text).join(" · ")}</span>}</div>
   {talk&&state.phase!=="complete"&&state.phase!=="paused"&&<><div className="s1-speech npc" style={{left:npcLeft,top:npcTop,width:speechWidth,"--s1-tail":clamp(actorX-npcLeft-7,12,speechWidth-26)+"px"} as React.CSSProperties} aria-live="polite"><small>{state.actor}</small><p>{state.npc}</p></div>{state.player&&<div className="s1-speech you" style={{left:playerLeft,top:playerTop,width:playerWidth,"--s1-tail":clamp(playerX-playerLeft-7,12,playerWidth-26)+"px"} as React.CSSProperties}><small>你</small><p>{state.player}</p></div>}</>}
   {!talk&&active&&<button className="s1-approach" onClick={approach} disabled={busy}>和{state.actor.split(" · ")[0]}交谈</button>}
   {!ready&&<div className="s1-overlay-notice">{assetError?"美术载入失败，":"载入场景…"}{assetError&&<button onClick={()=>location.reload()}>重新载入</button>}</div>}
   {details&&<section className="s1-record" aria-label="已知记录"><button className="s1-close" onClick={()=>setDetails(false)}>关闭</button><h3>当前安排</h3><p>{state.goal}</p>{state.known.length>0&&<><h3>已确认的信息</h3><ul>{state.known.map(k=><li key={k.key}>{k.text}</li>)}</ul></>}<p>{stateLabel[state.status]}</p></section>}
   {menu&&<section className="s1-record s1-menu" aria-label="体验菜单"><button className="s1-close" onClick={()=>setMenu(false)}>关闭</button><h3>体验菜单</h3>{has("pause")&&<button onClick={()=>act("pause")}>暂停体验</button>}{has("skip")&&<button onClick={()=>act("skip")}>跳过当前事件</button>}<p>虚构体验，记录仅保存在本次临时会话，不影响七天训练。</p><button onClick={()=>setConfirmDelete(true)}>删除本次体验</button>{confirmDelete&&<><p>删除后不可恢复。</p><button onClick={erase}>确认删除</button><button onClick={()=>setConfirmDelete(false)}>取消</button></>}</section>}
  </div>
  <section className="s1-bottom" aria-label="事件行动" aria-busy={busy}>
   {error&&<p role="alert" className="s1-error">{error}</p>}
   {state.phase==="complete"?<div className="s1-end"><h2>这一次，你有了更多选择</h2><p>以下是本次体验留下的行动记录，不是能力评分。</p><div className="s1-history">{state.history?.map(h=><article key={h.scene+":"+h.number}><b>{roomLabel[h.scene]}{h.number>1?" · 重练":""}</b><span>{h.skipped?"已跳过":stateLabel[h.status]}{h.hinted?" · 使用过提示":""}</span><p>{h.outcome}</p>{h.scene==="consumer"&&<small>{h.expressionSample?"自组表达样本（未评分）：「"+h.expressionText+"」":"暂无独立表达样本"}</small>}</article>)}</div><div className="s1-choices"><button onClick={reset} disabled={busy}>重新开始体验</button><button onClick={()=>setMenu(true)}>管理本次记录</button></div></div>:
    state.phase==="paused"?<div className="s1-end"><h2>先休息一会儿</h2><p>暂停不会替你作出任何决定。</p><button onClick={()=>act("resume")} disabled={busy}>继续体验</button></div>:
    state.phase==="debrief"?<div className="s1-consequence"><div className="s1-outcome"><small>事情的结果</small><p>{state.outcome}</p></div><div className="s1-reflection"><small>回看这一刻</small><p>{state.feedback}</p></div><div className="s1-choices">{primary.map(c=><button key={c.id} data-action={c.id} onClick={()=>act(c.id)} disabled={busy}>{c.label}</button>)}</div></div>:
    sample?<div className="s1-sample"><label htmlFor="s1-text">如果你想，用自己的一句话表达打算（可跳过）</label><textarea id="s1-text" maxLength={240} value={text} placeholder="只写虚构情境中的回应，不输入真实身份或隐私" onCompositionStart={()=>setCompose(true)} onCompositionEnd={()=>setCompose(false)} onChange={e=>setText(e.target.value)}/><div className="s1-choices"><button disabled={busy||compose||!text.trim()} onClick={async()=>{if(await command("sample",text)){setSample(false);setText("");}}}>保存这句话</button><button onClick={()=>{setSample(false);setText("");}}>不输入</button></div><small>这句话不会自动替你决定、承诺或评分。</small></div>:
    <><div className="s1-actionhead"><span>{talk?"你打算怎么做？":"点击场景移动，点人物直接交谈"}</span>{state.mode==="independent"&&<span>独立情境</span>}</div>
     {state.help&&<p className="s1-tip" role="status">{state.help}</p>}
     {talk?<><div className="s1-choices">{primary.map(c=><button data-action={c.id} key={c.id} disabled={busy||!ready} onClick={()=>act(c.id)}>{c.label}</button>)}{(secondary.length>0||has("help")||has("sample"))&&<button aria-expanded={more} className="s1-more" onClick={()=>setMore(!more)}>其他行动 {more?"−":"+"}</button>}</div>
      {more&&<div className="s1-choices s1-secondary">{secondary.map(c=><button key={c.id} data-action={c.id} onClick={()=>act(c.id)} disabled={busy}>{c.label}</button>)}{has("help")&&<button data-action="help" disabled={busy} onClick={()=>act("help")}>看看提示</button>}{has("sample")&&<button data-action="sample" onClick={()=>act("sample")}>用自己的话说一句</button>}</div>}</>:<button className="s1-continue" disabled={busy} onClick={approach}>继续交谈</button>}</>}
   <footer>{state.notice}{state.expressionSample&&state.phase!=="complete"?" · 已留自组表达样本":""}</footer>
  </section>
 </main>;
}
