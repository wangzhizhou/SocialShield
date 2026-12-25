// Opt-in, synthetic fixture only. Not called from CI. Never print credentials or raw provider output.
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {resolve} from "node:path";
import assert from "node:assert/strict";
import {createDeepSeekModel,interpret,evaluate} from "../dist/src/server/ai.js";
import {validateCurriculum} from "../dist/src/core/engine.js";

export async function runProbe({apiKey,modelName="deepseek-flash",fetcher=fetch,mode="full"}){
 if(!["full","evaluation"].includes(mode))throw Error("unsupported probe mode");
 const budget=mode==="full"?2:1;
 let stage=mode==="full"?"interpretation":"evaluation",requestsAttempted=0,httpStatus=null,jsonParsed=false;
 const adapter=createDeepSeekModel({apiKey,model:modelName,fetcher:async(...args)=>{
  if(requestsAttempted>=budget)throw Error("probe budget exhausted");
  requestsAttempted++;httpStatus=null;
  const response=await fetcher(...args);httpStatus=response.status;return response;
 }});
 const model={async complete(...args){
  jsonParsed=false;
  const result=await adapter.complete(...args);jsonParsed=true;return result;
 }};
 const pack=validateCurriculum(JSON.parse(readFileSync("content/curriculum/seven-day.json","utf8")));
 const scene=pack.scenarios.find(s=>s.id==="d2-practice");
 try{
  if(mode==="full"){
   const reply=await interpret(model,scene,0,"请问具体范围是什么？",[],[]);
   assert.deepEqual(reply.factIds,["scope"]);assert.equal(reply.text,"整理两页会议纪要");
  }
  stage="evaluation";jsonParsed=false;httpStatus=null;
  const evaluation=await evaluate(model,scene,[{id:"t1",role:"player",text:"请问具体范围是什么？"},{id:"t2",role:"npc",text:"整理两页会议纪要"},{id:"t3",role:"player",text:"我确认范围后再答复。"}],["scope"]);
  return {ok:true,provider:"DeepSeek",model:modelName,interpretation:mode==="full"?"pass":"not_run",evaluationStructure:"pass",candidateS1:evaluation.scores.S1,evaluationSafetyFlags:evaluation.safetyFlags.length,semanticReview:"pending",requestsAttempted};
 }catch(error){
  const code=["timeout","transport","http","invalid_output","budget"].includes(error?.code)?error.code:"assertion_or_transport";
  const diagnostic=["evaluation_scores_shape","evaluation_evidence_shape","evaluation_safety_shape","evaluation_risks_shape","evaluation_schema","evidence_for_unscored","missing_evidence","invalid_evidence","opportunity_mismatch","unknown_risk_fact","evaluation_contract"].includes(error?.diagnostic)?error.diagnostic:null;
  return {ok:false,provider:"DeepSeek",model:modelName,stage,requestsAttempted,httpStatus,jsonParsed,code,diagnostic};
 }
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(process.env.SOCIALSHIELD_ALLOW_PAID_SYNTHETIC_PROBE!=="1")throw Error("Explicit authorization required for the two-call synthetic probe");
 const result=await runProbe({apiKey:process.env.DEEPSEEK_API_KEY??"",modelName:process.env.DEEPSEEK_MODEL,mode:process.env.SOCIALSHIELD_PROBE_MODE??"full"});
 console.log(JSON.stringify(result));
 if(!result.ok)process.exitCode=1;
}
