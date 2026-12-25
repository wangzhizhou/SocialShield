import {DatabaseSync} from "node:sqlite";
import {chmodSync,existsSync,mkdirSync,statSync} from "node:fs";
import {dirname} from "node:path";
export type StoredSession={version:number;expiresAt:number;payload:string};
export interface SessionStore{
 load(key:string,now:number):StoredSession|undefined;
 create(key:string,expiresAt:number,payload:string):void;
 update(key:string,expectedVersion:number,now:number,payload:string):boolean;
 remove(key:string):void;
 prune(now:number):void;
}
// A single-session CAS row keeps each command/result/evidence mutation atomic.
// No credential, access token, or model response outside the validated snapshot.
export class SqliteSessionStore implements SessionStore{
 private db:DatabaseSync;
 constructor(path:string){
  if(path!==":memory:"){
   const dir=dirname(path);mkdirSync(dir,{recursive:true,mode:0o700});
   if(statSync(dir).mode&0o077)throw Error("session data directory must be private (0700)");
   if(existsSync(path)&&(statSync(path).mode&0o077))throw Error("session database must be private (0600)");
  }
  this.db=new DatabaseSync(path);
  if(path!==":memory:")chmodSync(path,0o600);
  this.db.exec("PRAGMA journal_mode=DELETE; PRAGMA secure_delete=ON; PRAGMA busy_timeout=5000;");
  this.db.exec("CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY CHECK(length(token_hash)=64), version INTEGER NOT NULL, expires_at INTEGER NOT NULL, payload TEXT NOT NULL); CREATE INDEX IF NOT EXISTS session_expiry ON sessions(expires_at)");
 }
 load(key:string,now:number):StoredSession|undefined{
  const r=this.db.prepare("SELECT version,expires_at,payload FROM sessions WHERE token_hash=? AND expires_at>?").get(key,now);
  return r?{version:Number(r.version),expiresAt:Number(r.expires_at),payload:String(r.payload)}:undefined;
 }
 create(key:string,expiresAt:number,payload:string){this.db.prepare("INSERT INTO sessions(token_hash,version,expires_at,payload) VALUES(?,0,?,?)").run(key,expiresAt,payload);}
 update(key:string,expectedVersion:number,now:number,payload:string){return Number(this.db.prepare("UPDATE sessions SET version=version+1,payload=? WHERE token_hash=? AND version=? AND expires_at>?").run(payload,key,expectedVersion,now).changes)===1;}
 remove(key:string){this.db.prepare("DELETE FROM sessions WHERE token_hash=?").run(key);}
 prune(now:number){this.db.prepare("DELETE FROM sessions WHERE expires_at<=?").run(now);}
 close(){this.db.close();}
}
