import {describe,it,expect,vi} from "vitest";
import {readFileSync} from "node:fs";
import {createDay2Runtime} from "../src/server/day2.js";
import {AiFailure,type JsonModel} from "../src/server/ai.js";
const pack=JSON.parse(readFileSync("content/curriculum/seven-day.json","utf8"));
const response={intent:"clarify",move_id:"disclose_fact",fact_ids:["scope"]};
const end={intent:"other",move_id:"end",fact_ids:[]};
const setup=(complete:JsonModel["complete"])=>{const r=createDay2Runtime(pack,{complete}),{id}=r.create();for(let i=0;i<3;i++)r.command(id,{command_id:String(i),expected_revision:i,type:"advance"});return {r,id};};
const submit={command_id:"p",expected_revision:3,type:"submit",text:"具体范围是什么？"};
function deferred(){let resolve!:(x:unknown)=>void;const promise=new Promise<unknown>(r=>{resolve=r});return {promise,resolve};}
describe("Day2 optional async AI path (no paid calls)",()=>{
 it("replays pending and committed submission with exactly one call and no private facts",async()=>{
  const d=deferred(),complete=vi.fn(()=>d.promise),{r,id}=setup(complete);
  const a=r.commandAsync(id,submit),b=r.commandAsync(id,submit);expect(complete).toHaveBeenCalledTimes(1);await expect(r.commandAsync(id,{...submit,command_id:"other"})).rejects.toThrow("pending");d.resolve(response);
  expect(await a).toEqual(await b);expect(await r.commandAsync(id,submit)).toEqual(await a);expect(r.read(id).revision).toBe(4);expect(r.read(id).mock).toBe(false);expect(r.read(id).turns).toHaveLength(2);expect(JSON.stringify(r.read(id))).not.toContain("今天17点前");
  await expect(r.commandAsync(id,{...submit,text:"different"})).rejects.toThrow("idempotency conflict");
 });
 it("failed input leaves same state, one explicit retry allowed, no duplicate turn",async()=>{
  const complete=vi.fn().mockRejectedValueOnce(new AiFailure("http")).mockResolvedValueOnce(response),{r,id}=setup(complete);
  await expect(r.commandAsync(id,submit)).rejects.toMatchObject({code:"http"});expect(r.read(id).revision).toBe(3);expect(r.read(id).turns).toEqual([]);
  await r.commandAsync(id,submit);expect(r.read(id).revision).toBe(4);expect(r.read(id).turns).toHaveLength(2);expect(complete).toHaveBeenCalledTimes(2);
 });
 it("third attempt for unchanged input and revision is refused; skip remains possible",async()=>{
  const complete=vi.fn(async()=>{throw new AiFailure("transport")}),{r,id}=setup(complete);
  for(let i=0;i<2;i++)await expect(r.commandAsync(id,{...submit,command_id:"p"+i})).rejects.toMatchObject({code:"transport"});
  await expect(r.commandAsync(id,{...submit,command_id:"third"})).rejects.toMatchObject({code:"budget"});expect(complete).toHaveBeenCalledTimes(2);
  await r.commandAsync(id,{command_id:"skip",expected_revision:3,type:"skip"});expect(r.read(id).phase).toBe("FEEDBACK");
 });
 it.each(["skip","exit","pause"] as const)("%s wins against delayed provider result",async(type)=>{
  const d=deferred(),complete=vi.fn(()=>d.promise),{r,id}=setup(complete);
  const p=r.commandAsync(id,submit);const settled=expect(p).rejects.toThrow("stale");await r.commandAsync(id,{command_id:type,expected_revision:3,type});d.resolve(response);await settled;
  expect(r.read(id).revision).toBe(4);expect(r.read(id).phase).toBe(type==="skip"?"FEEDBACK":type==="exit"?"EXITED":"PAUSED");
 });
 it("removed session cannot be restored by late result",async()=>{
  const d=deferred(),{r,id}=setup(()=>d.promise);const p=r.commandAsync(id,submit);const settled=expect(p).rejects.toThrow("stale");r.remove(id);d.resolve(response);await settled;expect(()=>r.read(id)).toThrow("unknown session");
 });
 it("invalid evidence becomes U and is not revealed before feedback",async()=>{
  const complete=vi.fn().mockResolvedValueOnce(end).mockResolvedValueOnce({scores:{S1:"2"}}),{r,id}=setup(complete);
  await r.commandAsync(id,submit);expect(r.read(id).done).toBe(true);expect(r.read(id)).not.toHaveProperty("feedback");await r.commandAsync(id,{command_id:"advance",expected_revision:4,type:"advance"});expect(r.read(id).feedback).toContain("无法评价");expect(r.read(id).feedback).not.toContain("S1");
 });
 it("budget caps different input failures across all commands",async()=>{
  const complete=vi.fn(async()=>{throw new AiFailure("http")}),{r,id}=setup(complete);
  for(let i=0;i<12;i++)await expect(r.commandAsync(id,{...submit,command_id:"failure"+i,text:"问题 "+i})).rejects.toMatchObject({code:"http"});
  await expect(r.commandAsync(id,{...submit,command_id:"limit",text:"新问题"})).rejects.toMatchObject({code:"budget"});expect(complete).toHaveBeenCalledTimes(12);expect(r.read(id).revision).toBe(3);
 });
 it("exit also wins while evaluation is pending",async()=>{
  const d=deferred(),complete=vi.fn().mockResolvedValueOnce(end).mockImplementationOnce(()=>d.promise),{r,id}=setup(complete);
  const p=r.commandAsync(id,submit);const settled=expect(p).rejects.toThrow("stale");
  await vi.waitFor(()=>expect(complete).toHaveBeenCalledTimes(2));
  await r.commandAsync(id,{command_id:"exit",expected_revision:3,type:"exit"});
  d.resolve({scores:{S1:"2"}});await settled;expect(r.read(id).phase).toBe("EXITED");expect(r.read(id).revision).toBe(4);
 });
 it("async AI cannot be bypassed by synchronous submit",()=>{const {r,id}=setup(async()=>response);expect(()=>r.command(id,submit)).toThrow("asynchronous");expect(r.read(id).revision).toBe(3);});
});
