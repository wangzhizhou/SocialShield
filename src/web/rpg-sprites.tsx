/// <reference types="vite/client" />
import React,{useState} from "react";
import playerAtlas from "./assets/rpg-player-atlas.png?inline";
import playerFallback from "./assets/rpg-player-atlas-fallback.png?inline";
import npcAtlas from "./assets/rpg-npc-atlas.png?inline";
import npcFallback from "./assets/rpg-npc-atlas-fallback.png?inline";
import socialAtlas from "./assets/rpg-social-atlas.png?inline";
import socialFallback from "./assets/rpg-social-atlas-fallback.png?inline";
import consumerAtlas from "./assets/rpg-consumer-atlas.png?inline";
import consumerFallback from "./assets/rpg-consumer-atlas-fallback.png?inline";
import type {Direction,RoomId} from "./rpg-world.js";

// All character frames live in immutable, inline PNGs. They are decoded once before
// movement begins. Direction/frame updates change geometry only, not img.src.
const sources={player:{atlas:playerAtlas,fallback:playerFallback,cols:4,rows:4},office:{atlas:npcAtlas,fallback:npcFallback,cols:2,rows:2},social:{atlas:socialAtlas,fallback:socialFallback,cols:2,rows:2},consumer:{atlas:consumerAtlas,fallback:consumerFallback,cols:2,rows:2}} as const;
export const directionRow:Record<Direction,number>={north:0,south:1,west:2,east:3};
const gait=[1,2,3,2] as const;
export function walkFrame(distanceWalked:number){return gait[Math.floor(Math.max(0,distanceWalked)/24)%gait.length];}
export async function preloadSprites(){
 const load=async(src:string)=>{const im=new Image();im.src=src;await im.decode();if(!im.naturalWidth||!im.naturalHeight)throw Error("sprite decode failed");};
 await Promise.all(Object.values(sources).flatMap(v=>[load(v.atlas),load(v.fallback)]));
}
export function SpriteAtlas({kind,row,col,onFailure,label}:{kind:"player"|RoomId;row:number;col:number;onFailure:()=>void;label?:string}){
 const [failed,setFailed]=useState(false),source=sources[kind];
 return <div className={"rpg-atlas "+(kind==="player"?"player":"npc")} role="img" aria-label={kind==="player"?"玩家角色":(label??"NPC角色")} data-atlas-ready={!failed}>
  <img className={"rpg-atlas-image"+(failed?" fallback":"")} src={failed?source.fallback:source.atlas} alt="" draggable={false} style={failed?{width:"100%",height:"100%",left:0,top:0}:{width:(source.cols*100)+"%",height:(source.rows*100)+"%",left:(-col*100)+"%",top:(-row*100)+"%"}} onError={()=>{setFailed(true);onFailure();}}/>
 </div>;
}
