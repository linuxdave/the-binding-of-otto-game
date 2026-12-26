import test from 'node:test';
import assert from 'node:assert/strict';
import {PresentationTimeline,upgradeSlots,eventSound} from '../public/presentation.js';

const advance=(timeline,seconds)=>{let next=null;for(let i=0;i<Math.round(seconds/.05);i++)next=timeline.advance(.05)||next;return next;};

test('death and boss defeat preserve their dramatic delay before menus or rewards resume',()=>{
 const timeline=new PresentationTimeline(),boss={id:7,name:'Prickly Pear',x:960,y:420};
 timeline.begin('death');assert.equal(advance(timeline,1.65),null);
 assert.equal(timeline.current.scene,'dying');assert.equal(advance(timeline,.05),'dead');assert.equal(timeline.current,null);
 timeline.begin('boss-defeat',{boss});assert.deepEqual(timeline.current.boss,boss);
 assert.equal(advance(timeline,1.75),null);assert.equal(advance(timeline,.05),'playing');
});

test('home arrival hands off to the illustrated ending before credits; practice never enters home credits',()=>{
 const timeline=new PresentationTimeline();timeline.begin('arrival');
 assert.equal(advance(timeline,1.95),null);assert.equal(advance(timeline,.05),'ending');
 assert.equal(timeline.current,null);timeline.begin('credits');
 assert.equal(timeline.current.kind,'credits');assert.equal(advance(timeline,19.95),null);
 assert.equal(advance(timeline,.05),'won');
 timeline.begin('practice-victory');assert.equal(advance(timeline,1.7),'won');assert.equal(timeline.current,null);
});

test('hidden time, invalid clocks, and long catch-up frames cannot skip a presentation',()=>{
 const timeline=new PresentationTimeline();timeline.begin('arrival');
 timeline.advance(60,true);timeline.advance(Infinity);timeline.advance(NaN);timeline.advance(-1);
 assert.equal(timeline.current.elapsed,0);
 timeline.advance(60);assert.equal(timeline.current.elapsed,.1);
 assert.equal(timeline.skipCredits(),null,'death and arrival cannot be skipped accidentally');
 timeline.begin('credits');advance(timeline,8);timeline.begin('credits');assert.equal(timeline.current.progress,0,'replay starts at the beginning');
 assert.equal(timeline.skipCredits(),'won');assert.equal(timeline.skipCredits(),null,'skip completes only once');
 timeline.begin('death');timeline.clear();assert.equal(advance(timeline,2),null,'a new run cancels stale transitions');
});

test('loadout contains only acquired upgrades, without reserved or empty slots',()=>{
 const catalogue=Array.from({length:9},(_,i)=>({id:'snack'+i}));
 const game={upgrades:new Set(catalogue.map(u=>u.id)),starterId:'snack0',upgradeSources:{snack7:{source:'shop'},snack8:{source:'shop'}}};
 const slots=upgradeSlots(game,catalogue);
 assert.equal(slots.length,9);assert.deepEqual(new Set(slots.map(s=>s.item.id)),game.upgrades);
 assert.equal(slots.filter(s=>s.source==='shop').length,2);
 game.upgrades.delete('snack0');assert.equal(upgradeSlots(game,catalogue).length,8,'a skipped starter leaves no empty slot');
 game.upgrades.clear();assert.deepEqual(upgradeSlots(game,catalogue),[]);
 game.comboTrial=1;game.upgrades=new Set(['snack2','snack5']);assert.equal(upgradeSlots(game,catalogue).length,2);
});

test('sound cues distinguish actual heart consumption and first combat gates',()=>{
 assert.equal(eventSound({type:'heal',source:'pickup'}),'heal');
 assert.equal(eventSound({type:'heal',source:'world'}),null);assert.equal(eventSound({type:'heal'}),null);
 for(const type of ['start','treasure'])assert.equal(eventSound({type:'room',room:{type,cleared:true}}),null);
 assert.equal(eventSound({type:'room',room:{type:'combat',cleared:false}}),'gateClose');
 assert.equal(eventSound({type:'room',revisit:true,room:{type:'combat',cleared:false}}),null);
 assert.equal(eventSound({type:'room',room:{type:'boss',cleared:true}}),null);
 assert.equal(eventSound({type:'room',freshEncounter:true,room:{type:'combat',cleared:true}}),'gateClose','entry snapshot survives later room mutation');
 assert.equal(eventSound({type:'room',freshEncounter:false,room:{type:'combat',cleared:false}}),null,'an existing encounter does not close the gates again');
 for(const [type,sound] of [['cleared','gateOpen'],['coin','coin'],['dash','dash'],['bossDefeated','bossDefeat'],['death','death'],['win','win']])assert.equal(eventSound({type}),sound);
});
