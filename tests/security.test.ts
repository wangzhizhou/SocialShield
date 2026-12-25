import {describe,it,expect} from "vitest";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {execFileSync} from "node:child_process";
import {request as httpsRequest} from "node:https";
import {request as httpRequest} from "node:http";
import {createDevelopmentServer} from "../src/server/local.js";
import {createCurriculumRuntime} from "../src/server/day2.js";
const pack=JSON.parse(readFileSync("content/curriculum/seven-day.json","utf8"));
const runtime=()=>createCurriculumRuntime(pack);
describe("local internal access boundaries",()=>{
 it("rejects forged Host, cross-origin requests and malformed/body-size input; isolates sessions",async()=>{
  const server=createDevelopmentServer(runtime(),"test");await new Promise<void>(r=>server.listen(0,"127.0.0.1",r));
  try{const addr=server.address();if(!addr||typeof addr==="string")throw Error("address");const base="http://127.0.0.1:"+addr.port;
   const start=()=>fetch(base+"/api/session",{method:"POST",headers:{origin:base}});
   const a=await start(),b=await start(),ca=a.headers.get("set-cookie")!.split(";")[0],cb=b.headers.get("set-cookie")!.split(";")[0];
   expect(ca).not.toEqual(cb);expect(a.headers.get("set-cookie")).toMatch(/HttpOnly; SameSite=Strict; Path=\//);
   const forgedHost=await new Promise<number>((resolve,reject)=>{const r=httpRequest(base+"/api/state",{headers:{host:"evil.example",cookie:ca}},res=>{res.resume();res.on("end",()=>resolve(res.statusCode!));});r.on("error",reject);r.end();});expect(forgedHost).toBe(403);
   expect((await fetch(base+"/api/state",{headers:{origin:"https://evil.example",cookie:ca}})).status).toBe(403);
   expect((await fetch(base+"/api/command",{method:"POST",headers:{cookie:ca},body:"{}"})).status).toBe(403);
   expect((await fetch(base+"/api/command",{method:"POST",headers:{cookie:ca,origin:base},body:"{}"})).status).toBe(415);
   const command=(cookie:string,body:string)=>fetch(base+"/api/command",{method:"POST",headers:{cookie,origin:base,"content-type":"application/json"},body});
   expect((await command(ca,"x".repeat(8200))).status).toBe(413);
   expect((await command(ca,JSON.stringify({command_id:"x",expected_revision:0,type:"advance"}))).status).toBe(200);
   const va=await(await fetch(base+"/api/state",{headers:{cookie:ca}})).json(),vb=await(await fetch(base+"/api/state",{headers:{cookie:cb}})).json();expect(va.phase).toBe("TRANSFER");expect(vb.phase).toBe("READY");
   expect((await fetch(base+"/api/session",{method:"DELETE",headers:{cookie:ca,origin:"https://evil.example"}})).status).toBe(403);
   expect((await fetch(base+"/api/session",{method:"DELETE",headers:{cookie:ca,origin:base}})).headers.get("set-cookie")).toContain("Max-Age=0");
   expect((await fetch(base+"/api/state",{headers:{cookie:ca}})).status).toBe(400);expect((await fetch(base+"/api/state",{headers:{cookie:cb}})).status).toBe(200);
  }finally{await new Promise<void>(r=>server.close(()=>r()));}
 });
 it("TLS internal gate uses Basic authentication and Secure cookie, no public release",async()=>{
  const dir=mkdtempSync(join(tmpdir(),"socialshield-tls-")),key=join(dir,"key.pem"),cert=join(dir,"cert.pem");
  try{
   execFileSync("openssl",["req","-x509","-newkey","rsa:2048","-nodes","-keyout",key,"-out",cert,"-days","1","-subj","/CN=localhost"],{stdio:"ignore"});
   const secret="fixture-only-long-access-secret",server=createDevelopmentServer(runtime(),"test",{tls:{key:readFileSync(key),cert:readFileSync(cert)},accessSecret:secret});await new Promise<void>(r=>server.listen(0,"127.0.0.1",r));
   try{const addr=server.address();if(!addr||typeof addr==="string")throw Error("address");const base="https://127.0.0.1:"+addr.port;
    function call(path:string,method:string,auth?:string){return new Promise<{status:number;cookie?:string}>( (resolve,reject)=>{const r=httpsRequest(base+path,{method,rejectUnauthorized:false,headers:{...(auth?{authorization:"Basic "+Buffer.from(auth).toString("base64")}:{}) ,...(method!=="GET"?{origin:base}:{})}},res=>{res.resume();res.on("end",()=>resolve({status:res.statusCode!,cookie:res.headers["set-cookie"]?.[0]}));});r.on("error",reject);r.end();});}
    expect((await call("/","GET")).status).toBe(401);expect((await call("/","GET","socialshield:wrong")).status).toBe(401);
    expect((await call("/","GET","socialshield:"+secret)).status).toBe(200);
    const s=await call("/api/session","POST","socialshield:"+secret);expect(s.status).toBe(201);expect(s.cookie).toContain("; Secure");expect(s.cookie).toContain("HttpOnly");
   }finally{await new Promise<void>(r=>server.close(()=>r()));}
  }finally{rmSync(dir,{recursive:true,force:true});}
 });
});
