// Three-world geometry. Coordinates share the game's 1920 × 1080 stage.
import {worldAt} from './worlds.js';
export const ROOM_BOUNDS = Object.freeze({left:180,right:1740,top:245,bottom:925});
export const DIRECTIONS = Object.freeze({
 N:{dx:0,dy:-1,opposite:'S'}, E:{dx:1,dy:0,opposite:'W'},
 S:{dx:0,dy:1,opposite:'N'}, W:{dx:-1,dy:0,opposite:'E'},
});
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const active=o=>!o.broken;
const STEP=40, EPS=.001;
const cache=new WeakMap();
const flightCache=new WeakMap();
// A bat flies over pools but still collides with stone, crates and room edges.
// Retain a stable array for navigation's WeakMap cache. Obstacles themselves
// remain shared so breaking a crate invalidates its route field normally.
export function movementObstacles(obstacles,body){
 if(body?.type!=='bat')return obstacles;
 let entry=flightCache.get(obstacles);
 if(!entry||entry.members.length!==obstacles.length||obstacles.some((o,i)=>o!==entry.members[i]||(o.type==='water')!==entry.water[i])){
  const water=obstacles.map(o=>o.type==='water');
  entry={members:obstacles.slice(),water,solids:water.some(Boolean)?obstacles.filter(o=>o.type!=='water'):obstacles};
  flightCache.set(obstacles,entry);
 }
 return entry.solids;
}
const rect=(type,x,y,w,h)=>({type,x,y,w,h});
const rock=(...v)=>rect('rock',...v), water=(...v)=>rect('water',...v), pot=(x,y)=>rect('breakable',x,y,58,58);

// Every pattern leaves door approaches and a route through the room open.
// Rock changes lines of fire; water preserves them; pots can open shorter routes.
const PATTERNS=[
 {id:'twin-pools',name:'Turquoise Crossing',shapes:[water(570,365,245,155),water(1105,650,245,155),rock(1310,365,145,85),rock(465,730,145,85),pot(865,385),pot(995,745)]},
 {id:'broken-pillars',name:'Crumbled Hall',shapes:[rock(510,350,110,150),rock(745,660,110,170),rock(1115,350,110,150),rock(1340,660,110,170),water(450,750,150,70),pot(695,365),pot(1240,750)]},
 {id:'long-canyon',name:'Sandstone Canyon',shapes:[rock(555,350,135,175),rock(555,655,135,175),rock(1230,350,135,175),rock(1230,655,135,175),water(850,730,220,60),pot(805,380)]},
 {id:'water-gardens',name:'Dripping Gardens',shapes:[water(380,365,390,125),water(1150,680,390,125),rock(1230,365,220,110),rock(475,705,190,110),pot(795,705),pot(1065,380)]},
 {id:'switchback',name:'Winding Hollow',shapes:[rock(425,355,340,95),rock(715,355,95,155),rock(1110,720,385,95),rock(1110,660,95,155),water(1170,355,260,130),water(485,675,190,140),pot(850,715)]},
 {id:'stone-islands',name:'Stone Islands',shapes:[water(420,340,250,180),water(1250,650,250,180),rock(750,355,90,125),rock(1080,690,90,125),rock(1230,355,170,105),rock(520,710,170,105),pot(1070,385),pot(790,755)]},
 {id:'cactus-pots',name:'Old Supply Cave',shapes:[rock(440,355,355,95),rock(1125,720,355,95),water(1225,350,235,135),water(460,685,235,135),pot(720,690),pot(782,690),pot(1075,420),pot(1137,420)]},
 {id:'forked-grotto',name:'Forked Grotto',shapes:[rock(505,355,115,180),rock(620,355,180,80),rock(1300,635,115,180),rock(1120,735,180,80),water(1115,365,280,130),water(510,675,280,130),pot(750,465),pot(1115,635)]},
 {id:'shelf-lake',name:'Sapphire Shelf',shapes:[water(440,350,365,160),water(1115,660,365,160),rock(1120,355,340,95),rock(460,720,340,95),pot(720,650),pot(1140,460)]},
 {id:'chipped-teeth',name:'Chipped Teeth',shapes:[rock(425,345,120,170),rock(690,345,120,130),rock(1110,695,120,130),rock(1375,655,120,170),water(1085,350,340,125),water(495,695,340,125),pot(740,485),pot(1120,635)]},
];
const START=[rock(410,345,140,85),rock(1370,345,140,85),rock(410,740,140,85),rock(1370,740,140,85)];
const TREASURE=[water(480,355,220,125),water(1220,690,220,125),rock(1260,355,155,90),rock(505,735,155,90),pot(775,745),pot(1085,370)];
const BOSS=[rock(475,350,140,125),rock(1305,350,140,125),rock(475,695,140,125),rock(1305,695,140,125),water(775,730,370,60)];


// Each world has its own geometry, not a recolored copy of the cave. The
// generous central cross keeps every exit and reward reachable for large bodies.
const DESERT_PATTERNS=[
 {id:'saguaro-court',name:'Saguaro Court',shapes:[rock(450,355,120,155),rock(730,370,95,115),rock(1120,690,95,115),rock(1360,655,120,155),water(1120,350,290,125),pot(730,720)]},
 {id:'dry-arroyo',name:'The Dry Arroyo',shapes:[water(415,375,385,120),water(1120,680,385,120),rock(1240,350,205,100),rock(475,720,205,100),pot(1150,385),pot(750,680)]},
 {id:'adobe-ruins',name:'Adobe Remains',shapes:[rock(470,350,325,80),rock(470,430,90,90),rock(1125,740,325,80),rock(1360,650,90,90),rock(1170,355,235,85),rock(515,735,235,85),pot(745,445),pot(1120,665)]},
 {id:'tumbleweed-road',name:'Tumbleweed Road',shapes:[rock(425,370,165,120),rock(720,680,100,145),rock(1100,345,100,145),rock(1330,680,165,120),pot(650,395),pot(1210,735),water(460,710,190,100)]},
 {id:'oasis-steps',name:'Oasis Steps',shapes:[water(450,350,340,150),water(1130,670,340,150),rock(1150,355,95,155),rock(675,655,95,155),pot(1310,390),pot(550,735)]},
 {id:'sunbaked-shelves',name:'Sunbaked Shelves',shapes:[rock(420,355,385,80),rock(1115,735,385,80),rock(440,685,190,120),rock(1290,365,190,120),water(700,685,110,130),water(1110,355,110,130),pot(720,455)]},
 {id:'prickly-pass',name:'Prickly Pass',shapes:[rock(460,345,100,175),rock(705,345,100,135),rock(1115,690,100,135),rock(1360,650,100,175),water(1150,370,260,120),water(510,680,260,120),pot(730,490)]},
 {id:'fossil-beds',name:'Fossil Beds',shapes:[rock(425,355,150,145),water(650,370,160,120),rock(1345,670,150,145),water(1110,680,160,120),rock(1160,365,275,80),rock(485,725,275,80),pot(640,680),pot(1220,475)]},
 {id:'coyote-crossing',name:'Coyote Crossing',shapes:[water(440,345,365,165),water(1115,660,365,165),rock(1150,365,120,140),rock(650,665,120,140),pot(1360,375),pot(490,725)]},
 {id:'last-ocotillo',name:'The Last Ocotillo',shapes:[rock(445,365,165,135),rock(710,360,100,120),rock(1110,690,100,120),rock(1310,670,165,135),water(450,700,230,100),water(1240,370,230,100),pot(740,700),pot(1120,415)]},
];
const CITY_PATTERNS=[
 {id:'fourth-avenue',name:'Fourth Avenue',shapes:[rock(430,360,375,95),rock(1115,715,375,95),water(450,690,260,115),water(1210,365,260,115),pot(750,715),pot(1105,390)]},
 {id:'market-square',name:'Mercado Square',shapes:[rock(460,350,160,155),rock(705,350,95,130),rock(1120,690,95,130),rock(1300,665,160,155),water(1160,355,240,110),water(520,705,240,110),pot(750,490)]},
 {id:'tram-stop',name:'Sun Link Stop',shapes:[rock(435,370,360,80),rock(1125,720,360,80),rock(1120,365,130,140),rock(670,665,130,140),water(1340,355,155,145),water(425,670,155,145),pot(690,465)]},
 {id:'bario-bends',name:'Barrio Bends',shapes:[rock(460,350,340,85),rock(460,435,95,85),rock(1120,735,340,85),rock(1365,650,95,85),water(1140,355,290,130),water(490,685,290,130),pot(735,710)]},
 {id:'parking-pockets',name:'Parking Pockets',shapes:[rock(440,355,155,150),rock(660,375,150,115),rock(1110,680,150,115),rock(1325,665,155,150),water(1150,350,300,110),water(470,710,300,110),pot(725,690)]},
 {id:'fountain-court',name:'Fountain Court',shapes:[water(420,350,380,155),water(1120,665,380,155),rock(1125,355,125,135),rock(670,680,125,135),rock(1345,360,140,95),rock(435,715,140,95),pot(1060,700)]},
 {id:'loading-bay',name:'The Loading Bay',shapes:[rock(420,355,390,90),rock(1110,725,390,90),rock(490,680,155,135),rock(1275,355,155,135),pot(710,690),pot(772,690),pot(1088,420),pot(1150,420)]},
 {id:'sidewalk-gardens',name:'Sidewalk Gardens',shapes:[rock(445,350,140,160),rock(730,350,80,125),rock(1110,695,80,125),rock(1335,660,140,160),water(625,695,170,125),water(1125,350,170,125),pot(1380,370)]},
 {id:'pueblo-passage',name:'Pueblo Passage',shapes:[rock(465,355,330,105),rock(1125,710,330,105),water(1120,355,340,135),water(460,680,340,135),pot(740,480),pot(1110,630)]},
 {id:'last-block',name:'The Last Block',shapes:[rock(440,355,110,160),rock(675,365,125,115),rock(1120,690,125,115),rock(1370,655,110,160),water(1140,355,280,110),water(500,705,280,110),pot(750,720),pot(1120,430)]},
];
const WORLD_PATTERNS=[PATTERNS,DESERT_PATTERNS,CITY_PATTERNS];
const WORLD_SPECIAL=[{start:START,treasure:TREASURE,boss:BOSS},{
 start:[rock(420,345,160,105),rock(1340,345,160,105),water(450,725,210,90),rock(1320,735,140,85)],
 treasure:[water(445,345,335,150),water(1140,675,335,150),rock(1160,365,120,110),rock(640,695,120,110),pot(735,725)],
 boss:[rock(445,350,150,135),rock(1325,685,150,135),rock(1290,350,150,100),rock(480,720,150,100),water(795,735,330,55)],
},{
 start:[rock(425,350,355,90),rock(1140,350,355,90),rock(475,745,180,75),rock(1265,745,180,75)],
 treasure:[rock(430,350,360,90),rock(1130,730,360,90),water(1170,360,280,130),water(470,680,280,130),pot(765,710),pot(1100,400)],
 boss:[rock(440,350,180,105),rock(1300,350,180,105),rock(440,725,180,105),rock(1300,725,180,105),water(790,735,340,55)],
}];
const SPECIAL_NAMES=[{start:'Cactuslight Entrance',treasure:'Forgotten Picnic',boss:'The Buried Belly'},{start:'Daylight at Last',treasure:'The Shady Picnic',boss:'Devil’s Wash'},{start:'Tucson City Limits',treasure:'The Corner Bodega',boss:'Rush Hour Junction'}];

function seededRandom(seed){
 let state=typeof seed==='number'?seed>>>0:[...String(seed)].reduce((s,c)=>Math.imul(s^c.charCodeAt(0),16777619)>>>0,2166136261);
 return ()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
}
function shuffle(list,random){for(let i=list.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[list[i],list[j]]=[list[j],list[i]];}return list;}

export function generateFloor(seed=17,worldIndex=0){
 const world=worldAt(worldIndex);worldIndex=['cave','desert','city'].indexOf(world.id);
 const random=seededRandom(seed), count=12+Math.floor(random()*5), rooms=[], byId=new Map();
 const add=(gx,gy,parent,direction)=>{
  const room={id:`${gx},${gy}`,gx,gy,type:'combat',name:world.name,worldIndex,worldId:world.id,pattern:'',depth:parent?parent.depth+1:0,doors:{},obstacles:[],visited:false,cleared:false,rewardClaimed:false};
  rooms.push(room);byId.set(room.id,room);
  if(parent){parent.doors[direction]=room.id;room.doors[DIRECTIONS[direction].opposite]=parent.id;}
  return room;
 };
 const start=add(0,0);start.type='start';
 // Three initial two-room branches guarantee exploration and a separate treasure branch.
 for(const direction of shuffle(Object.keys(DIRECTIONS),random).slice(0,3)){
  const d=DIRECTIONS[direction], first=add(d.dx,d.dy,start,direction);
  add(d.dx*2,d.dy*2,first,direction);
 }
 while(rooms.length<count){
  const candidates=rooms.flatMap(room=>Object.entries(DIRECTIONS).filter(([,d])=>!byId.has(`${room.gx+d.dx},${room.gy+d.dy}`)).map(([direction,d])=>({room,direction,d})));
  const ends=candidates.filter(c=>Object.keys(c.room.doors).length===1);
  const options=ends.length&&random()<.6?ends:candidates;
  const {room,direction,d}=options[Math.floor(random()*options.length)];add(room.gx+d.dx,room.gy+d.dy,room,direction);
 }
 const leaves=rooms.filter(r=>r!==start&&Object.keys(r.doors).length===1);
 const boss=shuffle([...leaves],random).sort((a,b)=>b.depth-a.depth)[0];boss.type='boss';
 const treasureOptions=leaves.filter(r=>r!==boss);
 const treasure=treasureOptions[Math.floor(random()*treasureOptions.length)];treasure.type='treasure';
 const patterns=shuffle([...WORLD_PATTERNS[worldIndex]],random);let combatIndex=0;
 for(const room of rooms){
  const pattern=room.type==='combat'?patterns[combatIndex++%patterns.length]:null;
  room.pattern=pattern?.id??room.type;
  room.name=pattern?.name??SPECIAL_NAMES[worldIndex][room.type];
  const shapes=pattern?.shapes??WORLD_SPECIAL[worldIndex][room.type];
  const mirrorX=random()<.5,mirrorY=random()<.5;
  room.obstacles=shapes.map((shape,i)=>({...shape,id:`${room.id}:${i}`,x:mirrorX?1920-shape.x-shape.w:shape.x,y:mirrorY?1170-shape.y-shape.h:shape.y,hp:shape.type==='breakable'?4:Infinity,broken:false}));
 }
 return {seed,worldIndex,worldId:world.id,startId:start.id,treasureId:treasure.id,bossId:boss.id,rooms};
}

export function isFree(x,y,r,obstacles=[],bounds=ROOM_BOUNDS){
 if(x-r<bounds.left-EPS||x+r>bounds.right+EPS||y-r<bounds.top-EPS||y+r>bounds.bottom+EPS)return false;
 for(const o of obstacles){
  if(!active(o))continue;
  const nearX=clamp(x,o.x,o.x+o.w),nearY=clamp(y,o.y,o.y+o.h);
  if((x-nearX)**2+(y-nearY)**2<r*r-EPS)return false;
 }
 return true;
}

export function moveBody(body,dx,dy,obstacles=[],bounds=ROOM_BOUNDS){
 const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/Math.max(3,Math.min(10,body.r*.45))));
 const sx=dx/steps,sy=dy/steps;let hitX=false,hitY=false;
 // Short substeps prevent dashes tunnelling through thin objects. Resolve axes
 // separately so diagonal contact continues to slide along a wall.
 for(let i=0;i<steps;i++){
  const nx=clamp(body.x+sx,bounds.left+body.r,bounds.right-body.r);
  if(Math.abs(nx-body.x-sx)>EPS)hitX=true;
  if(isFree(nx,body.y,body.r,obstacles,bounds))body.x=nx;
  else {hitX=true;body.x=lastFreeAxis(body.x,nx,body.y,body.r,obstacles,bounds,true);}
  const ny=clamp(body.y+sy,bounds.top+body.r,bounds.bottom-body.r);
  if(Math.abs(ny-body.y-sy)>EPS)hitY=true;
  if(isFree(body.x,ny,body.r,obstacles,bounds))body.y=ny;
  else {hitY=true;body.y=lastFreeAxis(body.y,ny,body.x,body.r,obstacles,bounds,false);}
 }
 return {x:body.x,y:body.y,hitX,hitY};
}
function lastFreeAxis(from,to,fixed,r,obstacles,bounds,horizontal){
 let a=from,b=to;
 for(let i=0;i<8;i++){const middle=(a+b)*.5;if(isFree(horizontal?middle:fixed,horizontal?fixed:middle,r,obstacles,bounds))a=middle;else b=middle;}
 return a;
}

// Broad phase for both rays and exact swept-circle sightlines.
function segmentHitsRect(x1,y1,x2,y2,o,padding){
 const minX=o.x-padding,maxX=o.x+o.w+padding,minY=o.y-padding,maxY=o.y+o.h+padding;
 let near=0,far=1;
 for(const [origin,delta,min,max] of [[x1,x2-x1,minX,maxX],[y1,y2-y1,minY,maxY]]){
  if(Math.abs(delta)<1e-9){if(origin<min||origin>max)return false;continue;}
  const a=(min-origin)/delta,b=(max-origin)/delta;
  near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b));
  if(near>far)return false;
 }
 return far>=0&&near<=1;
}
export function lineClear(x1,y1,x2,y2,obstacles=[],padding=0,shots=false){
 return !obstacles.some(o=>{
  if(!active(o)||(shots&&o.type==='water')||!segmentHitsRect(x1,y1,x2,y2,o,padding))return false;
  if(padding<=0||segmentHitsRect(x1,y1,x2,y2,o,0))return true;
  // A rounded rectangle matches body collisions. Using only an expanded AABB
  // strands bodies at otherwise legal, rounded corners after sliding contact.
  const radius2=padding*padding-EPS;
  for(const [x,y] of [[x1,y1],[x2,y2]])if((x-clamp(x,o.x,o.x+o.w))**2+(y-clamp(y,o.y,o.y+o.h))**2<radius2)return true;
  const dx=x2-x1,dy=y2-y1,length2=dx*dx+dy*dy;
  for(const [x,y] of [[o.x,o.y],[o.x+o.w,o.y],[o.x,o.y+o.h],[o.x+o.w,o.y+o.h]]){
   const t=length2?clamp(((x-x1)*dx+(y-y1)*dy)/length2,0,1):0;
   if((x-x1-t*dx)**2+(y-y1-t*dy)**2<radius2)return true;
  }
  return false;
 });
}

function navigation(obstacles,r){
 let entry=cache.get(obstacles);const signature=obstacles.map(o=>o.broken?'0':`${o.x}/${o.y}/${o.w}/${o.h}`).join(';');
 if(!entry||entry.signature!==signature){entry={signature,radii:new Map()};cache.set(obstacles,entry);}
 const radius=Math.ceil(r);if(entry.radii.has(radius))return entry.radii.get(radius);
 const nodes=[],lookup=new Map(),cols=Math.floor((ROOM_BOUNDS.right-ROOM_BOUNDS.left)/STEP)+1,rows=Math.floor((ROOM_BOUNDS.bottom-ROOM_BOUNDS.top)/STEP)+1;
 for(let gy=0;gy<rows;gy++)for(let gx=0;gx<cols;gx++){
  const x=ROOM_BOUNDS.left+gx*STEP,y=ROOM_BOUNDS.top+gy*STEP;
  if(!isFree(x,y,radius,obstacles))continue;
  lookup.set(gy*cols+gx,nodes.length);nodes.push({x,y,gx,gy,neighbors:[]});
 }
 for(let i=0;i<nodes.length;i++){
  const n=nodes[i];
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const j=lookup.get((n.gy+dy)*cols+n.gx+dx);
   if(j===undefined)continue;const next=nodes[j];
   if(Math.abs(next.gx-n.gx)>1)continue;
   if(lineClear(n.x,n.y,next.x,next.y,obstacles,radius))n.neighbors.push(j);
  }
 }
 const nav={nodes,radius,fields:new Map(),reachable:new Set()};
 const center=nearestNode(nav,960,585);if(center>=0){const queue=[center];nav.reachable.add(center);for(let i=0;i<queue.length;i++)for(const j of nodes[queue[i]].neighbors)if(!nav.reachable.has(j)){nav.reachable.add(j);queue.push(j);}}
 entry.radii.set(radius,nav);return nav;
}
function nearestNode(nav,x,y,reachableOnly=false){
 let best=-1,distance=Infinity;
 for(let i=0;i<nav.nodes.length;i++){
  if(reachableOnly&&!nav.reachable.has(i))continue;
  const n=nav.nodes[i],d=(n.x-x)**2+(n.y-y)**2;
  if(d<distance){distance=d;best=i;}
 }
 return best;
}
function direction(x,y,tx,ty){const length=Math.hypot(tx-x,ty-y);return length>.01?{x:(tx-x)/length,y:(ty-y)/length}:{x:0,y:0};}
export function findPathDirection(x,y,targetX,targetY,r,obstacles=[]){
 if(lineClear(x,y,targetX,targetY,obstacles,r))return direction(x,y,targetX,targetY);
 const nav=navigation(obstacles,r),target=nearestNode(nav,targetX,targetY,true);
 if(target<0)return {x:0,y:0};
 let field=nav.fields.get(target);
 if(!field){
  field=new Int32Array(nav.nodes.length).fill(-1);field[target]=0;const queue=[target];
  for(let i=0;i<queue.length;i++)for(const j of nav.nodes[queue[i]].neighbors)if(field[j]<0){field[j]=field[queue[i]]+1;queue.push(j);}
  if(nav.fields.size>=12)nav.fields.delete(nav.fields.keys().next().value);nav.fields.set(target,field);
 }
 let best=-1,bestScore=Infinity;
 // Choose a visible waypoint by remaining route length. This smooths the grid
 // route and prevents changing nearest cells from reversing at wall corners.
 for(let j=0;j<nav.nodes.length;j++){
  if(field[j]<0)continue;
  const n=nav.nodes[j],distance=Math.hypot(n.x-x,n.y-y),score=field[j]*STEP+distance;
  if(distance<2&&field[j]>0)continue;
  if(score>bestScore+.01||(Math.abs(score-bestScore)<=.01&&best>=0&&field[j]>=field[best]))continue;
  if(lineClear(x,y,n.x,n.y,obstacles,r)){best=j;bestScore=score;}
 }
 if(best<0)return {x:0,y:0};
 const n=nav.nodes[best];return direction(x,y,n.x,n.y);
}

// The avoidance parameter accepts one circle or an array of circles. It is a
// best effort when the entire free room is occupied; geometry is never ignored.
export function safePosition(preferredX,preferredY,r,obstacles=[],avoid=[]){
 const nav=navigation(obstacles,r),circles=Array.isArray(avoid)?avoid:avoid?[avoid]:[];
 const allowed=(x,y)=>circles.every(c=>Math.hypot(x-c.x,y-c.y)>r+(c.r??0));
 const x=clamp(preferredX,ROOM_BOUNDS.left+r,ROOM_BOUNDS.right-r),y=clamp(preferredY,ROOM_BOUNDS.top+r,ROOM_BOUNDS.bottom-r);
 const nearest=nearestNode(nav,x,y,true);
 if(nearest>=0&&isFree(x,y,r,obstacles)&&allowed(x,y)&&lineClear(x,y,nav.nodes[nearest].x,nav.nodes[nearest].y,obstacles,r))return {x,y};
 let best=null,distance=Infinity;
 for(const i of nav.reachable){const n=nav.nodes[i],d=(n.x-x)**2+(n.y-y)**2;if(allowed(n.x,n.y)&&d<distance){distance=d;best=n;}}
 best??=nearest>=0?nav.nodes[nearest]:null;
 if(!best)throw new Error('Room has no reachable spawn space for this body radius.');
 return {x:best.x,y:best.y};
}
