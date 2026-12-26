import {describe,it,expect} from "vitest";
import {SPAWN,NPC,APPROACH,pathTo,walkable,nearNpc,move,direction,camera,distance} from "../src/web/rpg-world.js";
describe("one-room RPG movement",()=>{
 it("spawns on a walkable tile and does not allow initiating dialogue from far away",()=>{expect(walkable(SPAWN)).toBe(true);expect(nearNpc(SPAWN)).toBe(false);expect(walkable(NPC)).toBe(false);expect(nearNpc(APPROACH)).toBe(true)});
 it("routes around furniture to approach the manager",()=>{const route=pathTo(SPAWN,APPROACH);expect(route).not.toBeNull();expect(route!.at(-1)).toEqual(APPROACH);let prev=SPAWN;for(const p of route!){for(let n=0;n<=50;n++)expect(walkable({x:prev.x+(p.x-prev.x)*n/50,y:prev.y+(p.y-prev.y)*n/50})).toBe(true);prev=p;}});
 it("blocks furniture, wall and NPC collision",()=>{expect(pathTo(SPAWN,{x:600,y:300})).toBeNull();expect(walkable({x:100,y:200})).toBe(false);expect(move({x:508,y:300},{x:400,y:0}).x).toBeLessThan(526);expect(distance(move(SPAWN,{x:15,y:0}),SPAWN)).toBeGreaterThan(0)});
 it("supports four directions and a following touch camera without changing world coordinates",()=>{expect(direction(1,0,"north")).toBe("east");expect(direction(0,1,"west")).toBe("south");const view=camera(390,700,SPAWN,true);expect(view.scale).toBeGreaterThan(.39);expect(SPAWN.x*view.scale+view.left).toBeGreaterThan(0);expect(SPAWN.x*view.scale+view.left).toBeLessThan(390);expect(camera(1280,800,SPAWN,false).scale).toBe(1.28);});
});

import {walkFrame,directionRow} from "../src/web/rpg-sprites.js";
it("selects several distinct walking frames and four directions from a single immutable atlas",()=>{expect([0,24,48,72,96].map(walkFrame)).toEqual([1,2,3,2,1]);expect(Object.values(directionRow)).toEqual([0,1,2,3]);});

import {ROOMS,roomForScene} from "../src/web/rpg-world.js";
describe("three independent scene maps using the same movement engine",()=>{
 it("maps only the three authored Day2 scene IDs",()=>{expect(["d2-practice","d2-retry","d2-transfer","d1-baseline"].map(roomForScene)).toEqual(["office","social","consumer",undefined]);});
 for(const room of Object.values(ROOMS)){
  it(room.id+" has walkable spawn, distinct obstacles, and a reachable NPC",()=>{
   expect(walkable(room.spawn,room)).toBe(true);expect(walkable(room.npc,room)).toBe(false);expect(nearNpc(room.spawn,room)).toBe(false);expect(nearNpc(room.approach,room)).toBe(true);
   for(const o of room.obstacles)expect(walkable({x:(o.left+o.right)/2,y:(o.top+o.bottom)/2},room)).toBe(false);
   const route=pathTo(room.spawn,room.approach,room);expect(route).not.toBeNull();let prev=room.spawn;for(const p of route!){for(let n=0;n<=50;n++)expect(walkable({x:prev.x+(p.x-prev.x)*n/50,y:prev.y+(p.y-prev.y)*n/50},room)).toBe(true);prev=p;}expect(route!.at(-1)).toEqual(room.approach);
  });
 }
});
describe("full bleed and conversation camera",()=>{
 for(const [width,height,touch] of [[1280,800,false],[1920,1080,false],[2560,1080,false],[390,844,true],[390,460,true],[844,390,true]] as const){
  it(`covers the entire ${width}×${height} viewport in all rooms`,()=>{
   for(const room of Object.values(ROOMS)){
    for(const [p,partner] of [[room.spawn,undefined],[room.approach,room.npc]] as const){
     const v=camera(width,height,p,touch,partner);
     expect(v.left).toBeLessThanOrEqual(.001);expect(v.top).toBeLessThanOrEqual(.001);
     expect(v.left+1000*v.scale).toBeGreaterThanOrEqual(width-.001);
     expect(v.top+625*v.scale).toBeGreaterThanOrEqual(height-.001);
     expect(v.left+p.x*v.scale).toBeGreaterThan(0);expect(v.left+p.x*v.scale).toBeLessThan(width);
     if(partner){expect(v.left+partner.x*v.scale).toBeGreaterThan(0);expect(v.left+partner.x*v.scale).toBeLessThan(width);expect(v.top+partner.y*v.scale).toBeGreaterThan(0);expect(v.top+p.y*v.scale).toBeLessThan(height);}
    }
   }
  });
 }
 it("uses a closer framing during desktop conversation",()=>{expect(camera(1280,800,APPROACH,false,NPC).scale).toBeGreaterThan(camera(1280,800,APPROACH,false).scale);});
});
