import {describe,it,expect} from "vitest";
import {readFileSync} from "node:fs";
import {createDay2Runtime} from "../src/server/day2.js";
const pack=JSON.parse(readFileSync("content/curriculum/seven-day.json","utf8"));
describe("Day 2 runtime",()=>{
 it("server owns state and disclosed facts; replay is idempotent",()=>{const r=createDay2Runtime(pack),{id}=r.create();for(let i=0;i<3;i++)r.command(id,{command_id:String(i),expected_revision:i,type:"advance"});const c={command_id:"p",expected_revision:3,type:"submit",text:"具体范围是什么？"};const v=r.command(id,c);expect(JSON.stringify(v)).toContain("整理两页会议纪要");expect(JSON.stringify(v)).not.toContain("今天17点前");expect(r.command(id,c)).toEqual(v);expect(()=>r.command(id,{...c,command_id:"new"})).toThrow();expect(()=>r.command(id,{...c,command_id:"forged",expected_revision:4,disclosed:["deadline"]})).toThrow();expect(()=>r.read("unknown")).toThrow();});
 it("cannot advance past unanswered scene; skip and exit remain available",()=>{const r=createDay2Runtime(pack),{id}=r.create();for(let i=0;i<3;i++)r.command(id,{command_id:String(i),expected_revision:i,type:"advance"});expect(()=>r.command(id,{command_id:"bad",expected_revision:3,type:"advance"})).toThrow();r.command(id,{command_id:"skip",expected_revision:3,type:"skip"});expect(r.read(id).phase).toBe("FEEDBACK");r.command(id,{command_id:"exit",expected_revision:4,type:"exit"});expect(r.read(id).phase).toBe("EXITED");});
});
