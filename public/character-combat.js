import {lineClear,ROOM_BOUNDS} from './floor.js';
import {robotHandAnchors} from './weapon-anchors.js';

const alive=e=>!e.killed&&e.hp>0&&e.spawn<=0;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

function effect(g,kind,fields,life=.2){
 g.weaponEffects.push({kind,...fields,life,maxLife:life});
 if(g.weaponEffects.length>48)g.weaponEffects.shift();
}

export function attackOrigin(g){
 const p=g.player;
 if(g.characterId==='idaho')return robotHandAnchors(p).find(hand=>hand.side===(g.weaponState.volley%2?1:-1));
 return {x:p.x+p.aimX*22,y:p.y-36+p.aimY*22};
}

// Clip a visible hand-to-bolt segment independently of projectile damage. The
// padding keeps the jagged glow outside solid cover, including after Otto moves.
export function clipHandBeam(g,from,to,padding=6){
 const dx=to.x-from.x,dy=to.y-from.y;let best={t:1,nx:0,ny:0};
 for(const obstacle of g.obstacles){
  if(obstacle.broken||obstacle.type==='water')continue;
  let near=0,far=1,nx=0,ny=0;
  for(const [p,d,min,max,axis] of [[from.x,dx,obstacle.x-padding,obstacle.x+obstacle.w+padding,'x'],[from.y,dy,obstacle.y-padding,obstacle.y+obstacle.h+padding,'y']]){
   if(Math.abs(d)<1e-9){if(p<min||p>max){far=-1;break;}continue;}
   const a=(min-p)/d,b=(max-p)/d,entry=Math.min(a,b);
   if(entry>=near){near=entry;nx=axis==='x'?-Math.sign(d):0;ny=axis==='y'?-Math.sign(d):0;}far=Math.min(far,Math.max(a,b));
  }
  if(near<=far&&far>=0&&near<=best.t)best={t:Math.max(0,near),nx,ny,obstacle};
 }
 for(const [direction,bound,origin,delta,end] of [['W',ROOM_BOUNDS.left,from.x,dx,to.x],['E',ROOM_BOUNDS.right,from.x,dx,to.x],['N',ROOM_BOUNDS.top-30,from.y,dy,to.y],['S',ROOM_BOUNDS.bottom,from.y,dy,to.y]]){
  const low=direction==='W'||direction==='N',outsideStart=low?origin<bound+padding:origin>bound-padding,outsideEnd=low?end<bound+padding:end>bound-padding;
  if(!outsideStart&&!outsideEnd)continue;
  const t=Math.abs(delta)>1e-9?clamp((bound-origin)/delta,0,1):0,side=direction==='W'||direction==='E',cross=side?from.y+dy*t:from.x+dx*t;
  const open=g.room?.cleared&&g.room.doors[direction]&&!g.bossDefeatedThisStep&&g.presentation?.kind!=='boss-defeat'&&Math.abs(cross-(side?585:960))+padding<=62;
  if(!open&&(outsideStart||t<=best.t))best={t:outsideStart?0:clamp((bound+(low?padding:-padding)-origin)/delta,0,1),nx:side?(low?1:-1):0,ny:side?0:(low?1:-1)};
 }
 return {...best,x:from.x+dx*best.t,y:from.y+dy*best.t};
}

export function tagHandShot(g,s,origin){
 if(!s||origin.side===undefined)return;
 s.handSide=origin.side;s.handX=origin.x;s.handY=origin.y;
 // Keep the launch branch stable when aiming changes or a bolt ricochets.
 // Rear-View Burp adds a second connection to the same firing hand.
 s.handBranch=s.vx*g.player.aimX+s.vy*g.player.aimY<0?'rear':'forward';
 const blocked=clipHandBeam(g,{x:g.player.x,y:g.player.y-30},origin,0);
 if(blocked.t<1&&!s.ghost)s.handObstruction=blocked;
}

export function recordHandImpact(g,s){
 if(s.fragment||s.weaponId!=='electric'||s.handSide===undefined||g.mode!=='playing'||g.bossDefeatedThisStep)return;
 effect(g,'hand-lightning',{side:s.handSide,branch:s.handBranch||'forward',x:s.handX,y:s.handY,x2:s.x,y2:s.y,color:'#a9edff',impact:true,shotId:s.id},.08);
}

export function beginAttack(g){
 const p=g.player,state=g.weaponState;state.volley++;
 if(g.characterId==='dax')effect(g,'swing',{x:p.x,y:p.y-30,angle:Math.atan2(p.aimY,p.aimX),r:180,color:g.character.color},.22);
}

export function shotProfile(g,fragment){
 const c=g.character;
 if(fragment)return {speed:570,r:7,life:1.05,damage:1.6,pierces:0,bounces:0};
 return {speed:c.shotSpeed,r:c.shotRadius,life:c.shotLife,damage:c.damage,pierces:c.pierces||0,bounces:c.bounces||0,attackKind:c.weapon==='sword'?'sweep':c.weapon};
}

export function configureCharacterShot(g,s,profile){
 s.weaponId=g.character.weapon;s.attackKind=profile.attackKind||'fragment';
 s.launchX=s.x;s.launchY=s.y;s.launchDX=s.vx;s.launchDY=s.vy;s.distanceTravelled=0;
 if(g.characterId!=='otto'&&!s.color)s.color=g.character.color;
 if(!s.fragment&&g.characterId==='kieran')s.arcaneBurst=g.weaponState.volley>0&&g.weaponState.volley%3===0;
}

export function canHitCharacterTarget(g,s,e,x,y){
 if(!s.ghost&&!lineClear(x,y,e.x,e.y-15,g.obstacles,0,true))return false;
 // A blade must leave its muzzle before it can reach around the
 // shooter. A ricochet starts a new leg, and Backfire has its own launch vector.
 if(!s.fragment&&['sweep','dagger'].includes(s.attackKind)&&s.distanceTravelled<s.r*2+30){
  if((e.x-s.launchX)*s.launchDX+(e.y-15-s.launchY)*s.launchDY<0)return false;
 }
 return true;
}

export function characterRicochet(s){
 s.launchX=s.x;s.launchY=s.y;s.launchDX=s.vx;s.launchDY=s.vy;s.distanceTravelled=0;
}

export function updateCharacterShot(g,s,dt,hostile){
 if(hostile||s.fragment||s.weaponId!=='magic'||g.upgrades.has('seek')||s.escapedRoom)return;
 const target=g.enemies.filter(e=>alive(e)&&!s.hitIds.has(e.id)&&Math.hypot(e.x-s.x,e.y-15-s.y)<430&&(s.ghost||lineClear(s.x,s.y,e.x,e.y-15,g.obstacles,2,true))).sort((a,b)=>Math.hypot(a.x-s.x,a.y-s.y)-Math.hypot(b.x-s.x,b.y-s.y))[0];
 if(!target)return;
 const speed=Math.hypot(s.vx,s.vy),a=Math.atan2(s.vy,s.vx),wanted=Math.atan2(target.y-15-s.y,target.x-s.x),delta=Math.atan2(Math.sin(wanted-a),Math.cos(wanted-a)),next=a+clamp(delta,-dt*1.1,dt*1.1);
 s.vx=Math.cos(next)*speed;s.vy=Math.sin(next)*speed;
}

export function onCharacterHit(g,s,e){
 if(s.fragment)return;
 if(s.weaponId==='electric'){
  const target=g.enemies.filter(other=>other!==e&&alive(other)&&!s.hitIds.has(other.id)&&Math.hypot(other.x-e.x,other.y-e.y)<175&&lineClear(e.x,e.y-15,other.x,other.y-15,g.obstacles,0,true)).sort((a,b)=>Math.hypot(a.x-e.x,a.y-e.y)-Math.hypot(b.x-e.x,b.y-e.y))[0];
  if(target){g.hitEnemy(target,s.damage*.38);g.metrics.electricArcs=(g.metrics.electricArcs||0)+1;g.lightnings.push({points:[{x:e.x,y:e.y-15},{x:target.x,y:target.y-15}],life:.16});if(g.lightnings.length>48)g.lightnings.shift();}
 }else if(s.weaponId==='magic'&&s.arcaneBurst&&!s.burstSpent){
  s.burstSpent=true;const r=92;effect(g,'magic-burst',{x:e.x,y:e.y-15,r,color:'#d3adff'},.3);
  for(const other of g.enemies)if(other!==e&&alive(other)&&Math.hypot(other.x-e.x,other.y-e.y)<r+other.r&&lineClear(e.x,e.y-15,other.x,other.y-15,g.obstacles,0,true))g.hitEnemy(other,s.damage*.45);
  g.metrics.magicBursts=(g.metrics.magicBursts||0)+1;
 }
}

export function updateCharacterEffects(g,dt){
 for(const effect of g.weaponEffects)effect.life-=dt;
 const impacts=g.weaponEffects.filter(effect=>effect.kind==='hand-lightning'&&effect.impact&&effect.life>0);
 g.weaponEffects=g.weaponEffects.filter(effect=>effect.kind!=='hand-lightning'&&effect.life>0);
 if(g.characterId==='idaho'&&g.mode==='playing'&&!g.bossDefeatedThisStep&&g.presentation?.kind!=='boss-defeat'){
  // One live connection per hand and launch branch: two normally, four with
  // Rear-View Burp. Forked shots and impacts cannot steal the opposite beam.
  for(const hand of robotHandAnchors(g.player))for(const branch of ['forward','rear']){
   const shot=g.shots.findLast(s=>!s.dead&&!s.fragment&&!s.escapedRoom&&s.handSide===hand.side&&(s.handBranch||'forward')===branch);
   const impact=impacts.findLast(e=>e.side===hand.side&&(e.branch||'forward')===branch),target=shot||impact;if(!target)continue;
   const end=clipHandBeam(g,hand,shot||{x:impact.x2,y:impact.y2});
   effect(g,'hand-lightning',{side:hand.side,branch,x:hand.x,y:hand.y,x2:end.x,y2:end.y,color:'#a9edff',impact:!shot,shotId:shot?.id??impact.shotId},shot?.06:impact.life);
  }
 }
 g.weaponEffects=g.weaponEffects.slice(-48);
}
