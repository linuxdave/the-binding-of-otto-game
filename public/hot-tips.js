export const HOT_TIP_INTERVAL=7;
export const DEFAULT_HOT_TIPS=Object.freeze([
 'Keep moving. A tiny sidestep can save a heart.',
 'Watch an enemy’s wind-up before choosing when to dash.',
 'Rocks stop shots. Water lets them fly across.',
 'Shoot cracked crates. Some hide coins.',
 'A glowing snack won’t eat itself. Walk into it to collect it.',
 'Your snacks combine. Pause to read what you’ve collected.',
 'The Combination lab lets you test two-snack experiments.',
 'Clear the room to open its doors.',
 'Need a breather? Pause whenever you like.',
 'Saving a heart can matter more than landing one extra shot.',
 'Aim with the mouse, arrow keys, or right stick.',
 'Try moving one way while aiming another.',
 'Your first snack is waiting at the entrance.',
 'Questionable snacks. Surprisingly useful life choices.',
]);

const uniqueTips=tips=>[...new Set(tips.filter(tip=>typeof tip==='string').map(tip=>tip.trim()).filter(Boolean))];
export function parseHotTips(text){
 return typeof text==='string'?uniqueTips(text.split(/\r?\n/).filter(line=>!line.trim().startsWith('#'))):[];
}

export async function loadHotTips(fetcher=globalThis.fetch){
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),4000);
 try{
  const response=await fetcher(new URL('./hot-tips.txt',import.meta.url),{cache:'no-store',signal:controller.signal});
  if(!response.ok)return [...DEFAULT_HOT_TIPS];
  const tips=parseHotTips(await response.text());
  return tips.length?tips:[...DEFAULT_HOT_TIPS];
 }catch{return [...DEFAULT_HOT_TIPS];}
 finally{clearTimeout(timeout);}
}

// Independent UI randomness: never read or advance the journey's seeded RNG.
function randomTip(){
 if(globalThis.crypto?.getRandomValues)return globalThis.crypto.getRandomValues(new Uint32Array(1))[0]/4294967296;
 return Math.random();
}

export class HotTips{
 constructor(tips=DEFAULT_HOT_TIPS,random=randomTip){
  this.random=random;this.current='';this.elapsed=0;this.setTips(tips);
 }
 setTips(tips){
  this.tips=uniqueTips(Array.isArray(tips)?tips:[]);
  if(!this.tips.length)this.tips=[...DEFAULT_HOT_TIPS];
  if(!this.tips.includes(this.current)){this.next();this.elapsed=0;}
 }
 next(){
  const choices=this.tips.filter(tip=>tip!==this.current);
  if(!choices.length)return false;
  const sample=this.random(),fraction=Number.isFinite(sample)?Math.max(0,Math.min(.9999999999,sample)):0;
  this.current=choices[Math.floor(fraction*choices.length)];return true;
 }
 advance(seconds,visible){
  if(!visible||!Number.isFinite(seconds)||seconds<=0)return false;
  this.elapsed+=seconds;
  if(this.elapsed<HOT_TIP_INTERVAL)return false;
  // A delayed frame changes the tip once instead of skipping through the list.
  this.elapsed=0;return this.next();
 }
}
