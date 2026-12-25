import {describe,it,expect,vi} from "vitest";
import {mkdtempSync,rmSync,readFileSync,statSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {DatabaseSync} from "node:sqlite";
import {createHash} from "node:crypto";
import {SqliteSessionStore} from "../src/server/storage.js";
import {createCurriculumRuntime,createDay2Runtime} from "../src/server/day2.js";
import type {JsonModel} from "../src/server/ai.js";
const pack=JSON.parse(readFileSync("content/curriculum/seven-day.json","utf8"));
function temp(){const dir=mkdtempSync(join(tmpdir(),"socialshield-storage-"));return {dir,path:join(dir,"test.sqlite"),clean:()=>rmSync(dir,{recursive:true,force:true})};}
describe("durable session CAS",()=>{
 it("restores progress and original idempotent result after restart, stores only token hash, deletes durably",()=>{
  const f=temp();let store=new SqliteSessionStore(f.path);
  try{
   const r=createCurriculumRuntime(pack,undefined,{store}),{id}=r.create();
   const c={command_id:"advance",expected_revision:0,type:"advance"},result=r.command(id,c);
   r.command(id,{command_id:"respond",expected_revision:1,type:"submit",text:"虚构回应"});
   const last=r.read(id);store.close();store=new SqliteSessionStore(f.path);
   const r2=createCurriculumRuntime(pack,undefined,{store});expect(r2.read(id)).toEqual(last);expect(r2.command(id,c)).toEqual(result);
   const db=new DatabaseSync(f.path,{readOnly:true});try{const row=db.prepare("SELECT token_hash,payload FROM sessions").get()!;expect(row.token_hash).toBe(createHash("sha256").update(id).digest("hex"));expect(String(row.payload)).not.toContain(id);expect(statSync(f.path).mode&0o777).toBe(0o600);}finally{db.close();}
   r2.remove(id);store.close();store=new SqliteSessionStore(f.path);const r3=createCurriculumRuntime(pack,undefined,{store});expect(()=>r3.read(id)).toThrow("unknown session");expect(()=>r3.report(id)).toThrow();
  }finally{store.close();f.clean();}
 });
 it("invalidates expired sessions on restart and prunes physical rows",()=>{
  const f=temp();let store=new SqliteSessionStore(f.path);let now=100;
  try{const r=createCurriculumRuntime(pack,undefined,{store,now:()=>now,ttlMs:50}),{id}=r.create();now=151;store.close();store=new SqliteSessionStore(f.path);const r2=createCurriculumRuntime(pack,undefined,{store,now:()=>now,ttlMs:50});expect(()=>r2.read(id)).toThrow();const db=new DatabaseSync(f.path,{readOnly:true});try{expect(Number(db.prepare("SELECT count(*) AS n FROM sessions").get()!.n)).toBe(0);}finally{db.close();}}finally{store.close();f.clean();}
 });
 it("persists pending command and paid budget before dispatch, recovers without auto-replay and fences stale completion",async()=>{
  const f=temp(),a=new SqliteSessionStore(f.path),b=new SqliteSessionStore(f.path);
  try{
   let resolve!:(x:unknown)=>void;
   const reply={intent:"clarify",move_id:"disclose_fact",fact_ids:["scope"]};
   const pending=vi.fn<JsonModel["complete"]>(()=>new Promise(r=>resolve=r));
   const r=createDay2Runtime(pack,{complete:pending},{store:a}),{id}=r.create();for(let i=0;i<3;i++)r.command(id,{command_id:"n"+i,expected_revision:i,type:"advance"});
   const c={command_id:"submit",expected_revision:3,type:"submit",text:"具体范围是什么？"};
   const inflight=r.commandAsync(id,c);const rejection=expect(inflight).rejects.toThrow();
   expect(pending).toHaveBeenCalledTimes(1);
   const key=createHash("sha256").update(id).digest("hex");const before=JSON.parse(a.load(key,Date.now())!.payload);expect(before.pending.id).toBe("submit");expect(before.calls).toBe(1);
   const model=vi.fn<JsonModel["complete"]>(async()=>reply),r2=createDay2Runtime(pack,{complete:model},{store:b});
   expect(r2.read(id).revision).toBe(3);expect(model).not.toHaveBeenCalled();
   const interrupted=JSON.parse(b.load(key,Date.now())!.payload);expect(interrupted.pending).toBeNull();expect(interrupted.calls).toBe(1);expect(interrupted.failed[0][1]).toBe(1);
   await r2.commandAsync(id,c);expect(r2.read(id).turns).toHaveLength(2);expect(model).toHaveBeenCalledTimes(1);
   resolve(reply);await rejection;expect(r2.read(id).revision).toBe(4);expect(r2.read(id).turns).toHaveLength(2);
   expect(JSON.parse(b.load(key,Date.now())!.payload).calls).toBe(2);
  }finally{a.close();b.close();f.clean();}
 });
 it("deletion by another runtime prevents late model result resurrection",async()=>{
  const f=temp(),a=new SqliteSessionStore(f.path),b=new SqliteSessionStore(f.path);
  try{
   let resolve!:(x:unknown)=>void;const complete=vi.fn<JsonModel["complete"]>(()=>new Promise(r=>resolve=r));
   const r=createDay2Runtime(pack,{complete},{store:a}),{id}=r.create();for(let i=0;i<3;i++)r.command(id,{command_id:"n"+i,expected_revision:i,type:"advance"});
   const inflight=r.commandAsync(id,{command_id:"s",expected_revision:3,type:"submit",text:"具体范围是什么？"});const rejection=expect(inflight).rejects.toThrow();
   const r2=createDay2Runtime(pack,{complete},{store:b});r2.remove(id);
   resolve({intent:"clarify",move_id:"disclose_fact",fact_ids:["scope"]});await rejection;
   expect(()=>r2.read(id)).toThrow();expect(()=>r.read(id)).toThrow();expect(complete).toHaveBeenCalledTimes(1);
  }finally{a.close();b.close();f.clean();}
 });
 it("atomic CAS rejects stale writes and never recreates removed row",()=>{
  const s=new SqliteSessionStore(":memory:"),key="a".repeat(64);
  try{s.create(key,1000,"{}");expect(s.update(key,0,1,'{"one":true}')).toBe(true);expect(s.update(key,0,1,'{"two":true}')).toBe(false);expect(s.load(key,1)?.payload).toBe('{"one":true}');s.remove(key);expect(s.update(key,1,1,"{}")).toBe(false);expect(s.load(key,1)).toBeUndefined();}finally{s.close();}
 });
});
