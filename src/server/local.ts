import {createServer,type IncomingMessage,type ServerResponse} from "node:http";
import {createServer as createHttpsServer,type ServerOptions as HttpsOptions} from "node:https";
import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {createHash,timingSafeEqual} from "node:crypto";
import {isIP} from "node:net";
import {join} from "node:path";
import {createDay2Runtime,createCurriculumRuntime} from "./day2.js";
import {createDeepSeekModel,AiFailure} from "./ai.js";
import {createSocialSandbox} from "./social-sandbox.js";
import {createS1Slice} from "./s1-slice.js";
import {SqliteSessionStore} from "./storage.js";
type ServerConfig={origin?:string;tls?:HttpsOptions;accessSecret?:string;s1Slice?:boolean};
const digest=(value:string)=>createHash("sha256").update(value).digest();
export function createDevelopmentServer(runtime:ReturnType<typeof createDay2Runtime>,html:string,config:ServerConfig={}){
 const secure=!!config.tls;
 const slice=config.s1Slice?createS1Slice():undefined;
 const sandbox=config.s1Slice?createSocialSandbox():undefined;
 if(config.origin){const u=new URL(config.origin);if(u.protocol!==(secure?"https:":"http:")||u.username||u.password||u.pathname!=="/"||u.search||u.hash)throw Error("invalid internal origin");}
 if(config.accessSecret!==undefined&&config.accessSecret.length<24)throw Error("internal access secret must be at least 24 characters");
 const accessDigest=config.accessSecret?digest("socialshield:"+config.accessSecret):undefined;
 const cookie=(id:string,maxAge?:number)=>"ss="+id+"; HttpOnly; SameSite=Strict; Path=/"+(secure?"; Secure":"")+(maxAge===undefined?"":"; Max-Age="+maxAge);
 const listener=async(req:IncomingMessage,res:ServerResponse)=>{
  res.setHeader("Cache-Control","no-store");res.setHeader("X-Content-Type-Options","nosniff");res.setHeader("Referrer-Policy","no-referrer");
  res.setHeader("Content-Security-Policy","default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  res.setHeader("Permissions-Policy","camera=(), microphone=(), geolocation=()");res.setHeader("X-Frame-Options","DENY");
  const json=(status:number,value:unknown)=>{res.writeHead(status,{"Content-Type":"application/json; charset=utf-8"});res.end(JSON.stringify(value));};
  try{
   const address=server.address();const origin=config.origin??(address&&typeof address!=="string"?((secure?"https":"http")+"://127.0.0.1:"+address.port):"");
   if(req.headers.host!==new URL(origin).host){json(403,{error:"host rejected"});return;}
   if(req.headers.origin&&req.headers.origin!==origin){json(403,{error:"origin rejected"});return;}
   if(req.method!=="GET"&&req.headers.origin!==origin){json(403,{error:"origin required"});return;}
   if(accessDigest){
    const credential=req.headers.authorization?.startsWith("Basic ")?Buffer.from(req.headers.authorization.slice(6),"base64").toString("utf8"):"";
    if(!timingSafeEqual(digest(credential),accessDigest)){res.setHeader("WWW-Authenticate",'Basic realm="SocialShield internal test"');json(401,{error:"internal access required"});return;}
   }
   if(req.method==="GET"&&req.url==="/"){res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"});res.end(html);return;}
   if(req.method==="GET"&&/^\/assets\/[a-zA-Z0-9_.-]+\.(js|css|webp)$/.test(req.url??"")){res.writeHead(200,{"Content-Type":req.url!.endsWith(".css")?"text/css":req.url!.endsWith(".webp")?"image/webp":"text/javascript"});res.end(readFileSync("dist-web"+req.url));return;}
   if(req.url?.startsWith("/api/s1/")||req.url?.startsWith("/api/sandbox/")){
    const isSandbox=req.url.startsWith("/api/sandbox/"),prototype=isSandbox?sandbox:slice,base=isSandbox?"/api/sandbox":"/api/s1",cookieName=isSandbox?"ss_sandbox":"ss_s1";
    if(!prototype){json(404,{error:"体验入口尚未启用"});return;}
    const sid=req.headers.cookie?.match(new RegExp("(?:^|; )"+cookieName+"=([a-f0-9]{64})(?:;|$)"))?.[1]??"";
    const sliceCookie=(value:string,maxAge:number)=>cookieName+"="+value+"; HttpOnly; SameSite=Strict; Path="+base+"; Max-Age="+maxAge+(secure?"; Secure":"");
    if(req.method==="POST"&&req.url===base+"/session"){if(sid)prototype.remove(sid);const session=prototype.create();res.setHeader("Set-Cookie",sliceCookie(session.id,3600));json(201,session.state);return;}
    if(req.method==="DELETE"&&req.url===base+"/session"){if(sid)prototype.remove(sid);res.setHeader("Set-Cookie",sliceCookie("",0));json(200,{deleted:true});return;}
    if(req.method==="GET"&&req.url===base+"/state"){json(200,prototype.read(sid));return;}
    if(req.method==="POST"&&req.url===base+"/command"){
     if(req.headers["content-type"]?.split(";")[0]?.trim()!=="application/json"){json(415,{error:"JSON required"});return;}
     const chunks:Buffer[]=[];let size=0;for await(const chunk of req){const buffer=Buffer.from(chunk);size+=buffer.length;if(size>8192){json(413,{error:"too large"});return;}chunks.push(buffer);}
     json(200,prototype.command(sid,JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(Buffer.concat(chunks)))));return;
    }
    json(404,{error:"not found"});return;
   }
   const id=req.headers.cookie?.match(/(?:^|; )ss=([a-f0-9]{64})(?:;|$)/)?.[1]??"";
   if(req.method==="POST"&&req.url==="/api/session"){if(id)runtime.remove(id);const s=runtime.create();res.setHeader("Set-Cookie",cookie(s.id,30*24*60*60));json(201,s.state);return;}
   if(req.method==="DELETE"&&req.url==="/api/session"){if(id)runtime.remove(id);res.setHeader("Set-Cookie",cookie("",0));json(200,{deleted:true});return;}
   if(req.method==="GET"&&req.url==="/api/state"){json(200,runtime.read(id));return;}
   if(req.method==="GET"&&req.url==="/api/report"){json(200,runtime.report(id));return;}
   if(req.method==="POST"&&req.url==="/api/command"){
    if(req.headers["content-type"]?.split(";")[0]?.trim()!=="application/json"){json(415,{error:"JSON required"});return;}
    const chunks:Buffer[]=[];let size=0;for await(const chunk of req){const buffer=Buffer.from(chunk);size+=buffer.length;if(size>8192){json(413,{error:"too large"});return;}chunks.push(buffer);}
    const body=new TextDecoder("utf-8",{fatal:true}).decode(Buffer.concat(chunks));
    json(200,await runtime.commandAsync(id,JSON.parse(body)));return;
   }
   json(404,{error:"not found"});
  }catch(error){if(error instanceof AiFailure){json(503,{error:error.code==="budget"?"本次 AI 请求次数已达上限，可跳过。":"AI 暂时不可用，可重试或跳过。"});}else json(400,{error:"请求无效或状态已变化，请刷新"});}
 };
 const server=config.tls?createHttpsServer(config.tls,listener):createServer(listener);
 return server;
}
const privateIPv4=(host:string)=>isIP(host)===4&&(/^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)/).test(host);
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const mode=process.env.SOCIALSHIELD_AI_MODE??"mock";
 if(!["mock","deepseek"].includes(mode))throw Error("Unknown AI mode");
 if(mode==="deepseek"&&process.env.SOCIALSHIELD_SYNTHETIC_ONLY!=="1")throw Error("Only explicitly authorized synthetic training is permitted");
 const model=mode==="deepseek"?createDeepSeekModel({apiKey:process.env.DEEPSEEK_API_KEY??"",model:process.env.DEEPSEEK_MODEL}):undefined;
 const day2=process.env.SOCIALSHIELD_DEV_DAY2==="1";
 const port=Number(process.env.SOCIALSHIELD_DEV_PORT??"8787"),host=process.env.SOCIALSHIELD_DEV_HOST??"127.0.0.1";
 if(!Number.isInteger(port)||port<1024||port>65535)throw Error("invalid local development port");
 const accessSecret=process.env.SOCIALSHIELD_ACCESS_SECRET||undefined,certPath=process.env.SOCIALSHIELD_TLS_CERT||undefined,keyPath=process.env.SOCIALSHIELD_TLS_KEY||undefined;
 if(!!certPath!==!!keyPath)throw Error("TLS certificate and key must be supplied together");
 if(host!=="127.0.0.1"&&(!privateIPv4(host)||process.env.SOCIALSHIELD_LAN_TEST!=="1"||!certPath||!accessSecret||accessSecret.length<24||mode!=="mock"))throw Error("LAN test requires explicit private IPv4, trusted TLS, access secret and mock mode");
 const tls=certPath&&keyPath?{cert:readFileSync(certPath),key:readFileSync(keyPath)}:undefined;
 const store=day2?undefined:new SqliteSessionStore(join(process.env.SOCIALSHIELD_DATA_DIR??".socialshield-data","sessions.sqlite"));
 const runtime=(day2?createDay2Runtime:createCurriculumRuntime)(JSON.parse(readFileSync("content/curriculum/seven-day.json","utf8")),model,{store});
 const timer=setInterval(()=>runtime.pruneExpired(),60*60*1000);timer.unref();
 const server=createDevelopmentServer(runtime,readFileSync("dist-web/index.html","utf8"),{origin:(tls?"https":"http")+"://"+host+":"+port,tls,accessSecret,s1Slice:day2&&mode==="mock"&&host==="127.0.0.1"});
 server.listen(port,host);server.on("close",()=>{clearInterval(timer);store?.close();});
}
