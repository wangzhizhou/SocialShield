import {createServer} from "node:http";
import {readFileSync} from "node:fs";
import {createDay2Runtime} from "./day2.js";
const runtime=createDay2Runtime(JSON.parse(readFileSync("content/curriculum/seven-day.json","utf8")));
const html=readFileSync("dist-web/index.html","utf8");
const server=createServer(async(req,res)=>{
 res.setHeader("Cache-Control","no-store");res.setHeader("X-Content-Type-Options","nosniff");
 const json=(status:number,value:unknown)=>{res.writeHead(status,{"Content-Type":"application/json; charset=utf-8"});res.end(JSON.stringify(value));};
 try{
 if(req.method==="GET"&&req.url==="/"){res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"});res.end(html);return;}
 if(req.method==="GET"&&/^\/assets\/[a-zA-Z0-9_.-]+\.(js|css|webp)$/.test(req.url??"")){res.writeHead(200,{"Content-Type":req.url!.endsWith(".css")?"text/css":req.url!.endsWith(".webp")?"image/webp":"text/javascript"});res.end(readFileSync("dist-web"+req.url));return;}
 if(req.method!=="GET"&&req.headers.origin!=="http://127.0.0.1:8787"){json(403,{error:"origin rejected"});return;}
 const id=req.headers.cookie?.match(/(?:^|; )ss=([a-f0-9-]+)/)?.[1]??"";
 if(req.method==="POST"&&req.url==="/api/session"){if(id)runtime.remove(id);const s=runtime.create();res.setHeader("Set-Cookie","ss="+s.id+"; HttpOnly; SameSite=Strict; Path=/");json(201,s.state);return;}
 if(req.method==="GET"&&req.url==="/api/state"){json(200,runtime.read(id));return;}
 if(req.method==="POST"&&req.url==="/api/command"){let body="";for await(const chunk of req){body+=chunk;if(body.length>8192){json(413,{error:"too large"});return;}}json(200,runtime.command(id,JSON.parse(body)));return;}
 json(404,{error:"not found"});
 }catch{json(400,{error:"请求无效或状态已变化，请刷新"});}
});
server.listen(8787,"127.0.0.1");
