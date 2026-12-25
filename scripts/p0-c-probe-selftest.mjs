// Offline diagnostic regression; never invokes a live provider.
import assert from "node:assert/strict";
import {runProbe} from "./p0-c-live-probe.mjs";
const response=(data)=>new Response(JSON.stringify({choices:[{finish_reason:"stop",message:{content:JSON.stringify(data)}}]}));
const clarify={intent:"clarify",move_id:"disclose_fact",fact_ids:["scope"]};
async function check(responses,expected,mode="full"){
 let index=0;
 const result=await runProbe({apiKey:"synthetic-only",mode,fetcher:async()=>responses[index++]});
 for(const [key,value] of Object.entries(expected))assert.deepEqual(result[key],value);
 assert.equal(result.requestsAttempted,index);
}
await check([new Response("malformed")],{ok:false,stage:"interpretation",httpStatus:200,jsonParsed:false,code:"invalid_output"});
await check([response({intent:"clarify",move_id:"disclose_fact",fact_ids:["invented"]})],{ok:false,stage:"interpretation",httpStatus:200,jsonParsed:true,code:"invalid_output"});
await check([response(clarify),response({scores:{S1:"2"}})],{ok:false,stage:"evaluation",httpStatus:200,jsonParsed:true,code:"invalid_output",diagnostic:"evaluation_scores_shape",requestsAttempted:2});
await check([response(clarify),response({scores:{S1:"U",S2:"NA",S3:"NA",S4:"NA"},evidence:{},safetyFlags:[],externalRisks:[]})],{ok:true,candidateS1:"U",requestsAttempted:2,semanticReview:"pending"});
await check([response({scores:{S1:"U",S2:"NA",S3:"NA",S4:"NA"},evidence:{},safetyFlags:[],externalRisks:[]})],{ok:true,interpretation:"not_run",requestsAttempted:1,semanticReview:"pending"},"evaluation");
console.log("P0-C offline probe diagnostics passed (0 live calls)");
