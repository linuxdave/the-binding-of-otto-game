import {menuIcon} from './menu-icons.js';

const frame=(id,title,caption,alt,duration=4)=>Object.freeze({id,title,caption,alt,duration,src:`assets/story/${id}.png`});
export const INTRO_STORY=Object.freeze([
 frame('pool','A sunny afternoon','Otto was playing by the pool at his Tucson home.','Otto enjoys a sunny afternoon beside the pool at his Tucson house.'),
 frame('cactus','Something new','A strange new cactus had appeared beside the yard.','Otto discovers an unfamiliar cactus growing near his yard.'),
 frame('fruit','One little snack','Its glowing fruit looked like the perfect snack.','Otto takes a bite of the strange cactus’s glowing magic fruit.'),
 frame('tummy','A very bad idea','One bite gave Otto a very unhappy tummy.','Otto holds his upset stomach after eating the magical fruit.'),
 frame('launch','Lift-off!','A massive fart launched Otto straight into the sky.','A huge cartoon fart launches a surprised Otto high above his home.'),
 frame('cave','A long way from home','He landed beside a distant cave, very far from home.','Otto lands outside a mysterious cave in an unfamiliar landscape.'),
]);
export const ENDING_STORY=Object.freeze([
 frame('home','Home, at last','At last, the long, strange adventure led back home.','A warm homecoming at Otto’s Tucson house and pool.',6),
]);

// A pure, caller-driven clock. Suspension never accumulates time and a late
// frame can advance only one scene. Completion remains terminal until replay.
export class StorySequence{
 constructor(kind='intro'){
  if(!['intro','ending'].includes(kind))throw new RangeError('Unknown story: '+kind);
  this.kind=kind;this.frames=kind==='intro'?INTRO_STORY:ENDING_STORY;
  this.index=0;this.elapsed=0;this.paused=false;this.complete=false;this.skipped=false;
 }
 get current(){return this.frames[this.index];}
 get state(){
  const duration=this.current.duration,progress=Math.min(1,this.elapsed/duration);
  return {kind:this.kind,index:this.index,total:this.frames.length,elapsed:this.elapsed,duration,progress,totalProgress:this.complete?1:(this.index+progress)/this.frames.length,paused:this.paused,complete:this.complete,skipped:this.skipped};
 }
 advance(dt,{suspended=false}={}){
  if(this.complete||this.paused||suspended||!Number.isFinite(dt)||dt<=0)return false;
  this.elapsed=Math.min(this.current.duration,this.elapsed+dt);
  if(this.elapsed<this.current.duration-1e-9)return false;
  return this.next();
 }
 next(){
  if(this.complete)return false;
  if(this.index<this.frames.length-1){this.index++;this.elapsed=0;}
  else{this.elapsed=this.current.duration;this.complete=true;}
  return true;
 }
 previous(){
  if(this.complete||this.index===0)return false;
  this.index--;this.elapsed=0;return true;
 }
 pause(){if(this.complete||this.paused)return false;this.paused=true;return true;}
 resume(){if(this.complete||!this.paused)return false;this.paused=false;return true;}
 replay(){
  const changed=this.index!==0||this.elapsed!==0||this.complete;
  this.index=0;this.elapsed=0;this.complete=false;this.skipped=false;
  return changed;
 }
 skip(){if(this.complete)return false;this.complete=true;this.skipped=true;return true;}
}

const escape=value=>String(value).replace(/[&<>"]/g,character=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[character]));
const action=(name,label,icon,{primary=false,disabled=false}={})=>`<button class="${primary?'primary':'secondary'} illustrated-button" data-action="story-${name}"${disabled?' disabled':''}>${menuIcon(icon)}<span class="menu-button-copy">${escape(label)}</span></button>`;

// No DOM writes or event handlers: the game owns focus, image-error handling,
// input, audio and what follows completion. Pass animate:false on a pause-only
// rerender to keep the current illustration steady.
export function storyMarkup(sequence,{animate=true}={}){
 const current=sequence.current,state=sequence.state,intro=state.kind==='intro';
 const pause=action('pause',state.paused?'Resume':'Pause',state.paused?'play':'pause');
 const controls=intro?
  action('previous','Previous','back',{disabled:state.index===0})+pause+
  action('next',state.index===state.total-1?'Let’s go':'Continue','next',{primary:true})+
  action('skip','Skip story','next'):
  pause+action('skip','Credits','credits',{primary:true});
 return `<section class="story-screen${state.paused?' is-paused':''}${animate?' story-reveal':''}" data-frame="${current.id}" data-kind="${state.kind}" aria-label="${intro?'Otto’s origin story':'Homecoming'}"><header class="story-header"><p class="story-eyebrow">${intro?'OTTO’S VERY BAD SNACK':'HOME, AT LAST'}</p>${intro?`<span class="story-position" aria-label="Scene ${state.index+1} of ${state.total}">${state.index+1} / ${state.total}</span>`:''}</header><div class="story-illustration"><div class="story-scene-fallback" aria-hidden="true"><strong>${escape(current.title)}</strong></div><img class="story-image" src="${current.src}" alt="${escape(current.alt)}" decoding="async"></div><p class="story-caption" role="status" aria-atomic="true">${escape(current.caption)}</p><div class="story-actions">${controls}</div></section>`;
}
