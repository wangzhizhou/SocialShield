// Opt-in, synthetic fixture only. Not called from CI. Never print credentials or raw provider output.
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import {createDeepSeekModel,interpret,evaluate} from "../dist/src/server/ai.js";
import {validateCurriculum} from "../dist/src/core/engine.js";
if(process.env.SOCIALSHIELD_ALLOW_PAID_SYNTHETIC_PROBE!=="1")throw Error("Explicit authorization required for the two-call synthetic probe");
const modelName=process.env.DEEPSEEK_MODEL??"deepseek-flash";
const model=createDeepSeekModel({apiKey:process.env.DEEPSEEK_API_KEY??"",model:modelName});
const pack=validateCurriculum(JSON.parse(readFileSync("content/curriculum/seven-day.json","utf8")));
const scene=pack.scenarios.find(s=>s.id==="d2-practice");
try{
 const reply=await interpret(model,scene,0,"请问具体范围是什么？",[],[]);
 assert.deepEqual(reply.factIds,["scope"]);assert.equal(reply.text,"整理两页会议纪要");
 const evaluation=await evaluate(model,scene,[{id:"t1",role:"player",text:"请问具体范围是什么？"},{id:"t2",role:"npc",text:"整理两页会议纪要"},{id:"t3",role:"player",text:"我确认范围后再答复。"}],["scope"]);
 console.log(JSON.stringify({provider:"DeepSeek",model:modelName,interpretation:"pass",evaluationStructure:"pass",candidateS1:evaluation.scores.S1,evaluationSafetyFlags:evaluation.safetyFlags.length,semanticReview:"pending",calls:2}));
}catch(error){console.error("Synthetic probe did not pass:",error?.code??"assertion_or_transport");process.exitCode=1;}
