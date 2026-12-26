import React,{useEffect,useRef,useState} from "react";
import type {View} from "./main.js";
import {optionsFor} from "./experience-v2.js";
import {WORLD,SPAWN,ROOMS,roomForScene,camera,distance,nearNpc,move,direction,pathTo,type RoomId,type Direction,type Point} from "./rpg-world.js";
import "./experience-rpg.css";
import {conversationState,sceneObjects,clampSpeechX} from "./rpg-story.js";
import {SpriteAtlas,directionRow,walkFrame,preloadSprites} from "./rpg-sprites.js";
type Props={state:View;art:Record<string,string>;busy:boolean;error:string;input:string;composing:boolean;setInput:(s:string)=>void;setComposing:(b:boolean)=>void;command:(type:string,text?:string)=>Promise<void>;restart:()=>Promise<void>};
const keyboard:Record<string,Direction>={w:"north",arrowup:"north",s:"south",arrowdown:"south",a:"west",arrowleft:"west",d:"east",arrowright:"east"};
const vec:Record<Direction,Point>={north:{x:0,y:-1},south:{x:0,y:1},west:{x:-1,y:0},east:{x:1,y:0}};
const SPEED=210;
type Pose={position:Point;direction:Direction;moving:boolean;frame:number};
const initial:Pose={position:SPAWN,direction:"north",moving:false,frame:0};
export function RpgExperience({state,art,busy,error,input,composing,setInput,setComposing,command,restart}:Props){
 const [pose,setPose]=useState<Pose>(initial),[talk,setTalk]=useState(false),[custom,setCustom]=useState(false),[details,setDetails]=useState(false),[history,setHistory]=useState(false),[confirmExit,setConfirmExit]=useState(false),[message,setMessage]=useState(""),[inspected,setInspected]=useState(false),[journal,setJournal]=useState(false),[more,setMore]=useState(false);
 const [spriteStatus,setSpriteStatus]=useState<"loading"|"ready"|"error">("loading"),[spriteRetry,setSpriteRetry]=useState(0),[npcFrame,setNpcFrame]=useState(0);
 const walked=useRef(0),movingRef=useRef(false);
 const [size,setSize]=useState({width:1000,height:625}),[touch,setTouch]=useState(false);
 const viewport=useRef<HTMLDivElement>(null),world=useRef<HTMLDivElement>(null),pos=useRef<Point>(SPAWN),facing=useRef<Direction>("north"),keys=useRef(new Map<string,Direction>()),route=useRef<Point[]>([]),autoTalk=useRef(false),autoInspect=useRef(false);
 const phase=state.phase,sceneRoom=roomForScene(state.scene?.id),sceneActive=!!sceneRoom&&["PRACTICE","RETRY","TRANSFER"].includes(phase),independent=phase==="TRANSFER",feedback=phase==="FEEDBACK",review=phase==="REVIEW",finished=phase==="COMPLETED",terminal=["COMPLETED","EXITED","SKIPPED"].includes(phase);
 const lastRoom=useRef<RoomId>("office");
 const roomId:RoomId=sceneRoom??(phase==="READY"||phase==="INSTRUCTION"||phase==="DEMONSTRATION"||feedback?"office":review||finished?"consumer":lastRoom.current);
 lastRoom.current=roomId;
 const room=ROOMS[roomId],roomRef=useRef(room);roomRef.current=room;
 const [poseRoom,setPoseRoom]=useState<RoomId>("office");
 const renderedPose=poseRoom===roomId?pose:{position:room.spawn,direction:"north" as Direction,moving:false,frame:0};
 const maps=useRef<Partial<Record<RoomId,HTMLImageElement>>>({});
 const canWalk=spriteStatus==="ready"&&sceneActive&&poseRoom===roomId&&!talk&&!busy&&!confirmExit&&!details&&!history&&!journal&&!state.done;
 const active=useRef(false);active.current=canWalk;
 const canInteract=useRef(false);canInteract.current=canWalk;
 const started=useRef<string|null>(null);
 const near=nearNpc(renderedPose.position,room),small=touch||size.width<700;
 const inDialogue=sceneActive&&(talk||state.done);
 const view=camera(size.width,size.height,renderedPose.position,small,inDialogue?room.npc:undefined);
 const options=optionsFor(state),turns=state.turns??[];
 const story=conversationState(state.scene?.opening??"",turns,!!state.done),object=sceneObjects[roomId];
 const npcScreen={x:view.left+room.npc.x*view.scale,y:view.top+(room.npc.y-130)*view.scale};
 const playerScreen={x:view.left+renderedPose.position.x*view.scale,y:view.top+(renderedPose.position.y-110)*view.scale};
 const compact=size.height<550;
 const speechWidth=Math.min(small?288:300,size.width-28);
 const speechLeft=clampSpeechX(npcScreen.x,size.width,speechWidth);
 const speechTop=Math.max(compact?68:small?76:74,Math.min(npcScreen.y-79,size.height*.34));
 const choiceWidth=Math.min(small?300:284,size.width-28);
 const leftSide=playerScreen.x>=size.width/2;
 const choiceLeft=small?clampSpeechX(playerScreen.x,size.width,choiceWidth):Math.max(14,Math.min(size.width-choiceWidth-14,leftSide?playerScreen.x-choiceWidth-68:playerScreen.x+68));
 const playerFoot=view.top+renderedPose.position.y*view.scale;
 const touchStack=state.done?150:(!custom&&options.length?210:132)+(story.player?58:0);
 const choiceTop=small?Math.max(speechTop+84,Math.min(size.height-touchStack-14,playerFoot+16)):Math.max(speechTop+100,Math.min(size.height-275,playerScreen.y+25));
 const bubbleTail=Math.max(20,Math.min(speechWidth-20,npcScreen.x-speechLeft));
 const stop=()=>{keys.current.clear();route.current=[];autoTalk.current=false;autoInspect.current=false;};
 const beginTalk=()=>{if(!canInteract.current||!nearNpc(pos.current,roomRef.current))return;stop();const npc=roomRef.current.npc;facing.current=direction(npc.x-pos.current.x,npc.y-pos.current.y,facing.current);setPose({position:pos.current,direction:facing.current,moving:false,frame:0});setTalk(true);setMessage("");setCustom(false);setMore(false);};
 const inspect=()=>{stop();setInspected(true);setDetails(true);setMessage("");};
 const approachObject=()=>{if(!canInteract.current)return;const o=sceneObjects[roomRef.current.id];if(distance(pos.current,o.approach)<40){inspect();return;}const way=pathTo(pos.current,o.approach,roomRef.current);if(way){stop();route.current=way;autoInspect.current=true;setMessage("正在查看"+o.name);}};
 const approach=()=>{if(!canInteract.current)return;if(nearNpc(pos.current,roomRef.current)){beginTalk();return;}const path=pathTo(pos.current,roomRef.current.approach,roomRef.current);if(path){keys.current.clear();route.current=path;autoTalk.current=true;autoInspect.current=false;setMessage("正在前往"+roomRef.current.npcName+"身边");}else setMessage("请先移动到空旷地面");};
 const plainMove=(d:Direction,key:string)=>{if(!active.current)return;route.current=[];autoTalk.current=false;autoInspect.current=false;keys.current.set(key,d);facing.current=d;setMessage("");};
 const release=(key:string)=>keys.current.delete(key);
 useEffect(()=>{let mounted=true;setSpriteStatus("loading");Promise.all([preloadSprites(),...Object.values(maps.current).map(img=>img.decode())]).then(()=>{if(mounted)setSpriteStatus("ready");}).catch(()=>{if(mounted)setSpriteStatus("error");});return()=>{mounted=false;};},[spriteRetry]);
 useEffect(()=>{
  if(!sceneActive||confirmExit||details||history||journal){setNpcFrame(0);return;}
  if(talk||state.done){setNpcFrame(2);const timer=setTimeout(()=>setNpcFrame(3),1000);return()=>clearTimeout(timer);}
  if(matchMedia("(prefers-reduced-motion: reduce)").matches){setNpcFrame(0);return;}
  const idle=[0,1,1,3,0];let i=0;setNpcFrame(idle[i]);const timer=setInterval(()=>{if(!document.hidden){i=(i+1)%idle.length;setNpcFrame(idle[i]);}},1250);return()=>clearInterval(timer);
 },[sceneActive,roomId,phase,talk,state.done,turns.length,confirmExit,details,history,journal]);
 useEffect(()=>{
  const el=viewport.current;if(!el)return;
  const m=matchMedia("(pointer: coarse)");const update=()=>{setTouch(m.matches);setSize({width:el.clientWidth,height:el.clientHeight});};
  const observer=new ResizeObserver(update);observer.observe(el);m.addEventListener("change",update);update();
  return()=>{observer.disconnect();m.removeEventListener("change",update)};
 },[]);
 useEffect(()=>{
  if(!sceneActive){stop();setTalk(false);setDetails(false);setHistory(false);setJournal(false);setCustom(false);setMore(false);setMessage("");if(phase==="READY"){pos.current=SPAWN;facing.current="north";setPose(initial);setPoseRoom("office");started.current=null;}}
  else if(started.current!==state.scene?.id){stop();setTalk(false);setDetails(false);setHistory(false);setJournal(false);setCustom(false);setMore(false);setMessage("");setInspected(false);started.current=state.scene?.id??null;pos.current=room.spawn;facing.current="north";walked.current=0;movingRef.current=false;setPose({position:room.spawn,direction:"north",moving:false,frame:0});setPoseRoom(roomId);}
 },[phase,sceneActive,roomId,state.scene?.id]);
 useEffect(()=>{if(!canWalk)stop();},[canWalk]);
 useEffect(()=>{
  const down=(ev:KeyboardEvent)=>{
   if(!active.current||ev.altKey||ev.metaKey||ev.ctrlKey||/INPUT|TEXTAREA|SELECT/.test((ev.target as HTMLElement|null)?.tagName??""))return;
   const k=ev.key.toLowerCase();
   if(keyboard[k]){ev.preventDefault();if(!keys.current.has(k))plainMove(keyboard[k],k);}
   else if(k==="e"){ev.preventDefault();if(nearNpc(pos.current,roomRef.current))beginTalk();else if(distance(pos.current,sceneObjects[roomRef.current.id].approach)<40)inspect();else setMessage("请走到"+roomRef.current.npcName+"身边再按 E");}
  };
  const up=(ev:KeyboardEvent)=>release(ev.key.toLowerCase());
  const blur=()=>stop();const visibility=()=>{if(document.hidden)stop();};
  window.addEventListener("keydown",down);window.addEventListener("keyup",up);window.addEventListener("blur",blur);document.addEventListener("visibilitychange",visibility);
  let frame=0,last=performance.now();
  const tick=(now:number)=>{
   const dt=Math.min(.1,Math.max(0,(now-last)/1000));last=now;
   const prev=pos.current;let delta:Point={x:0,y:0};
   if(active.current){
    const pressed=new Set(keys.current.values());
    for(const d of pressed){delta.x+=vec[d].x;delta.y+=vec[d].y;}
    if(delta.x||delta.y){const len=Math.hypot(delta.x,delta.y);delta={x:delta.x/len*SPEED*dt,y:delta.y/len*SPEED*dt};}
    else if(route.current.length){
     const target=route.current[0],d=distance(prev,target),step=SPEED*dt;
     if(d<=step){delta={x:target.x-prev.x,y:target.y-prev.y};route.current.shift();}
     else if(d>0){delta={x:(target.x-prev.x)/d*step,y:(target.y-prev.y)/d*step};}
    }
    if(delta.x||delta.y){facing.current=direction(delta.x,delta.y,facing.current);pos.current=move(prev,delta,roomRef.current);}
    if(autoTalk.current&&!route.current.length&&nearNpc(pos.current,roomRef.current))beginTalk();
    if(autoInspect.current&&!route.current.length&&distance(pos.current,sceneObjects[roomRef.current.id].approach)<40)inspect();
   }
   const displacement=distance(prev,pos.current),moving=displacement>.05&&active.current;
   if(moving){walked.current+=displacement;setPose({position:pos.current,direction:facing.current,moving:true,frame:walkFrame(walked.current)});}
   else if(movingRef.current){walked.current=0;setPose({position:pos.current,direction:facing.current,moving:false,frame:0});}
   movingRef.current=moving;frame=requestAnimationFrame(tick);
  };frame=requestAnimationFrame(tick);
  return()=>{cancelAnimationFrame(frame);window.removeEventListener("keydown",down);window.removeEventListener("keyup",up);window.removeEventListener("blur",blur);document.removeEventListener("visibilitychange",visibility);stop();};
 },[]);
 const onGround=(event:React.PointerEvent)=>{
  if(!canWalk||!world.current)return;
  const rect=world.current.getBoundingClientRect(),target={x:(event.clientX-rect.left)/rect.width*WORLD.width,y:(event.clientY-rect.top)/rect.height*WORLD.height};
  const way=pathTo(pos.current,target,roomRef.current);if(!way){setMessage("请选择空旷地面");return;}
  keys.current.clear();route.current=way;autoTalk.current=false;autoInspect.current=false;setMessage("");
 };
 const takeStep=(d:Direction,key:string,e:React.PointerEvent<HTMLButtonElement>)=>{
  e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);plainMove(d,key);
  if(active.current){const p=move(pos.current,{x:vec[d].x*9,y:vec[d].y*9},roomRef.current);pos.current=p;movingRef.current=true;walked.current+=9;setPose({position:p,direction:d,moving:true,frame:walkFrame(walked.current)});}
 };
 const submit=(text:string)=>{if(!text.trim()||busy||composing)return;void command("submit",text)};
 const advance=()=>void command("advance");
 useEffect(()=>{if(!more)return;const close=(e:KeyboardEvent)=>{if(e.key==="Escape"){e.preventDefault();setMore(false);}};window.addEventListener("keydown",close);return()=>window.removeEventListener("keydown",close);},[more]);
 useEffect(()=>{
  if(!inDialogue||busy||more||history||journal||details||confirmExit||state.done||custom||!options.length)return;
  const choose=(e:KeyboardEvent)=>{if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing||e.repeat||/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement|null)?.tagName??""))return;
   const i=Number(e.key)-1;if(Number.isInteger(i)&&i>=0&&i<options.length){e.preventDefault();submit(options[i]);}};
  window.addEventListener("keydown",choose);return()=>window.removeEventListener("keydown",choose);
 },[inDialogue,busy,more,history,journal,details,confirmExit,state.done,custom,options,state.revision,composing]);

 const showIntro=!sceneActive&&!feedback&&!review&&!terminal&&phase!=="PAUSED";
 const title=phase==="READY"?"第 02 天 · 暂停与澄清":phase==="INSTRUCTION"?"本次任务":phase==="DEMONSTRATION"?"观察不同回应":"剧情任务";
 return <main className="rpg-shell" data-mode="rpg" data-phase={phase} data-room={roomId} data-dialogue={inDialogue?"active":"idle"}>
  <div ref={viewport} className="rpg-viewport">
   <div ref={world} className="rpg-world" style={{width:WORLD.width,height:WORLD.height,transform:`translate(${view.left}px,${view.top}px) scale(${view.scale})`}} onPointerDown={onGround} data-testid="rpg-world">
    {Object.values(ROOMS).map(r=><img key={r.id+"-"+spriteRetry} ref={el=>{if(el)maps.current[r.id]=el;}} className="rpg-map" alt="" src={art[r.map]} hidden={roomId!==r.id} draggable={false} onError={()=>setSpriteStatus("error")}/>)}
    {sceneActive&&canWalk&&!independent&&<button className="rpg-world-object" style={{left:object.position.x,top:object.position.y}} type="button" aria-label={"查看"+object.name} onPointerDown={e=>e.stopPropagation()} onClick={approachObject}><span>{object.icon}</span><b>{inspected?"已查看 · ":""}{object.name}</b></button>}
    <button className={"rpg-npc"+(sceneActive&&(talk||state.done)&&story.speech?" speaking":"")} data-npc-frame={npcFrame} style={{left:room.npc.x,top:room.npc.y}} type="button" aria-label={room.npcName+" NPC，前往交谈"} disabled={!canWalk} onPointerDown={e=>e.stopPropagation()} onClick={approach}><span>{room.npcName}</span><SpriteAtlas key={roomId+"-npc-"+spriteRetry} kind={roomId} label={room.npcName+"角色"} row={Math.floor(npcFrame/2)} col={npcFrame%2} onFailure={()=>setSpriteStatus("error")}/>{canWalk&&near&&<b>E · 对话</b>}</button>
    <div className={"rpg-player"+(renderedPose.moving?" moving":"")+(sceneActive&&(talk||state.done)?" in-conversation":"")} style={{left:renderedPose.position.x,top:renderedPose.position.y,zIndex:renderedPose.position.y>room.npc.y?4:2}} data-testid="player" data-x={renderedPose.position.x.toFixed(1)} data-y={renderedPose.position.y.toFixed(1)} data-direction={renderedPose.direction} data-frame={renderedPose.frame}><SpriteAtlas key={"player-"+spriteRetry} kind="player" row={directionRow[renderedPose.direction]} col={renderedPose.frame} onFailure={()=>setSpriteStatus("error")}/><span>你</span></div>
   </div>
   <header className="rpg-hud"><div><small>SOCIALSHIELD / 社会护盾</small><strong>第 02 天 · {room.title}</strong><span className="rpg-day-progress" aria-label="单日三场景进度">{roomId==="office"?"1 / 3":roomId==="social"?"2 / 3":"3 / 3"}</span></div><div className="rpg-hud-actions">{!terminal&&<><button disabled={busy} onClick={()=>void command(phase==="PAUSED"?"resume":"pause")}>{phase==="PAUSED"?"恢复":"暂停"}</button><button disabled={busy} onClick={()=>setConfirmExit(true)}>退出</button></>}</div></header>
   {!inDialogue&&<div className="rpg-mission"><strong>{finished?"今日任务已完成":feedback?"职场练习结束":review?"今日复盘":sceneActive?(state.done?"任务：整理本次交谈":"任务：与"+room.npcName+"交谈"):"任务：暂停与澄清"}</strong>{sceneActive&&<span>{talk?"面对面交谈":near?"已接近"+room.npcName:"移动到"+room.npcName+"身边"}</span>}</div>}
   {!!message&&canWalk&&<div className="rpg-toast" role="status">{message}</div>}
   {spriteStatus!=="ready"&&<div className="rpg-asset-status" role="status">{spriteStatus==="loading"?"正在加载场景及角色动作…":<>游戏素材加载失败，移动已暂停。<button onClick={()=>setSpriteRetry(i=>i+1)}>重新加载</button></>}</div>}
   {canWalk&&<><div className="rpg-controls" aria-label="移动和互动">
     <div className="rpg-dpad" aria-label="虚拟方向键">{(["north","west","south","east"] as Direction[]).map(d=><button key={d} className={d} aria-label={{north:"向上移动",south:"向下移动",west:"向左移动",east:"向右移动"}[d]} onPointerDown={e=>takeStep(d,"touch-"+d,e)} onPointerUp={()=>release("touch-"+d)} onPointerCancel={()=>release("touch-"+d)} onLostPointerCapture={()=>release("touch-"+d)}>{({north:"↑",south:"↓",west:"←",east:"→"})[d]}</button>)}</div>
     <div className="rpg-desktop-help">WASD / 方向键移动 · E 互动 · 点击地面移动</div><button className="rpg-interact" onClick={approach}>{near?"与"+room.npcName+"交谈":"前往"+room.npcName}</button>
    </div><button className="rpg-goal" onClick={()=>setDetails(true)}>情境与目标</button>{!independent&&<button className="rpg-journal" onClick={()=>setJournal(true)}>现场记录 · {story.received.length}</button>}</>}
   {showIntro&&<section className="rpg-dialog-panel" aria-live="polite"><h1>{title}</h1>{phase==="READY"?<><p>{state.objective}</p><p className="rpg-note">仅虚构情景模拟，不计独立能力评分。</p><button className="rpg-primary" disabled={busy||spriteStatus!=="ready"} onClick={advance}>进入任务</button></>:phase==="INSTRUCTION"?<><p>{state.instruction??state.objective}</p><button className="rpg-primary" disabled={busy} onClick={advance}>继续</button></>:phase==="DEMONSTRATION"?<><div className="rpg-example-list">{state.demonstrations?.map((example,i)=><div key={i} className="rpg-example"><strong>“{example.text}”</strong><small>{example.explanation}</small></div>)}</div><button className="rpg-primary" disabled={busy} onClick={advance}>开始探索</button></>:<><p>此试玩入口仅包含 Day 2。其他训练请使用原课程。</p><button className="rpg-primary" disabled={busy} onClick={()=>void restart()}>重新探索</button></>}</section>}
   {inDialogue&&<section className={"rpg-conversation"+(small?" compact":"")+(compact?" short":"")} aria-label={room.npcName+"对话"} aria-live="polite" aria-busy={busy}>
    <div className="rpg-speaker-bubble" style={{left:speechLeft,top:speechTop,width:speechWidth,"--tail-x":bubbleTail+"px"} as React.CSSProperties} data-speaker={story.speech?"npc":"narrator"}>
     <div className="rpg-speaker-name">{story.speech?room.npcName:"现场"}</div>
     <h2>{story.speech??"对话结束，未收到新的回应。"}</h2>
    </div>
    <div className={"rpg-player-action"+(leftSide?" left":" right")} style={{left:choiceLeft,top:choiceTop,width:choiceWidth,"--player-tail":Math.max(20,Math.min(choiceWidth-20,playerScreen.x-choiceLeft))+"px"} as React.CSSProperties} data-speaker="player">
     {story.player&&<div className="rpg-player-spoken" title={story.player}><small>你</small><p>“{story.player}”</p></div>}
     {state.done?<><p className="rpg-consequence">{story.received.length?("本次收到 "+story.received.length+" 条信息。"): "本次没有获得新的信息。"}</p><button className="rpg-continue-bubble" disabled={busy} onClick={advance}>结束对话 <span aria-hidden="true">›</span></button></>:!custom&&options.length>0?<div className="rpg-action-choices" aria-label="你的回应">{options.map((text,i)=><button key={text} disabled={busy} title={`按 ${i+1} 或点击回应`} onClick={()=>{setMore(false);submit(text);}}>{text}<span aria-hidden="true">›</span></button>)}</div>:<>
      {independent&&<small className="rpg-independent-note">独立挑战 · 用自己的话回应</small>}
      <div className="rpg-speech-composer"><textarea id="rpg-input" aria-label="你的回应" rows={1} autoFocus={custom} value={input} disabled={busy} maxLength={1000} onChange={e=>setInput(e.target.value)} onCompositionStart={()=>setComposing(true)} onCompositionEnd={()=>setComposing(false)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey&&!composing&&!e.nativeEvent.isComposing&&e.keyCode!==229){e.preventDefault();submit(input);}}} placeholder="说点什么…"/><button type="button" className="rpg-send" aria-label="提交回应" disabled={busy||composing||!input.trim()} onClick={()=>submit(input)}>发送</button></div>
     </>}
     {busy&&<div className="rpg-wait-bubble" role="status">正在回应…</div>}
     {!busy&&<div className="rpg-secondary-controls">{!state.done&&options.length>0&&(!custom?<button onClick={()=>{setMore(false);setCustom(true);}}>自己回答</button>:<button onClick={()=>{setInput("");setCustom(false);}}>返回选项</button>)}<button className="rpg-more-button" aria-expanded={more} aria-label="更多对话操作" onClick={()=>setMore(v=>!v)}>···</button></div>}
     {more&&<div className="rpg-more-menu" aria-label="更多对话操作"><button onClick={()=>{setMore(false);setHistory(true);}}>对话记录</button>{!independent&&<button onClick={()=>{setMore(false);setJournal(true);}}>现场记录</button>}{!state.done&&<><button onClick={()=>{setMore(false);setTalk(false);setMessage("可返回继续交谈");}}>暂时离开</button><button onClick={()=>{setMore(false);void command("skip");}}>跳过</button></>}</div>}
    </div>
   </section>}
   {(feedback||review||terminal||phase==="PAUSED")&&<section className="rpg-dialog-panel" aria-live="polite"><h1>{phase==="PAUSED"?"游戏已暂停":feedback?"职场任务已结束":review?"今日复盘":finished?"Day 2 已完成":"本次试玩结束"}</h1>{(feedback||review)&&<p>{state.feedback}</p>}{finished&&<><p>已完成职场练习、社交重练和消费独立挑战的单日流程（包括主动跳过的环节）。</p><p className="rpg-note">本次为模拟训练，不代表真实能力评价；不是完整七日课程。</p></>}<button className="rpg-primary" disabled={busy||spriteStatus!=="ready"} onClick={phase==="PAUSED"?()=>void command("resume"):feedback||review?advance:()=>void restart()}>{phase==="PAUSED"?"继续游戏":feedback?"继续：社交重练":review?"完成今日任务":"重新探索"}</button></section>}
   {(details||history||journal||confirmExit)&&<div className="rpg-modal-backdrop"><section role="dialog" aria-modal="true" className="rpg-modal"><h2>{confirmExit?"结束这次试玩？":details?"情境与目标":journal?"现场记录":"对话记录"}</h2>{confirmExit?<><p>你可以随时退出本次模拟。</p><div><button onClick={()=>setConfirmExit(false)}>取消</button><button disabled={busy} className="rpg-primary" onClick={()=>{setConfirmExit(false);void command("exit");}}>确认退出</button></div></>:details?<>{state.scene?.facts.map((f,i)=><p key={i}>{f}</p>)}<p>目标：{state.scene?.player_goal}</p><button onClick={()=>setDetails(false)}>返回场景</button></>:journal?<><p>只记录已实际听到的信息，不代表判断结果。</p>{story.received.length?story.received.map((t,i)=><p key={i} className="rpg-clue">✓ {t}</p>):<p>还没有获得新的信息。</p>}<button onClick={()=>setJournal(false)}>返回场景</button></>:<><p>{room.npcName}：{state.scene?.opening}</p>{turns.map((t,i)=><p key={i}>{t.role==="player"?"你":room.npcName}：{t.text}</p>)}<button onClick={()=>setHistory(false)}>返回对话</button></>}</section></div>}
   {error&&<p role="alert" className="rpg-error">{error}，可重试。</p>}
  </div>
 </main>;
}
