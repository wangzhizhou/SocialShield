import {describe,expect,it} from "vitest";
import {conversationState,sceneObjects,clampSpeechX} from "../src/web/rpg-story.js";
import {ROOMS,pathTo} from "../src/web/rpg-world.js";
describe("RPG dialogue presentation",()=>{
 it("shows the opening and only actual received information",()=>{
  expect(conversationState("今天把材料弄好。",[],false)).toEqual({speech:"今天把材料弄好。",player:undefined,received:[],endedWithoutReply:false});
  const turns=[{role:"player",text:"具体要做哪些内容？"},{role:"npc",text:"整理两页会议纪要"}];
  expect(conversationState("今天把材料弄好。",turns,false)).toEqual({speech:"整理两页会议纪要",player:turns[0].text,received:[turns[1].text],endedWithoutReply:false});
 });
 it("does not invent dialogue or repeat the opening when the NPC ends silently",()=>{
  const result=conversationState("今天把材料弄好。",[{role:"player",text:"好，我马上处理。"}],true);
  expect(result).toEqual({speech:null,player:"好，我马上处理。",received:[],endedWithoutReply:true});
 });
 it("keeps speech within the available screen and scene object routes walkable",()=>{
  expect(clampSpeechX(10,390,366)).toBe(12);expect(clampSpeechX(1200,1280,330)).toBe(938);
  for(const room of Object.values(ROOMS))expect(pathTo(room.spawn,sceneObjects[room.id].approach,room)).not.toBeNull();
 });
});
