import {CHARACTERS,getCharacter} from './characters.js';
import {drawCharacterPortrait} from './character-art.js';
import {portraitAsset} from './portrait-assets.js';
import {menuIcon} from './menu-icons.js';

const esc=value=>String(value).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const portrait=(id,size='')=>{const asset=portraitAsset(id);return '<img class="character-portrait portrait-image '+size+'" width="240" height="240" src="'+asset.src+'" alt="'+esc(asset.alt)+'" draggable="false" decoding="async">';};
const wardrobePreview=(id,cosmetics)=>'<canvas class="character-portrait large" width="240" height="240" data-character="'+id+'" data-cosmetics="'+esc(JSON.stringify(cosmetics))+'" aria-label="'+esc(getCharacter(id).name)+' wearing the selected hats, outfits and effects"></canvas>';
const iconLabel=(icon,content,options={})=>menuIcon(icon,options)+'<span class="menu-button-copy">'+content+'</span>';
const meter=entry=>entry.unlocked?'UNLOCKED':Math.min(entry.current,entry.target)+' / '+entry.target;
const weaponName={acid:'Acid',electric:'Lightning',sword:'Huge sword',magic:'Magic wand',dagger:'Throwing daggers',shell:'Shell shot'};

export function characterMenu(persistence,previewId){
 const progress=persistence.getUnlockProgress(),hero=getCharacter(previewId),entry=progress.characters.find(c=>c.id===hero.id),available=entry.unlocked;
 const cards=CHARACTERS.map(c=>{const unlock=progress.characters.find(e=>e.id===c.id);return '<button class="character-card '+(c.id===hero.id?'chosen ':'')+(unlock.unlocked?'':'locked')+'" data-action="character-'+c.id+'" aria-pressed="'+(c.id===hero.id)+'">'+portrait(c.id)+'<strong>'+esc(c.name)+'</strong><small>'+esc(unlock.unlocked?weaponName[c.weapon]:unlock.condition)+'</small><span class="collection-status">'+(c.id===persistence.selectedCharacter?'SELECTED':meter(unlock))+'</span></button>';}).join('');
 return '<div class="panel collection-panel"><div class="kicker">THE LONG WAY HOME</div><h1>Choose your adventurer.</h1><div class="roster-layout"><div class="character-grid">'+cards+'</div><div class="character-detail">'+portrait(hero.id,'large')+'<h2>'+esc(hero.name)+'</h2><p class="weapon-name">'+weaponName[hero.weapon]+'</p><p>'+esc(hero.trait)+'</p><div class="character-health" aria-label="'+hero.hp+' hearts">'+Array.from({length:hero.hp},()=>'<i class="heart"></i>').join('')+'</div>'+(!available?'<p class="unlock-condition">'+esc(entry.condition)+'<small>'+meter(entry)+'</small></p>':'<p class="unlock-condition">Ready for a new journey.</p>')+'<div class="menu-stack"><button class="primary illustrated-button" data-action="character-start" '+(!available?'disabled':'')+'>'+iconLabel('play','PLAY AS '+esc(hero.name))+'</button><button class="secondary illustrated-button" data-action="wardrobe" '+(!available?'disabled':'')+'>'+iconLabel('wardrobe','Hats, outfits &amp; effects')+'</button></div></div></div><div class="collection-footer"><p>Unlocks stay with you. Practice does not count.</p><button class="secondary illustrated-button" data-action="back">'+iconLabel('back','BACK')+'</button></div></div>';
}

export function wardrobeMenu(persistence,characterId){
 const hero=getCharacter(characterId),equipped=persistence.getCosmetics(hero.id),progress=persistence.getUnlockProgress();
 const categories=[['hat','Hats'],['outfit','Outfits'],['trail','Effects']].map(([slot,title])=>'<section class="wardrobe-category"><h3>'+title+'</h3>'+progress.cosmetics[slot].map(item=>'<button class="cosmetic-choice '+(equipped[slot]===item.id?'chosen ':'')+(item.unlocked?'':'locked')+'" data-action="cosmetic-'+slot+'-'+item.id+'" aria-pressed="'+(equipped[slot]===item.id)+'" aria-disabled="'+!item.unlocked+'">'+iconLabel(slot,'<strong>'+esc(item.name)+'</strong><small>'+esc(item.unlocked?(equipped[slot]===item.id?'EQUIPPED':'Available'):item.condition)+'</small>'+(!item.unlocked?'<span class="collection-status">'+meter(item)+'</span>':''),{variant:item.id})+'</button>').join('')+'</section>').join('');
 return '<div class="panel collection-panel"><div class="kicker">'+esc(hero.name.toUpperCase())+'’S WARDROBE</div><h1>A little personality.</h1><div class="wardrobe-layout"><div class="wardrobe-preview">'+wardrobePreview(hero.id,equipped)+'<h2>'+esc(hero.name)+'</h2><p>Preview your in-game look.<br>Your weapon and traits stay the same.</p></div><div class="wardrobe-categories">'+categories+'</div></div><div class="collection-footer"><p>Outfits are saved separately for each character.</p><button class="primary illustrated-button" data-action="back">'+iconLabel('back','DONE')+'</button></div></div>';
}

export function paintCharacterMenus(menu){
 for(const canvas of menu.querySelectorAll('canvas.character-portrait')){
  const c=canvas.getContext('2d');c.clearRect(0,0,canvas.width,canvas.height);
  drawCharacterPortrait(c,canvas.dataset.character,17,17,205,JSON.parse(canvas.dataset.cosmetics));
 }
}
