/// <reference types="vite/client" />
import React,{useEffect,useState,useRef} from "react";
import {createRoot} from "react-dom/client";
import "./style.css";
const art=Object.fromEntries(Object.entries(import.meta.glob("./assets/*.webp",{eager:true,query:"?url",import:"default"})).map(([path,url])=>[path.split("/").pop(),url as string]));
type Report={mock:boolean;totalScenes:number;submitted:number;skipped:number;notice:string;skills:{skill:string;label:string;baseline:string|null;final:string|null;status:string;validSamples:number;independentScenarios:number;unassessed:number;hinted:number;safetyMarked:number}[]};
type View={day?:number;totalDays?:number;dayTitle?:string;assessment?:boolean;assessmentProgress?:{current:number;total:number};assessmentResults?:{skill:string;label:string;status:string;score:string|null;safetyMarked:boolean}[];report?:Report;mock:boolean;phase:string;revision:number;objective:string;instruction?:string;demonstrations?:{text:string;explanation:string}[];scene?:{id:string;family?:string;role:string;facts:string[];player_goal:string;opening:string};turns?:{role:string;text:string}[];done?:boolean;hint?:string;feedback?:string};
async function api(path:string,body?:unknown):Promise<View>{const r=await fetch(path,body===undefined?{}:{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});if(!r.ok){const result=await r.json().catch(()=>({}));throw Error(typeof result.error==="string"?result.error:"请求失败，请刷新");}return r.json();}
const stages=[["READY","准备"],["INSTRUCTION","指导"],["DEMONSTRATION","示范"],["PRACTICE","练习"],["FEEDBACK","反馈"],["RETRY","重练"],["TRANSFER","独立测试"],["REVIEW","复盘"],["COMPLETED","完成"]];
function App(){const [state,setState]=useState<View>();const [input,setInput]=useState("");const [error,setError]=useState("");const [busy,setBusy]=useState(false);const pending=useRef<string|null>(null),sequence=useRef(0),retry=useRef<{id:string;revision:number;text:string}|null>(null);
useEffect(()=>{api("/api/state").catch(()=>api("/api/session",{})).then(setState).catch(e=>setError(String(e)));},[]);
async function cmd(type:string){
 if(!state||pending.current&&!(state.mock===false&&pending.current==="submit"&&["skip","exit","pause"].includes(type)))return;
 const seq=++sequence.current,current=state,submit=type==="submit";
 const previous=retry.current,id=submit&&previous?.revision===current.revision&&previous.text===input?previous.id:crypto.randomUUID();
 if(submit)retry.current={id,revision:current.revision,text:input};
 pending.current=type;setBusy(true);setError("");
 try{
  const result=await api("/api/command",{command_id:id,expected_revision:current.revision,type,...(submit?{text:input}:{})});
  if(sequence.current!==seq)return;
  setState(result);if(!["pause","resume","hint"].includes(type))setInput("");retry.current=null;
 }catch(e){
  if(sequence.current!==seq)return;
  setError(e instanceof Error?e.message:"请求失败");
  try{const fresh=await api("/api/state");if(sequence.current===seq&&fresh.revision!==current.revision){setState(fresh);setInput("");retry.current=null;}}
  catch{/* Keep the current response for explicit retry. */}
 }finally{if(sequence.current===seq){pending.current=null;setBusy(false);}}
}
const full=!!state?.day,nextDay=!!state?.day&&state.day<7&&state.phase==="COMPLETED";
const active=!!state?.scene&&!state.done,terminal=["COMPLETED","EXITED","SKIPPED"].includes(state?.phase??"")&&!nextDay;
const paused=state?.phase==="PAUSED";
const visibleStages=full&&state.assessment?stages.filter(([key])=>["READY","TRANSFER","REVIEW","COMPLETED"].includes(key)).map(([key,label])=>[key,key==="TRANSFER"?"独立测评":label]):stages;
const step=visibleStages.findIndex(([key])=>key===state?.phase);
const legacyEnvironment=state?.scene?.id==="d2-practice"?"职场 · 工作请求":state?.scene?.id==="d2-retry"?"社交 · 朋友请求":"消费 · 服务咨询";
const legacyFamily=state?.scene?.id==="d2-practice"?"workplace":state?.scene?.id==="d2-retry"?"social":state?.scene?.id==="d2-transfer"?"consumer":undefined;
const family=state?.scene?.family??legacyFamily;
const environment=full?({workplace:"职场 · 工作请求",social:"社交 · 人际沟通",consumer:"消费 · 服务咨询"} as Record<string,string>)[family??""]??"当前情境":legacyEnvironment;
return <main className={state?.scene?"in-scene":""}><header className="masthead"><div><small>SOCIALSHIELD / 社会护盾</small><h1>给自己一点时间</h1><p>{full?"第 "+String(state.day).padStart(2,"0")+" 天 · "+state.dayTitle:"第 02 天 · 暂停与澄清"}</p></div><span className="prototype">{state?.mock===false?"AI 辅助训练 · 非真实能力评价":"模拟训练 · 非真实能力评价"}</span></header>
<nav aria-label="训练进度"><ol className={"progress"+(full&&state.assessment?" assessment-progress":"")}>{visibleStages.map(([key,label],i)=><li key={key} aria-current={step===i?"step":undefined} className={i<step?"past":i===step?"current":""}>{label}</li>)}</ol></nav>
{full&&<nav className="curriculum-progress" aria-label="七天课程进度"><ol>{Array.from({length:7},(_,i)=><li key={i} className={i+1<(state.day??1)?"past":i+1===state.day?"current":""} aria-current={i+1===state.day?"step":undefined}>D{i+1}</li>)}</ol></nav>}
<section id="view" aria-live="polite" aria-busy={busy}>{state?<><p className="phase">{state.phase}</p><h2 className="phase-label">{visibleStages[step]?.[1]??({EXITED:"已退出",SKIPPED:"已跳过",PAUSED:"已暂停"} as Record<string,string>)[state.phase]??state.phase}</h2>
{state.phase==="COMPLETED"?<div className="lesson completion"><h2>{state.report?"七天训练已完成":"今日训练已完成"}</h2><p>你已走完第 {state.day??2} 天的训练流程。</p>{state.report?<ReportView report={state.report}/>:<><h3>本日训练回顾</h3><p>{full?state.objective:"暂停回应，澄清请求的范围、时间与条件，再决定如何回应。"}</p>{state.assessmentResults&&<AssessmentResults results={state.assessmentResults}/>}</>}<p>{state.mock?"本次为模拟训练，不代表真实能力评价。":"本次为 AI 辅助模拟训练，不代表真实能力评价。"}</p></div>:state.scene?<><div className="scene-side"><div className="scene" data-family={family}>{family&&<><img className="scene-bg" src={art[family+"-bg.webp"]} alt=""/><img className="scene-npc" src={art[family+"-npc.webp"]} alt=""/></>}<div className="scene-label">{environment}</div><strong>{state.scene.role}</strong></div><div className="context">{state.assessmentProgress&&<p>测评情景 {state.assessmentProgress.current} / {state.assessmentProgress.total}</p>}<h2>当前情境</h2>{state.scene.facts.map((t,i)=><p key={i}>{t}</p>)}<h2>你的目标</h2><p>{state.scene.player_goal}</p>{state.hint&&<aside className="practice-hint"><h2>练习提示</h2><p>{state.hint}</p></aside>}</div></div><div className="dialogue"><div className="bubble npc"><small>{state.scene.role}</small><p>{state.scene.opening}</p></div>{state.turns?.map((t,i)=><div className={"bubble "+(t.role==="player"?"player":"npc")} key={i}><p>{(t.role==="player"?"你：":"NPC：")+t.text}</p></div>)}</div></>:<div className="lesson"><h2>{state.objective}</h2>{state.instruction&&<p>{state.instruction}</p>}{state.demonstrations?.map((d,i)=><article key={i}><p>{d.text}</p><p className="explanation">{d.explanation}</p></article>)}{state.feedback&&<div className="reflection"><h2>训练复盘</h2><p>{state.feedback}</p>{state.assessmentResults&&<AssessmentResults results={state.assessmentResults}/>}</div>}</div>}</>:<p>正在载入训练…</p>}</section>
<section hidden={full&&terminal} className={"controls"+(active?" responding":"")} aria-label="训练操作"><label hidden={!active} htmlFor="input">你的回应</label><textarea id="input" hidden={!active} disabled={busy} maxLength={1000} value={input} onChange={e=>setInput(e.target.value)} placeholder="输入你想说的话"/><div className="actions"><button id="submit" hidden={!active} disabled={busy||!input.trim()} onClick={()=>cmd("submit")}>提交回应</button><button id="next" hidden={full&&active} disabled={!state||busy||active||terminal||paused} onClick={()=>cmd("advance")}>{nextDay?"下一天":"继续"}</button><button id="skip" hidden={full&&!active} disabled={!state||terminal||(full&&!active)||(busy&&(state.mock||pending.current!=="submit"))} onClick={()=>cmd("skip")}>跳过</button><button id="exit" hidden={full&&nextDay} disabled={!state||terminal||nextDay||(busy&&(state.mock||pending.current!=="submit"))} onClick={()=>cmd("exit")}>退出</button>{full&&active&&["PRACTICE","RETRY"].includes(state.phase)&&<button id="hint" disabled={busy||!!state.hint} onClick={()=>cmd("hint")}>提示</button>}{full&&<button id="pause" hidden={nextDay} disabled={!state||terminal||nextDay||(busy&&(state.mock||pending.current!=="submit"))} onClick={()=>cmd(paused?"resume":"pause")}>{paused?"恢复":"暂停"}</button>}</div><p role="alert">{error}</p></section></main>;}

function scoreLabel(score:string|null){return score===null?"未提交或已跳过":score==="U"?"待复核 / 证据不足":score==="NA"?"无机会":score+"（候选）";}
function AssessmentResults({results}:{results:NonNullable<View["assessmentResults"]>}){return <ul className="assessment-results">{results.map(r=><li key={r.skill}>{r.label}：{scoreLabel(r.score)}{r.safetyMarked?" · 需要安全复核":""}</li>)}</ul>;}
function ReportView({report}:{report:Report}){return <section className="training-report" aria-label="七天训练报告"><h3>训练报告</h3><p>场景 {report.totalScenes} · 已提交 {report.submitted} · 已跳过 {report.skipped}</p>{report.skills.map(s=><article key={s.skill}><h3>{s.label}</h3><p>基线：{scoreLabel(s.baseline)}</p><p>结业：{scoreLabel(s.final)}</p><dl className="report-metrics">{[["有效独立样本",s.validSamples],["充分表现情景",s.independentScenarios],["待复核",s.unassessed],["使用提示",s.hinted],["安全标记",s.safetyMarked]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl><p>{s.status==="initial_independent"?"初步独立表现（候选）":"证据不足 / 继续练习"}</p></article>)}<p>{report.notice}</p></section>;}
createRoot(document.getElementById("root")!).render(<App/>);
