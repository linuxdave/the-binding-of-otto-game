import test from 'node:test';
import assert from 'node:assert/strict';
import {ROOM_BOUNDS,DIRECTIONS,generateFloor,isFree,moveBody,lineClear,findPathDirection,safePosition} from '../public/floor.js';

const shape=(type,x,y,w,h)=>({id:'test',type,x,y,w,h,hp:type==='breakable'?4:Infinity,broken:false});
const layouts=new Map();

test('750 seeded floors across three worlds have 12–16 connected rooms, branches, and exactly two reward rooms',()=>{
 const fingerprints=new Set(),counts=new Set();
 for(let world=0;world<3;world++)for(let seed=1;seed<=250;seed++){
  const floor=generateFloor(seed*17077,world),byId=new Map(floor.rooms.map(r=>[r.id,r]));
  assert.equal(floor.worldIndex,world);assert.equal(floor.worldId,['cave','desert','city'][world]);
  assert.ok(floor.rooms.length>=12&&floor.rooms.length<=16);counts.add(floor.rooms.length);
  assert.equal(floor.rooms.filter(r=>r.type==='start').length,1);
  assert.equal(floor.rooms.filter(r=>r.type==='treasure').length,1);
  assert.equal(floor.rooms.filter(r=>r.type==='boss').length,1);
  assert.notEqual(floor.treasureId,floor.bossId);
  assert.ok(Object.keys(byId.get(floor.startId).doors).length>=3);
  assert.equal(Object.keys(byId.get(floor.treasureId).doors).length,1,'treasure ends its own branch');
  assert.equal(Object.keys(byId.get(floor.bossId).doors).length,1,'boss ends a branch');
  assert.ok(byId.get(floor.bossId).depth>=3);
  const visited=new Set([floor.startId]),queue=[floor.startId];
  for(let i=0;i<queue.length;i++)for(const [direction,id] of Object.entries(byId.get(queue[i]).doors)){
   const current=byId.get(queue[i]),next=byId.get(id),d=DIRECTIONS[direction];
   assert.ok(next);assert.equal(next.doors[d.opposite],current.id);
   assert.equal(next.gx,current.gx+d.dx);assert.equal(next.gy,current.gy+d.dy);
   if(!visited.has(id)){visited.add(id);queue.push(id);}
  }
  assert.equal(visited.size,floor.rooms.length);
  assert.ok(new Set(floor.rooms.filter(r=>r.type==='combat').map(r=>r.pattern)).size>=8);
  for(const room of floor.rooms){
   assert.equal(room.rewardClaimed,false);assert.equal(room.worldIndex,world);assert.equal(room.worldId,floor.worldId);
   const signature=JSON.stringify(room.obstacles.map(o=>[o.type,o.x,o.y,o.w,o.h]));
   layouts.set(signature,room.obstacles);
  }
  fingerprints.add(JSON.stringify([floor.worldId,floor.rooms.map(r=>[r.id,r.type,r.pattern,r.doors])]));
 }
 assert.equal(fingerprints.size,750);assert.equal(counts.size,5);
 assert.deepEqual(generateFloor('otto'),generateFloor('otto'),'seed repeats exactly');
});

// Independently flood a clearance grid, checking each pattern and reflection
// produced by the 250 floors. All four approaches are checked, even absent doors.
test('all generated obstacle variations connect every doorway and the reward for player and boss bodies',()=>{
 assert.ok(layouts.size>=30);
 for(const obstacles of layouts.values())for(const radius of [23,31,56]){
  const points=[],lookup=new Map(),step=40,cols=40;
  for(let gy=0;gy<=17;gy++)for(let gx=0;gx<=39;gx++){
   const x=180+gx*step,y=245+gy*step;
   if(isFree(x,y,radius,obstacles)){lookup.set(gy*cols+gx,points.length);points.push({x,y,gx,gy});}
  }
  const nearest=(x,y)=>points.reduce((best,p,i)=>(p.x-x)**2+(p.y-y)**2<(points[best].x-x)**2+(points[best].y-y)**2?i:best,0);
  const center=nearest(960,580),visited=new Set([center]),queue=[center];
  for(let i=0;i<queue.length;i++){
   const p=points[queue[i]];
   for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const next=lookup.get((p.gy+dy)*cols+p.gx+dx);
    if(next===undefined||visited.has(next))continue;
    const n=points[next];if(Math.abs(n.gx-p.gx)>1)continue;
    if(!lineClear(p.x,p.y,n.x,n.y,obstacles,radius))continue;
    visited.add(next);queue.push(next);
   }
  }
  for(const [x,y] of [[960,245+radius],[960,925-radius],[180+radius,585],[1740-radius,585],[960,580]]){
   assert.ok(isFree(x,y,radius,obstacles),`approach ${x},${y} clear for r${radius}`);
   assert.ok([...visited].some(i=>lineClear(x,y,points[i].x,points[i].y,obstacles,radius)),`approach ${x},${y} reachable for r${radius}: ${JSON.stringify(obstacles)}`);
  }
  for(let x=300;x<1700;x+=173)for(let y=300;y<900;y+=131){
   const p=safePosition(x,y,radius,obstacles);
   assert.ok(isFree(p.x,p.y,radius,obstacles));
   assert.ok([...visited].some(i=>lineClear(p.x,p.y,points[i].x,points[i].y,obstacles,radius)),`spawn reachable for r${radius}`);
  }
 }
});

test('swept movement stops even a very long dash, slides, and respects room edges',()=>{
 for(const type of ['rock','water','breakable']){
  const obstacles=[shape(type,800,400,10,300)],body={x:500,y:500,r:23};
  const hit=moveBody(body,900,120,obstacles);
  assert.ok(hit.hitX);assert.ok(body.x<=777.01);assert.ok(body.y>610);
  assert.ok(isFree(body.x,body.y,body.r,obstacles));
 }
 const body={x:960,y:580,r:31};moveBody(body,10000,-10000,[]);
 assert.equal(body.x,ROOM_BOUNDS.right-body.r);assert.equal(body.y,ROOM_BOUNDS.top+body.r);
});

test('shots cross pools, hit solid cover, and broken pots release both movement and shots',()=>{
 for(const type of ['rock','water','breakable']){
  const obstacles=[shape(type,800,400,100,300)];
  assert.equal(lineClear(500,500,1200,500,obstacles),false);
  assert.equal(lineClear(500,500,1200,500,obstacles,0,true),type==='water');
  assert.equal(lineClear(500,395,1200,395,obstacles,10,true),type==='water','projectile radius counts');
  if(type==='breakable'){
   safePosition(850,500,31,obstacles); // Populate cache before changing state.
   obstacles[0].hp=0;obstacles[0].broken=true;
   assert.equal(lineClear(500,500,1200,500,obstacles,0,true),true);
   assert.equal(isFree(850,500,31,obstacles),true);
   assert.deepEqual(safePosition(850,500,31,obstacles),{x:850,y:500});
  }
 }
});

test('enemy navigation routes around cover and water without clipping or remaining trapped',()=>{
 for(const type of ['rock','water','breakable']){
  const obstacles=[shape(type,820,375,170,300)],body={x:640,y:520,r:31},target={x:1220,y:520};
  let reached=false;
  for(let tick=0;tick<450;tick++){
   const steering=findPathDirection(body.x,body.y,target.x,target.y,body.r,obstacles);
   moveBody(body,steering.x*8,steering.y*8,obstacles);
   assert.ok(isFree(body.x,body.y,body.r,obstacles));
   if(Math.hypot(body.x-target.x,body.y-target.y)<15){reached=true;break;}
  }
  assert.ok(reached,`${type} route should finish`);
 }
});

test('safe positions avoid occupied circles and obstacle state belongs to only its own floor',()=>{
 const a=generateFloor(491),b=generateFloor(491);
 const obstacle=a.rooms.flatMap(r=>r.obstacles).find(o=>o.type==='breakable');
 obstacle.broken=true;
 assert.equal(b.rooms.flatMap(r=>r.obstacles).find(o=>o.id===obstacle.id).broken,false);
 const p=safePosition(960,580,31,[],{x:960,y:580,r:150});
 assert.ok(Math.hypot(p.x-960,p.y-580)>181);
});

test('complete routes across every world variation avoid rounded-corner stalls',()=>{
 const variants=new Map();
 for(let world=0;world<3;world++)for(let seed=0;seed<100;seed++)for(const room of generateFloor(seed*11377,world).rooms){
  const key=JSON.stringify(room.obstacles.map(({x,y,w,h,type})=>[x,y,w,h,type]));
  variants.set(key,room);
 }
 let routes=0;
 for(const room of variants.values())for(const r of [23,31,56])for(const [ax,ay,bx,by] of [[300,350,1590,820],[1590,350,300,820],[960,300,960,860],[240,585,1680,585],[500,450,1340,750]]){
  const obstacles=room.obstacles,body={...safePosition(ax,ay,r,obstacles),r},target=safePosition(bx,by,r,obstacles);
  let reached=false;
  for(let tick=0;tick<650;tick++){
   const steering=findPathDirection(body.x,body.y,target.x,target.y,r,obstacles);
   moveBody(body,steering.x*6,steering.y*6,obstacles);
   assert.ok(isFree(body.x,body.y,r,obstacles));
   if(Math.hypot(body.x-target.x,body.y-target.y)<14){reached=true;break;}
  }
  assert.ok(reached,`${room.pattern}, radius ${r}: route from ${ax},${ay} to ${target.x},${target.y}`);
  routes++;
 }
 assert.ok(variants.size>=145);assert.equal(routes,variants.size*15);
});
