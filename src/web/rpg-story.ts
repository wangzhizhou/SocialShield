import type {RoomId,Point} from "./rpg-world.js";
type Turn={role:string;text:string};
/** Presentation uses only the public transcript. It must never infer or expose
 * undisclosed answers or invent social outcomes. */
export function conversationState(opening:string,turns:readonly Turn[],done:boolean){
 const last=turns[turns.length-1];
 const received=turns.filter(t=>t.role==="npc").map(t=>t.text);
 const player=[...turns].reverse().find(t=>t.role==="player")?.text;
 return {speech:last?.role==="player"?null:last?.text??opening,player,received,
  endedWithoutReply:done&&last?.role==="player"};
}
export const sceneObjects:Record<RoomId,{name:string;icon:string;position:Point;approach:Point}>={
 office:{name:"工作安排",icon:"▤",position:{x:470,y:355},approach:{x:470,y:380}},
 social:{name:"周末安排",icon:"▤",position:{x:495,y:355},approach:{x:495,y:380}},
 consumer:{name:"服务介绍",icon:"▤",position:{x:480,y:355},approach:{x:480,y:380}}
};
export function clampSpeechX(x:number,width:number,card:number){return Math.max(12,Math.min(width-card-12,x-card/2));}
