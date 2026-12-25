import {createServer} from "node:http";
import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {createDay2Runtime,createCurriculumRuntime} from "./day2.js";
import {createDeepSeekModel,AiFailure} from "./ai.js";
export function createDevelopmentServer(runtime:ReturnType<typeof createDay2Runtime>,html:string){
 const server=createServer(async(req,res)=>{
  res.setHeader("Cache-Control","no-store");res.setHeader("X-Content-Type-Options","nosniff");
  const json=(status:number,value:unknown)=>{res.writeHead(status,{"Content-Type":"application/json; charset=utf-8"});res.end(JSON.stringify(value));};
  try{
   if(req.method==="GET"&&req.url==="/"){res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"});res.end(html);return;}
   if(req.method==="GET"&&/^\/assets\/[a-zA-Z0-9_.-]+\.(js|css|webp)$/.test(req.url??"")){res.writeHead(200,{"Content-Type":req.url!.endsWith(".css")?"text/css":req.url!.endsWith(".webp")?"image/webp":"text/javascript"});res.end(readFileSync("dist-web"+req.url));return;}
   const address=server.address();const origin=address&&typeof address!=="string"?"http://127.0.0.1:"+address.port:"";
   if(req.method!=="GET"&&req.headers.origin!==origin){json(403,{error:"origin rejected"});return;}
   const id=req.headers.cookie?.match(/(?:^|; )ss=([a-f0-9-]+)/)?.[1]??"";
   if(req.method==="POST"&&req.url==="/api/session"){if(id)runtime.remove(id);const s=runtime.create();res.setHeader("Set-Cookie","ss="+s.id+"; HttpOnly; SameSite=Strict; Path=/");json(201,s.state);return;}
   if(req.method==="DELETE"&&req.url==="/api/session"){if(id)runtime.remove(id);res.setHeader("Set-Cookie","ss=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0");json(200,{deleted:true});return;}
   if(req.method==="GET"&&req.url==="/api/state"){json(200,runtime.read(id));return;}
   if(req.method==="GET"&&req.url==="/api/report"){json(200,runtime.report(id));return;}
   if(req.method==="POST"&&req.url==="/api/command"){
    const chunks:Buffer[]=[];let size=0;for await(const chunk of req){const buffer=Buffer.from(chunk);size+=buffer.length;if(size>8192){json(413,{error:"too large"});return;}chunks.push(buffer);}
    const body=new TextDecoder("utf-8",{fatal:true}).decode(Buffer.concat(chunks));
    json(200,await runtime.commandAsync(id,JSON.parse(body)));return;
   }
   json(404,{error:"not found"});
  }catch(error){if(error instanceof AiFailure){json(503,{error:error.code==="budget"?"本次 AI 请求次数已达上限，可跳过。":"AI 暂时不可用，可重试或跳过。"});}else json(400,{error:"请求无效或状态已变化，请刷新"});}
 });
 return server;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const mode=process.env.SOCIALSHIELD_AI_MODE??"mock";
 if(!["mock","deepseek"].includes(mode))throw Error("Unknown AI mode");
 if(mode==="deepseek"&&process.env.SOCIALSHIELD_SYNTHETIC_ONLY!=="1")throw Error("P0-C only permits authorized synthetic training");
 const model=mode==="deepseek"?createDeepSeekModel({apiKey:process.env.DEEPSEEK_API_KEY??"",model:process.env.DEEPSEEK_MODEL}):undefined;
 const runtime=(process.env.SOCIALSHIELD_DEV_DAY2==="1"?createDay2Runtime:createCurriculumRuntime)(JSON.parse(readFileSync("content/curriculum/seven-day.json","utf8")),model);
 const port=Number(process.env.SOCIALSHIELD_DEV_PORT??"8787");
 if(!Number.isInteger(port)||port<1024||port>65535)throw Error("invalid local development port");
 createDevelopmentServer(runtime,readFileSync("dist-web/index.html","utf8")).listen(port,"127.0.0.1");
}
