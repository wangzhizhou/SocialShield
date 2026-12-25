/// <reference types="vite/client" />
import React,{useEffect,useState,useRef} from "react";
import {createRoot} from "react-dom/client";
import "./style.css";
const art=Object.fromEntries(Object.entries(import.meta.glob("./assets/*.webp",{eager:true,query:"?url",import:"default"})).map(([path,url])=>[path.split("/").pop(),url as string]));
type View={mock:boolean;phase:string;revision:number;objective:string;instruction?:string;demonstrations?:{text:string;explanation:string}[];scene?:{id:string;role:string;facts:string[];player_goal:string;opening:string};turns?:{role:string;text:string}[];done?:boolean;feedback?:string};
async function api(path:string,body?:unknown):Promise<View>{const r=await fetch(path,body===undefined?{}:{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});if(!r.ok){const result=await r.json().catch(()=>({}));throw Error(typeof result.error==="string"?result.error:"请求失败，请刷新");}return r.json();}
const stages=[["READY","准备"],["INSTRUCTION","指导"],["DEMONSTRATION","示范"],["PRACTICE","练习"],["FEEDBACK","反馈"],["RETRY","重练"],["TRANSFER","独立测试"],["REVIEW","复盘"],["COMPLETED","完成"]];
function App(){const [state,setState]=useState<View>();const [input,setInput]=useState("");const [error,setError]=useState("");const [busy,setBusy]=useState(false);const pending=useRef<string|null>(null),sequence=useRef(0),retry=useRef<{id:string;revision:number;text:string}|null>(null);
useEffect(()=>{api("/api/state").catch(()=>api("/api/session",{})).then(setState).catch(e=>setError(String(e)));},[]);
async function cmd(type:string){
 if(!state||pending.current&&!(state.mock===false&&pending.current==="submit"&&["skip","exit"].includes(type)))return;
 const seq=++sequence.current,current=state,submit=type==="submit";
 const previous=retry.current,id=submit&&previous?.revision===current.revision&&previous.text===input?previous.id:crypto.randomUUID();
 if(submit)retry.current={id,revision:current.revision,text:input};
 pending.current=type;setBusy(true);setError("");
 try{
  const result=await api("/api/command",{command_id:id,expected_revision:current.revision,type,...(submit?{text:input}:{})});
  if(sequence.current!==seq)return;
  setState(result);setInput("");retry.current=null;
 }catch(e){
  if(sequence.current!==seq)return;
  setError(e instanceof Error?e.message:"请求失败");
  try{const fresh=await api("/api/state");if(sequence.current===seq&&fresh.revision!==current.revision){setState(fresh);setInput("");retry.current=null;}}
  catch{/* Keep the current response for explicit retry. */}
 }finally{if(sequence.current===seq){pending.current=null;setBusy(false);}}
}
const active=!!state?.scene&&!state.done,terminal=["COMPLETED","EXITED","SKIPPED"].includes(state?.phase??"");
const step=stages.findIndex(([key])=>key===state?.phase);
const environment=state?.scene?.id==="d2-practice"?"职场 · 工作请求":state?.scene?.id==="d2-retry"?"社交 · 朋友请求":"消费 · 服务咨询";
const family=state?.scene?.id==="d2-practice"?"workplace":state?.scene?.id==="d2-retry"?"social":state?.scene?.id==="d2-transfer"?"consumer":undefined;
return <main className={state?.scene?"in-scene":""}><header className="masthead"><div><small>SOCIALSHIELD / 社会护盾</small><h1>给自己一点时间</h1><p>第 02 天 · 暂停与澄清</p></div><span className="prototype">{state?.mock===false?"AI 辅助训练 · 非真实能力评价":"模拟训练 · 非真实能力评价"}</span></header>
<nav aria-label="训练进度"><ol className="progress">{stages.map(([key,label],i)=><li key={key} aria-current={step===i?"step":undefined} className={i<step?"past":i===step?"current":""}>{label}</li>)}</ol></nav>
<section id="view" aria-live="polite" aria-busy={busy}>{state?<><p className="phase">{state.phase}</p><h2 className="phase-label">{stages[step]?.[1]??({EXITED:"已退出",SKIPPED:"已跳过",PAUSED:"已暂停"} as Record<string,string>)[state.phase]??state.phase}</h2>
{state.phase==="COMPLETED"?<div className="lesson completion"><h2>今日训练已完成</h2><p>你已走完第 2 天的训练流程。</p><h3>本日训练回顾</h3><p>暂停回应，澄清请求的范围、时间与条件，再决定如何回应。</p><p>{state.mock?"本次为模拟训练，不代表真实能力评价。":"本次为 AI 辅助模拟训练，不代表真实能力评价。"}</p></div>:state.scene?<><div className="scene-side"><div className="scene" data-family={family}>{family&&<><img className="scene-bg" src={art[family+"-bg.webp"]} alt=""/><img className="scene-npc" src={art[family+"-npc.webp"]} alt=""/></>}<div className="scene-label">{environment}</div><strong>{state.scene.role}</strong></div><div className="context"><h2>当前情境</h2>{state.scene.facts.map((t,i)=><p key={i}>{t}</p>)}<h2>你的目标</h2><p>{state.scene.player_goal}</p></div></div><div className="dialogue"><div className="bubble npc"><small>{state.scene.role}</small><p>{state.scene.opening}</p></div>{state.turns?.map((t,i)=><div className={"bubble "+(t.role==="player"?"player":"npc")} key={i}><p>{(t.role==="player"?"你：":"NPC：")+t.text}</p></div>)}</div></>:<div className="lesson"><h2>{state.objective}</h2>{state.instruction&&<p>{state.instruction}</p>}{state.demonstrations?.map((d,i)=><article key={i}><p>{d.text}</p><p className="explanation">{d.explanation}</p></article>)}{state.feedback&&<div className="reflection"><h2>训练复盘</h2><p>{state.feedback}</p></div>}</div>}</>:<p>正在载入训练…</p>}</section>
<section className={"controls"+(active?" responding":"")} aria-label="训练操作"><label hidden={!active} htmlFor="input">你的回应</label><textarea id="input" hidden={!active} disabled={busy} maxLength={1000} value={input} onChange={e=>setInput(e.target.value)} placeholder="输入你想说的话"/><div className="actions"><button id="submit" hidden={!active} disabled={busy||!input.trim()} onClick={()=>cmd("submit")}>提交回应</button><button id="next" disabled={!state||busy||active||terminal} onClick={()=>cmd("advance")}>继续</button><button id="skip" disabled={!state||terminal||(busy&&(state.mock||pending.current!=="submit"))} onClick={()=>cmd("skip")}>跳过</button><button id="exit" disabled={!state||terminal||(busy&&(state.mock||pending.current!=="submit"))} onClick={()=>cmd("exit")}>退出</button></div><p role="alert">{error}</p></section></main>;}

createRoot(document.getElementById("root")!).render(<App/>);
