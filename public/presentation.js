const PHASES=Object.freeze({
 death:{scene:'dying',duration:1.7,next:'dead'},
 'boss-defeat':{scene:'boss-defeated',duration:1.8,next:'playing'},
 arrival:{scene:'arriving',duration:2,next:'ending'},
 credits:{scene:'credits',duration:20,next:'won'},
 'practice-victory':{scene:'celebrating',duration:1.7,next:'won'},
});

// Presentation time is independent of simulation time. The caller suspends it
// while hidden or unfocused, so returning to the window cannot skip a scene.
export class PresentationTimeline {
 constructor(){this.current=null;}
 begin(kind,details={}){
  const phase=PHASES[kind];if(!phase)throw new RangeError('Unknown presentation: '+kind);
  this.current={...details,kind,scene:phase.scene,duration:phase.duration,elapsed:0,progress:0};
  return this.current;
 }
 clear(){this.current=null;}
 advance(dt,suspended=false){
  const current=this.current;
  if(!current||suspended||!Number.isFinite(dt)||dt<=0)return null;
  current.elapsed=Math.min(current.duration,current.elapsed+Math.min(dt,.1));
  current.progress=current.elapsed/current.duration;
  if(current.progress<1-1e-9)return null;
  const next=PHASES[current.kind].next;
  if(next==='credits')this.begin('credits');else this.clear();
  return next;
 }
 skipCredits(){if(this.current?.kind!=='credits')return null;this.clear();return 'won';}
}

export function upgradeSlots(game,catalogue){
 return [...game.upgrades].map(id=>({item:catalogue.find(item=>item.id===id),source:game.comboTrial?'practice':game.upgradeSources?.[id]?.source||'earned'})).filter(entry=>entry.item);
}

export function eventSound(event){
 if(event.type==='room'){
  const fresh=typeof event.freshEncounter==='boolean'?event.freshEncounter:!event.revisit&&!event.room?.cleared;
  return fresh&&['combat','boss'].includes(event.room?.type)?'gateClose':null;
 }
 if(event.type==='cleared')return 'gateOpen';
 if(event.type==='bossDefeated')return 'bossDefeat';
 if(event.type==='heal')return event.source==='pickup'?'heal':null;
 if(event.type==='purchase')return 'pickup';
 return ['shoot','hit','kill','hurt','pickup','combo','dash','coin','death','win'].includes(event.type)?event.type:null;
}
