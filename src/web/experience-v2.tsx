import React,{useState} from "react";
import type {View} from "./main.js";
import "./experience-v2.css";

const stages=["READY","INSTRUCTION","DEMONSTRATION","PRACTICE","FEEDBACK","RETRY","TRANSFER","REVIEW","COMPLETED"] as const;
const labels:Record<string,string>={READY:"开启今日冒险",INSTRUCTION:"掌握一个技巧",DEMONSTRATION:"观察三种回应",PRACTICE:"职场 · 工作请求",FEEDBACK:"回顾刚才的选择",RETRY:"社交 · 朋友请求",TRANSFER:"独立挑战 · 服务咨询",REVIEW:"今日回顾",COMPLETED:"今日挑战完成",PAUSED:"游戏已暂停",EXITED:"已退出",SKIPPED:"已跳过"};
// Authored, neutral practice options. No answer choices for transfer or assessment.
// These are presentation-only fixed branches in mock training, never score evidence.
const choiceSets:Record<string,readonly (readonly string[])[]> = {
 "d2-practice":[
  ["具体要做哪些内容？","好，我马上处理。","我先看看手头的安排。"],
  ["截止时间是什么时候？","我先做这件事吧。","我想先确认优先级。"],
  ["我了解了，稍后确认安排。","我现在就答应。","我需要先考虑一下。"]
 ],
 "d2-retry":[
  ["具体是什么事情？","好，我周末一定来。","我先看看周末安排。"],
  ["大概需要多久？","那我先答应吧。","我需要确认一下时间。"],
  ["我先看看安排，再回复你。","没问题，我答应。","我暂时不能确认。"]
 ]
};
export function optionsFor(state:View):readonly string[]{
 if(!state.mock||state.day!==undefined||state.done||!["PRACTICE","RETRY"].includes(state.phase))return [];
 const sets=choiceSets[state.scene?.id??""];
 const n=state.turns?.filter(t=>t.role==="player").length??0;
 return sets?.[Math.min(n,sets.length-1)]??[];
}
type Props={state:View;art:Record<string,string>;busy:boolean;error:string;input:string;composing:boolean;setInput:(s:string)=>void;setComposing:(b:boolean)=>void;command:(type:string,text?:string)=>Promise<void>;restart:()=>Promise<void>};
export function ExperienceV2({state,art,busy,error,input,composing,setInput,setComposing,command,restart}:Props){
 const [custom,setCustom]=useState(false),[context,setContext]=useState(false),[history,setHistory]=useState(false),[exit,setExit]=useState(false),[demo,setDemo]=useState(0);
 const scene=state.scene,phase=state.phase,options=optionsFor(state);
 const family=scene?.id==="d2-retry"?"social":scene?.id==="d2-transfer"?"consumer":"workplace";
 const stage=stages.indexOf(phase as typeof stages[number]),terminal=["COMPLETED","EXITED","SKIPPED"].includes(phase),paused=phase==="PAUSED";
 const turns=state.turns??[],lastNpc=[...turns].reverse().find(t=>t.role==="npc"),lastPlayer=[...turns].reverse().find(t=>t.role==="player");
 const dialogue=lastNpc?.text??scene?.opening??"";
 const submit=async(text:string)=>{if(!text.trim()||busy||composing)return;await command("submit",text);};
 const advance=()=>command("advance");
 const taskLabel=phase==="TRANSFER"?"独立挑战":phase==="RETRY"?"再次练习":"剧情练习";
 return <main className={"experience-v2"+(scene?" v2-scene":" v2-chapter")}>
  <div className="v2-stage">
   <img className="v2-art" alt="" src={art["v2-"+family+".webp"]}/>
   <header className="v2-head">
    <div className="v2-brand"><span className="v2-badge" aria-hidden="true">SS</span><div><b>SOCIALSHIELD</b><small>社会护盾</small></div></div>
    <div className="v2-head-actions">{!terminal&&<><button type="button" className="v2-top-button" aria-label={paused?"恢复":"暂停"} onClick={()=>command(paused?"resume":"pause")} disabled={busy}>{paused?"恢复":"暂停"}</button><button type="button" className="v2-top-button" aria-label="退出" onClick={()=>setExit(true)} disabled={busy}>退出</button></>}</div>
   </header>
   <div className="v2-chapter-info"><div className="v2-scene-name">{scene?labels[phase]:"第 02 天 · 暂停与澄清"}</div><div className="v2-day"><span>{scene?("第 02 天 · "+taskLabel):"场景探索"}</span><div className="v2-dots" aria-label={stage<0?"训练暂停":("步骤 "+(stage+1)+" / 9")}>{stages.map((s,i)=><span key={s} className={i<=stage?"filled":""}/>)}</div></div></div>
   {scene&&<div className="v2-dialogue" aria-live="polite"><span>{scene.role}</span><p>{dialogue}</p></div>}
   {!scene&&<div className="v2-cover"><small>第 02 天 / 模拟训练</small><h1>{labels[phase]??phase}</h1></div>}
   {exit&&<div className="v2-overlay" role="dialog" aria-label="确认退出"><h2>结束这次冒险？</h2><p>你可以随时退出。本次模拟进度不会作为能力评价。</p><div><button disabled={busy} onClick={()=>setExit(false)}>继续游戏</button><button disabled={busy} onClick={()=>{setExit(false);void command("exit");}}>确认退出</button></div></div>}
  </div>
  <section className="v2-panel" aria-busy={busy}>
   {scene?<><div className="v2-context-row"><button className="v2-text" aria-expanded={context} onClick={()=>setContext(!context)}>情境与目标</button><span>模拟训练 · 不计能力分</span><button className="v2-text" aria-expanded={history} onClick={()=>setHistory(!history)}>对话记录</button></div>
    {context&&<aside className="v2-detail">{scene.facts.map((fact,i)=><p key={i}>{fact}</p>)}<p>目标：{scene.player_goal}</p></aside>}
    {history&&<aside className="v2-detail v2-history"><p>{scene.role}：{scene.opening}</p>{turns.map((x,i)=><p key={i}>{x.role==="player"?"你":"NPC"}：{x.text}</p>)}</aside>}
    {state.done?<><div className="v2-result" aria-live="polite"><h2>对话已结束</h2>{lastPlayer&&<p>你的回应：{lastPlayer.text}</p>}<p>继续探索下一环节。</p></div><button className="v2-primary" onClick={advance} disabled={busy}>继续</button></>:options.length&&!custom?<><div className="v2-choices" aria-label="选择你的回应">{options.map((text,i)=><button key={text} className="v2-choice" disabled={busy} onClick={()=>void submit(text)}><span className="v2-choice-symbol" aria-hidden="true">{["A","B","C"][i]}</span><span>{text}</span></button>)}</div><div className="v2-footer"><button className="v2-text" onClick={()=>setCustom(true)} disabled={busy}>自己回答</button><button className="v2-text" onClick={()=>command("skip")} disabled={busy}>跳过</button></div></>:<><p className="v2-input-note">{phase==="TRANSFER"?"独立挑战：用自己的话回应，不提供参考选项。":"按自己的想法回应，也可返回选项。"}</p><label htmlFor="v2-input">你的回应</label><textarea id="v2-input" disabled={busy} value={input} maxLength={1000} onChange={e=>setInput(e.target.value)} onCompositionStart={()=>setComposing(true)} onCompositionEnd={()=>setComposing(false)} placeholder="输入你想说的话"/><button className="v2-primary" disabled={busy||composing||!input.trim()} onClick={()=>void submit(input)}>提交回应</button><div className="v2-footer">{options.length>0&&<button className="v2-text" disabled={busy} onClick={()=>{setCustom(false);setInput("");}}>返回选项</button>}<button className="v2-text" disabled={busy} onClick={()=>command("skip")}>跳过</button></div></>}
   </>:<div className="v2-lesson">
     {phase==="READY"&&<><p>今天练习在答应别人前，给自己一点时间。</p><p>{state.objective}</p><p className="v2-notice">仅使用虚构情景。选项练习不计能力评分；请不要输入真实个人信息。</p></>}
     {phase==="INSTRUCTION"&&<p>{state.instruction??state.objective}</p>}
     {phase==="DEMONSTRATION"&&<>{state.demonstrations?.length?<><p className="v2-notice">示例 {demo+1} / {state.demonstrations.length}</p><h2>{state.demonstrations[demo]?.text}</h2><p>{state.demonstrations[demo]?.explanation}</p></>:<p>{state.objective}</p>}</>}
     {["FEEDBACK","REVIEW"].includes(phase)&&<p>{state.feedback}</p>}
     {terminal&&<><p>{phase==="COMPLETED"?"你已完成今日的暂停与澄清练习。":"本次冒险已结束。"}</p><p className="v2-notice">模拟练习不代表真实能力评价。</p></>}
     {paused?<button className="v2-primary" disabled={busy} onClick={()=>command("resume")}>恢复游戏</button>:terminal?<button className="v2-primary" disabled={busy} onClick={restart}>重新开始</button>:<button className="v2-primary" disabled={busy} onClick={()=>{if(phase==="DEMONSTRATION"&&demo+1<(state.demonstrations?.length??0))setDemo(demo+1);else{setDemo(0);void advance();}}}>{phase==="READY"?"开始冒险":phase==="DEMONSTRATION"&&demo+1<(state.demonstrations?.length??0)?"下一个示例":"继续"}</button>}
   </div>}
   {busy&&<p role="status" className="v2-notice">正在推进剧情…</p>}{error&&<p role="alert" className="v2-error">{error}，可重试。</p>}
  </section>
 </main>;
}
