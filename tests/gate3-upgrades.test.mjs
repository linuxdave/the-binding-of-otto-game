import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../public/model.js';
import {UPGRADES,COMBINATIONS,onCollect} from '../public/upgrades.js';
const DT=1/120;
function quiet(ids=[]){const g=new Game(8107);g.room.obstacles=[];g.room.doors={};g.player.fireCD=0;g.player.invuln=100;g.upgrades=new Set(ids);for(const id of ids)onCollect(g,id);return g;}
function advance(g,seconds,input={}){for(let i=0;i<Math.round(seconds/DT);i++)g.update(DT,typeof input==='function'?input(i):input);}
function target(g,x=1250,y=629,hp=100){const e=g.spawnEnemy('spitter',x,y,0);Object.assign(e,{x,y,hp,maxHp:hp,phase:'recover',timer:1000});return e;}
function hit(g,e){const s=g.addShot(e.x,e.y-15,0);g.shotHit(s,e);s.dead=true;return s;}
const wall={id:'test-rock',type:'rock',x:1100,y:400,w:100,h:430,broken:false};

test('catalog contains exactly thirty unique upgrades and ten valid two-item practice combinations',()=>{
 assert.equal(UPGRADES.length,30);assert.equal(new Set(UPGRADES.map(u=>u.id)).size,30);
 assert.deepEqual(UPGRADES.slice(0,12).map(u=>u.id),['fork','soda','hot','rubber','seek','split','thunder','static','pepper','giant','orbit','leech']);
 assert.equal(COMBINATIONS.length,10);
 for(const pair of COMBINATIONS){assert.equal(pair.ids.length,2);for(const id of pair.ids)assert.ok(UPGRADES.some(u=>u.id===id));}
 for(let trial=1;trial<=10;trial++){const g=new Game(500+trial);g.reset(trial,500+trial);assert.deepEqual([...g.upgrades],COMBINATIONS[trial-1].ids);assert.equal(g.floor.rooms.length,1);assert.equal(g.reward,null);}
});

test('Frosty Pop slows on impact and freezes after three real hits',()=>{
 const g=quiet(['chill']),e=target(g);hit(g,e);assert.ok(e.slow>1);assert.equal(e.frozen||0,0);
 hit(g,e);hit(g,e);assert.ok(e.frozen>=.69);assert.equal(g.metrics.freezes,1);
 const x=e.x;g.update(DT);assert.equal(e.x,x,'frozen enemy does not move');
});

test('Crystal Crunch works alone on its fourth main hit and cannot recursively split its fragments',()=>{
 const g=quiet(['shatter']),e=target(g);for(let i=0;i<3;i++)hit(g,e);assert.equal(g.metrics.shatters||0,0);hit(g,e);
 const crystals=g.shots.filter(s=>s.kind==='crystal');assert.equal(crystals.length,2);assert.ok(crystals.every(s=>s.pierces>=1));
 for(const s of crystals)g.shotHit(s,e);assert.equal(g.metrics.shatters,1);
});

test('Belly Magnet moves nearby enemies toward the aimed gathering point without pulling through cover',()=>{
 const g=quiet(['magnet']),e=target(g,1260,650);advance(g,.25);assert.ok(e.x<1260);
 const blocked=quiet(['magnet']);blocked.room.obstacles=[wall];const other=target(blocked,1290,650);advance(blocked,.25);assert.equal(other.x,1290);
});

test('Echo Chamber repeats every third volley and drops pending echoes when changing rooms',()=>{
 const g=quiet(['echo']);g.shoot();g.shoot();g.shoot();assert.equal(g.shots.length,3);advance(g,.2);
 assert.equal(g.metrics.echoShots,1);assert.ok(g.shots.some(s=>s.kind==='echo'));
 g.shoot();g.shoot();g.shoot();g.enterRoom(g.floor.treasureId);advance(g,.3);assert.equal(g.metrics.echoShots,1,'old-room echo cannot appear inside the next room');
});

test('Toxic Pickle deals lingering damage and leaves exactly one capped cloud after a poisoned kill',()=>{
 const g=quiet(['venom']),e=target(g);hit(g,e);const hp=e.hp;advance(g,.6);assert.ok(e.hp<hp);assert.ok(g.metrics.poisonDamage>.3);
 g.kill(e);assert.equal(g.hazards.filter(h=>h.kind==='venom').length,1);g.kill(e);assert.equal(g.hazards.length,1);
});

test('Ghost Pepper sends actual shots through interior rock while normal acid stops',()=>{
 const base=quiet(),ghost=quiet(['ghost']);for(const g of [base,ghost])g.room.obstacles=[wall];
 const a=target(base,1310,629),b=target(ghost,1310,629);base.shoot();ghost.shoot();advance(base,.7);advance(ghost,.7);
 assert.equal(a.hp,100);assert.ok(b.hp<100);assert.equal(ghost.obstacles[0].broken,false);
});

test('Swamp Gas leaves damaging hazards along a real dash',()=>{
 const g=quiet(['trail']),e=target(g,985,665);g.update(DT,{dash:true,moveX:1});assert.ok(g.hazards.length>0);assert.ok(e.hp<100);
 advance(g,.2,{moveX:1});assert.ok(g.hazards.length>=2);assert.ok(g.hazards.every(h=>h.owner==='player'&&h.kind==='gas'));
});

test('Cactus Sneakers increase movement and shorten the real dash cooldown',()=>{
 const base=quiet(),boots=quiet(['boots']);advance(base,.2,{moveX:1});advance(boots,.2,{moveX:1});assert.ok(boots.player.vx/base.player.vx>1.14);
 base.update(DT,{dash:true});boots.update(DT,{dash:true});assert.ok(Math.abs(boots.player.dashCD/base.player.dashCD-.65)<1e-9);
});

test('Needle Noodles pierce three enemies with one narrower shot',()=>{
 const g=quiet(['needle']),targets=[1110,1220,1330].map(x=>target(g,x,629));g.shoot();assert.equal(g.shots[0].r,7);advance(g,.7);
 assert.deepEqual(targets.map(e=>e.hp),[98,98,98]);
});

test('Rear-View Burp fires backward and mirrors the extra Forked Tongue streams',()=>{
 const g=quiet(['backfire']);g.shoot();assert.equal(g.shots.length,2);assert.ok(g.shots.some(s=>s.vx<0));
 const fork=quiet(['backfire','fork']);fork.shoot();assert.equal(fork.shots.length,6);assert.equal(fork.shots.filter(s=>s.vx<0).length,3);
});

test('Coiled Colon charges a whole volley, then spends the charge once',()=>{
 const g=quiet(['coil','fork']);advance(g,1.6);g.shoot();assert.ok(g.shots.every(s=>s.damage>4.4&&s.r>15));
 g.shots=[];g.shoot();assert.ok(g.shots.every(s=>s.damage===2));
});

test('Honey Hiccup creates a slowing, damaging patch and pays a firing-rate tradeoff',()=>{
 const g=quiet(['honey']),e=target(g);hit(g,e);const hp=e.hp;g.update(DT);assert.ok(e.slow>0);assert.ok(e.hp<hp);assert.equal(g.hazards[0].kind,'honey');
 const base=quiet();base.shoot();g.shoot();assert.ok(g.player.fireCD>base.player.fireCD);
});

test('Balloon Belly adds and fills exactly two containers; a new run removes them',()=>{
 const g=quiet(['balloon']);assert.equal(g.player.maxHp,8);assert.equal(g.player.hp,8);onCollect(g,'balloon');assert.equal(g.player.maxHp,8);
 const base=quiet();advance(g,.2,{moveX:1});advance(base,.2,{moveX:1});assert.ok(g.player.vx<base.player.vx);
 g.reset(0,900);assert.equal(g.player.maxHp,6);assert.equal(g.player.hp,6);
});

test('Panic Pop makes twelve return shots that can hit a nearby enemy after real damage',()=>{
 const g=quiet(['panic']),e=target(g,1060,640);g.player.invuln=0;assert.equal(g.hurt(),true);assert.equal(g.shots.length,12);advance(g,.3);assert.ok(e.hp<100);
});

test('Second Skin extends real post-hit protection beyond the usual damage window',()=>{
 const g=quiet(['shell']),base=quiet();for(const model of [g,base]){model.player.invuln=0;model.hurt();advance(model,1.2);}
 assert.equal(g.hurt(),false);assert.equal(base.hurt(),true);
});

test('Emergency Juice rescues a low-health player once per world and cannot undo fatal damage',()=>{
 const g=quiet(['reserve']);g.player.hp=3;g.player.invuln=0;g.hurt();assert.equal(g.player.hp,4);
 g.player.hp=3;g.player.invuln=0;g.hurt();assert.equal(g.player.hp,2);
 g.worldIndex=1;g.player.hp=3;g.player.invuln=0;g.hurt();assert.equal(g.player.hp,4);
 g.worldIndex=2;g.player.hp=1;g.player.invuln=0;g.hurt();assert.equal(g.mode,'dead');assert.equal(g.player.hp,0);
});

test('Meteor Mint makes every fifth volley visibly larger, faster, piercing, and stronger',()=>{
 const g=quiet(['comet']);let normal;
 for(let i=1;i<=5;i++){g.shots=[];g.shoot();if(i===1)normal={...g.shots[0]};if(i<5)assert.notEqual(g.shots[0].kind,'comet');}
 const meteor=g.shots[0];assert.equal(meteor.kind,'comet');assert.ok(meteor.damage>normal.damage*1.8);assert.ok(meteor.r>normal.r*1.6);assert.ok(meteor.vx>normal.vx*1.2);assert.ok(meteor.pierces>=2);
});

test('Spit Sponge destroys nearby hostile spit and fires back with a bounded cooldown',()=>{
 const g=quiet(['siphon']);target(g);const spit=()=>({x:g.player.x+80,y:g.player.y-20,vx:0,vy:0,r:10,life:4});
 g.hostile.push(spit());g.update(DT);assert.equal(g.hostile.length,0);assert.equal(g.metrics.spitReturned,1);assert.ok(g.shots.some(s=>s.kind==='siphon'));
 g.hostile.push(spit());g.update(DT);assert.equal(g.hostile.length,1);assert.equal(g.metrics.spitReturned,1);
});

test('Deep-Freeze Crunch turns the first chilled hit into six crystals and more than double damage',()=>{
 const single=quiet(['shatter']),pair=quiet(['chill','shatter']),a=target(single),b=target(pair);hit(single,a);hit(pair,b);
 assert.equal(100-a.hp,2);assert.equal(100-b.hp,5.5);assert.equal(single.shots.filter(s=>s.kind==='crystal').length,0);assert.equal(pair.shots.filter(s=>s.kind==='crystal').length,6);
});

test('The Mucus Moon damages foes beyond the original orbit and makes a larger shield',()=>{
 const single=quiet(['orbit']),pair=quiet(['orbit','magnet']),a=target(single,1082,641),b=target(pair,1082,641);single.update(DT);pair.update(DT);
 assert.equal(a.hp,100);assert.equal(b.hp,98.3);assert.equal(pair.orbitals[0].r,17);assert.ok(Math.hypot(pair.orbitals[0].x-pair.player.x,pair.orbitals[0].y-(pair.player.y-24))>121);
});

test('An Echo Too Big repeats Big Gulp volleys at 95 percent instead of the usual 70 percent',()=>{
 function volley(ids){const g=quiet(ids),e=target(g,1210,629,1000);g.shoot();g.shoot();g.shoot();advance(g,.8);return 1000-e.hp;}
 const echo=volley(['echo']),big=volley(['giant']),pair=volley(['echo','giant']);
 assert.ok(Math.abs(echo-7.4)<1e-8);assert.ok(Math.abs(big-10.2)<1e-8);assert.ok(Math.abs(pair-13.43)<1e-8);
});

test('Pickle Plague makes larger clouds that reach and damage an otherwise safe neighboring foe',()=>{
 function cloud(ids){const g=quiet(ids),e=target(g,1200,629),other=target(g,1335,629);hit(g,e);g.kill(e);const radius=g.hazards[0].r;g.update(DT);return {radius,damage:100-other.hp};}
 const single=cloud(['venom']),pair=cloud(['venom','fork']);assert.equal(single.radius,92);assert.equal(pair.radius,145);assert.equal(single.damage,0);assert.ok(Math.abs(pair.damage-.85)<1e-8);
});

test('Haunted Stomach finds and hits an off-axis foe behind stone when neither single item can',()=>{
 function shot(ids){const g=quiet(ids);g.room.obstacles=[wall];const e=target(g,1310,710);g.shoot();advance(g,.9);return 100-e.hp;}
 assert.equal(shot(['ghost']),0);assert.equal(shot(['seek']),0);assert.ok(shot(['ghost','seek'])>=2);
});

test('The Gas Express reaches a wider target and leaves substantially longer-lived dash damage',()=>{
 function dash(ids){const g=quiet(ids),e=target(g,970,744);g.update(DT,{moveX:1,dash:true});return {damage:100-e.hp,hazard:g.hazards[0],cooldown:g.player.dashCD};}
 const single=dash(['trail']),pair=dash(['trail','boots']);assert.equal(single.damage,0);assert.ok(pair.damage>.79);assert.ok(pair.hazard.r>single.hazard.r*1.4);assert.ok(pair.hazard.life>single.hazard.life*1.5);assert.ok(pair.cooldown<single.cooldown*.66);
});

test('a demanding seven-item build remains bounded and reset discards temporary upgrade state',()=>{
 const g=quiet(['fork','soda','chill','shatter','echo','giant','venom']);
 for(let i=0;i<48;i++)target(g,1120+(i%8)*65,420+Math.floor(i/8)*70,40);
 advance(g,2,{fire:true,aimX:1,aimY:0});
 assert.ok(g.shots.length<=300);assert.ok(g.enemies.length<=48);assert.ok(g.particles.length<=650);assert.ok(g.hazards.length<=32);assert.ok(g.metrics.shatters>0);
 g.reset(0,13);g.room.obstacles=[];g.player.fireCD=0;g.shoot();advance(g,.3);assert.equal(g.metrics.echoShots||0,0);assert.equal(g.upgrades.size,0);assert.equal(g.player.maxHp,6);
 const crowded=quiet(['venom','fork']);for(let i=0;i<48;i++){const e=target(crowded,1100+(i%8)*60,420+Math.floor(i/8)*70);e.venomTime=2;crowded.kill(e);}assert.equal(crowded.hazards.length,32);
});
