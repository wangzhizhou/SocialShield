/** Client-only movement and collision for the one-room Day 2 exploration spike.
 * The world is independent of authored dialogue, scoring, or game server state. */
export const WORLD={width:1000,height:625} as const;
export type Point={x:number;y:number};
export type Direction="north"|"south"|"west"|"east";
export const SPAWN:Point={x:490,y:480};
export const NPC:Point={x:760,y:282};
export const APPROACH:Point={x:770,y:352};
export const INTERACT_RADIUS=78;
const bounds={left:212,right:855,top:202,bottom:582};
const obstacles=[
 {left:208,right:411,top:201,bottom:353}, // meeting table and chairs
 {left:205,right:350,top:353,bottom:525}, // left work desks
 {left:526,right:733,top:202,bottom:333}, // manager's desk
 {left:640,right:826,top:402,bottom:557}, // couch and coffee table
];
const radius=8,cell=14;
export const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
export const nearNpc=(p:Point)=>distance(p,NPC)<=INTERACT_RADIUS;
export function walkable(p:Point){
 return p.x>=bounds.left+radius&&p.x<=bounds.right-radius&&p.y>=bounds.top+radius&&p.y<=bounds.bottom-radius
 &&obstacles.every(o=>p.x<o.left-radius||p.x>o.right+radius||p.y<o.top-radius||p.y>o.bottom+radius)
 &&distance(p,NPC)>20;
}
export function move(p:Point,delta:Point):Point{
 let nx=p.x,ny=p.y;
 // Substep even long frames so collision cannot tunnel through furniture or NPC.
 const steps=Math.max(1,Math.ceil(Math.max(Math.abs(delta.x),Math.abs(delta.y))/4));
 for(let i=0;i<steps;i++){
  const dx=delta.x/steps,dy=delta.y/steps;
  if(walkable({x:nx+dx,y:ny}))nx+=dx;
  if(walkable({x:nx,y:ny+dy}))ny+=dy;
 }
 return {x:nx,y:ny};
}
export function direction(dx:number,dy:number,current:Direction):Direction{
 if(!dx&&!dy)return current;
 return Math.abs(dx)>Math.abs(dy)?(dx<0?"west":"east"):(dy<0?"north":"south");
}
function adjacent(a:Point,b:Point){
 const d=distance(a,b);const segments=Math.ceil(d/4);
 if(segments===0)return true;
 for(let i=1;i<=segments;i++)if(!walkable({x:a.x+(b.x-a.x)*i/segments,y:a.y+(b.y-a.y)*i/segments}))return false;
 return true;
}
export function pathTo(from:Point,to:Point):Point[]|null{
 if(!walkable(from)||!walkable(to))return null;
 if(adjacent(from,to))return [to];
 const nodes:Point[]=[];
 for(let y=bounds.top+radius;y<=bounds.bottom-radius;y+=cell)for(let x=bounds.left+radius;x<=bounds.right-radius;x+=cell){const p={x,y};if(walkable(p))nodes.push(p);}
 const start=nodes.filter(p=>adjacent(from,p)).sort((a,b)=>distance(a,from)-distance(b,from))[0];
 const end=nodes.filter(p=>adjacent(p,to)).sort((a,b)=>distance(a,to)-distance(b,to))[0];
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
   if(q&&!parents.has(k(q))&&adjacent(p,q)){parents.set(k(q),p);queue.push(q);}
  }
 }
 return null;
}
export function camera(width:number,height:number,p:Point,touch:boolean){
 // Desktop keeps the complete room visible; portrait touch follows the player
 // using the exact same world coordinates, with a tighter camera instead of a tiny map.
 const scale=touch?Math.max(width/WORLD.width,height/WORLD.height):Math.min(width/WORLD.width,height/WORLD.height);
 const w=WORLD.width*scale,h=WORLD.height*scale;
 const clamp=(value:number,min:number,max:number)=>Math.min(max,Math.max(min,value));
 return {scale,left:w<=width?(width-w)/2:clamp(width/2-p.x*scale,width-w,0),top:h<=height?(height-h)/2:clamp(height*.51-p.y*scale,height-h,0)};
}
