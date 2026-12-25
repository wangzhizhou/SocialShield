/** Client-only movement and collision for the three-room Day 2 exploration.
 * The world is independent of authored dialogue, scoring, or game server state. */
export const WORLD={width:1000,height:625} as const;
export type Point={x:number;y:number};
export type Direction="north"|"south"|"west"|"east";
export const SPAWN:Point={x:490,y:480};
export const NPC:Point={x:760,y:282};
export const APPROACH:Point={x:770,y:352};
export const INTERACT_RADIUS=78;
type Rectangle={left:number;right:number;top:number;bottom:number};
export type RoomId="office"|"social"|"consumer";
export type Room={id:RoomId;title:string;npcName:string;map:string;spawn:Point;npc:Point;approach:Point;bounds:Rectangle;obstacles:readonly Rectangle[]};
const bounds:Rectangle={left:212,right:855,top:202,bottom:582};
// Conservative, authored floor masks measured against each immutable map asset.
export const ROOMS:Record<RoomId,Room>={
 office:{id:"office",title:"职场",npcName:"主管",map:"rpg-office.webp",spawn:SPAWN,npc:NPC,approach:APPROACH,bounds,obstacles:[
  {left:208,right:411,top:201,bottom:353},
  {left:205,right:350,top:353,bottom:525},
  {left:526,right:733,top:202,bottom:333},
  {left:640,right:826,top:402,bottom:557}
 ]},
 social:{id:"social",title:"社交",npcName:"朋友",map:"rpg-social.webp",spawn:{x:490,y:480},npc:{x:765,y:285},approach:{x:770,y:355},bounds,obstacles:[
  {left:205,right:400,top:200,bottom:350},
  {left:205,right:298,top:405,bottom:540},
  {left:525,right:740,top:202,bottom:287},
  {left:610,right:830,top:395,bottom:570}
 ]},
 consumer:{id:"consumer",title:"消费",npcName:"商家",map:"rpg-consumer.webp",spawn:{x:490,y:480},npc:{x:578,y:278},approach:{x:580,y:350},bounds,obstacles:[
  {left:205,right:411,top:200,bottom:355},
  {left:205,right:346,top:360,bottom:525},
  {left:620,right:850,top:202,bottom:317},
  {left:640,right:830,top:402,bottom:557}
 ]}
};
export const roomForScene=(id:string|undefined):RoomId|undefined=>id==="d2-practice"?"office":id==="d2-retry"?"social":id==="d2-transfer"?"consumer":undefined;
const radius=8,cell=14;
export const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
export const nearNpc=(p:Point,room:Room=ROOMS.office)=>distance(p,room.npc)<=INTERACT_RADIUS;
export function walkable(p:Point,room:Room=ROOMS.office){
 const {bounds,obstacles}=room;
 return p.x>=bounds.left+radius&&p.x<=bounds.right-radius&&p.y>=bounds.top+radius&&p.y<=bounds.bottom-radius
 &&obstacles.every(o=>p.x<o.left-radius||p.x>o.right+radius||p.y<o.top-radius||p.y>o.bottom+radius)
 &&distance(p,room.npc)>20;
}
export function move(p:Point,delta:Point,room:Room=ROOMS.office):Point{
 let nx=p.x,ny=p.y;
 // Substep even long frames so collision cannot tunnel through furniture or NPC.
 const steps=Math.max(1,Math.ceil(Math.max(Math.abs(delta.x),Math.abs(delta.y))/4));
 for(let i=0;i<steps;i++){
  const dx=delta.x/steps,dy=delta.y/steps;
  if(walkable({x:nx+dx,y:ny},room))nx+=dx;
  if(walkable({x:nx,y:ny+dy},room))ny+=dy;
 }
 return {x:nx,y:ny};
}
export function direction(dx:number,dy:number,current:Direction):Direction{
 if(!dx&&!dy)return current;
 return Math.abs(dx)>Math.abs(dy)?(dx<0?"west":"east"):(dy<0?"north":"south");
}
function adjacent(a:Point,b:Point,room:Room){
 const d=distance(a,b);const segments=Math.ceil(d/4);
 if(segments===0)return true;
 for(let i=1;i<=segments;i++)if(!walkable({x:a.x+(b.x-a.x)*i/segments,y:a.y+(b.y-a.y)*i/segments},room))return false;
 return true;
}
export function pathTo(from:Point,to:Point,room:Room=ROOMS.office):Point[]|null{
 const {bounds}=room;
 if(!walkable(from,room)||!walkable(to,room))return null;
 if(adjacent(from,to,room))return [to];
 const nodes:Point[]=[];
 for(let y=bounds.top+radius;y<=bounds.bottom-radius;y+=cell)for(let x=bounds.left+radius;x<=bounds.right-radius;x+=cell){const p={x,y};if(walkable(p,room))nodes.push(p);}
 const start=nodes.filter(p=>adjacent(from,p,room)).sort((a,b)=>distance(a,from)-distance(b,from))[0];
 const end=nodes.filter(p=>adjacent(p,to,room)).sort((a,b)=>distance(a,to)-distance(b,to))[0];
 if(!start||!end)return null;
 const k=(p:Point)=>p.x+","+p.y;
 const lookup=new Map(nodes.map(p=>[k(p),p]));
 const queue=[start],parents=new Map<string,Point|null>([[k(start),null]]);
 for(let n=0;n<queue.length;n++){
  const p=queue[n];
  if(k(p)===k(end)){
   const route:Point[]=[to];let cur:Point|null=p;
   while(cur){route.unshift(cur);cur=parents.get(k(cur))??null;}
   return route;
  }
  for(const [dx,dy] of [[cell,0],[-cell,0],[0,cell],[0,-cell]]){
   const q=lookup.get(k({x:p.x+dx,y:p.y+dy}));
   if(q&&!parents.has(k(q))&&adjacent(p,q,room)){parents.set(k(q),p);queue.push(q);}
  }
 }
 return null;
}
/** Full-bleed camera. Exploration tracks the player only when the map is
 * wider/taller than the viewport; a conversation frames the two actors.
 * World geometry, navigation and collisions are never rescaled. */
export function camera(width:number,height:number,p:Point,touch:boolean,partner?:Point){
 const base=Math.max(width/WORLD.width,height/WORLD.height);
 const focus=partner?{x:(p.x+partner.x)/2,y:(p.y+partner.y)/2-68}:p;
 const zoom=partner&&!touch?Math.min(1.23,Math.max(1,height/(base*350))):1;
 const scale=base*zoom,w=WORLD.width*scale,h=WORLD.height*scale;
 const clamp=(value:number,min:number,max:number)=>Math.min(max,Math.max(min,value));
 return {scale,left:clamp(width/2-focus.x*scale,Math.min(0,width-w),0),top:clamp(height*(partner ? .44 : .51)-focus.y*scale,Math.min(0,height-h),0)};
}
