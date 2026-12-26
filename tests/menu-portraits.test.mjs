import test from 'node:test';
import assert from 'node:assert/strict';
import {CHARACTERS} from '../public/characters.js';
import {portraitAsset} from '../public/portrait-assets.js';
import {characterMenu,wardrobeMenu,paintCharacterMenus} from '../public/character-menu.js';
import {Persistence} from '../public/persistence.js';

const expected={otto:'assets/otto-sprite.png',idaho:'assets/portraits/otto-bot.png',dax:'assets/portraits/dax.png',kieran:'assets/portraits/ciaran.png',roland:'assets/portraits/roland.png',billy:'assets/portraits/billys-turtle.png'};
const decode=value=>value.replace(/&quot;/g,'"').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');
const attributes=tag=>Object.fromEntries([...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(([,key,value])=>[key,decode(value)]));
const elements=(html,name)=>[...html.matchAll(new RegExp('<'+name+'\\b[^>]*>','g'))].map(match=>attributes(match[0]));
function profile(unlocked=false){
 const storage={value:null,writes:0,getItem(){return this.value;},setItem(key,value){this.value=value;this.writes++;}},store=new Persistence(storage);
 if(unlocked){store.recordRun({runId:'portraits-otto-home',characterId:'otto',complete:true,worldsCleared:3,upgrades:9,coinsCollected:12,kills:60,metrics:{hits:100,dashes:15}});store.recordRun({runId:'portraits-bot-home',characterId:'idaho',complete:true});}
 return {store,storage};
}

test('portrait manifest maps stable IDs to six menu images and exact accessible names with a safe Otto fallback',()=>{
 assert.equal(new Set(CHARACTERS.map(c=>portraitAsset(c.id).src)).size,6);
 for(const character of CHARACTERS){const asset=portraitAsset(character.id);assert.deepEqual(asset,{src:expected[character.id],alt:character.name+' character portrait'});assert.ok(Object.isFrozen(asset));}
 for(const unknown of [undefined,null,'missing','__proto__','../private-photo.jpg'])assert.equal(portraitAsset(unknown),portraitAsset('otto'));
 assert.equal(portraitAsset('otto').src,'assets/otto-sprite.png','the existing Otto illustration remains the source');
});

test('roster cards and selected detail use all six raster portraits without changing saved selection or cosmetics',()=>{
 const {store,storage}=profile(true);store.selectCharacter('roland');store.setCosmetic('roland','hat','crown');
 const saved=JSON.stringify(store.data),written=storage.value,writes=storage.writes;
 for(const character of CHARACTERS){
  const html=characterMenu(store,character.id),images=elements(html,'img');assert.equal(images.length,7);assert.equal(elements(html,'canvas').length,0);
  for(const c of CHARACTERS){const matches=images.filter(image=>image.src===expected[c.id]);assert.equal(matches.length,c.id===character.id?2:1);assert.ok(matches.every(image=>image.alt===c.name+' character portrait'&&image.class.includes('portrait-image')));}
  const large=images.filter(image=>image.class.includes('large'));assert.equal(large.length,1);assert.equal(large[0].src,expected[character.id]);
  const cards=elements(html,'button').filter(button=>/^character-(?!start)/.test(button['data-action']||''));assert.equal(cards.length,6);assert.deepEqual(cards.filter(card=>card['aria-pressed']==='true').map(card=>card['data-action']),['character-'+character.id]);
 }
 assert.equal(JSON.stringify(store.data),saved);assert.equal(storage.value,written);assert.equal(storage.writes,writes);assert.equal(store.selectedCharacter,'roland');
 assert.equal(characterMenu(store,'missing'),characterMenu(store,'otto'));
});

test('locked heroes still show their portrait and condition while Play and Wardrobe remain unavailable',()=>{
 const {store,storage}=profile(),saved=JSON.stringify(store.data),writes=storage.writes;
 for(const character of CHARACTERS.filter(c=>c.id!=='otto')){
  const html=characterMenu(store,character.id);assert.ok(elements(html,'img').some(image=>image.class.includes('large')&&image.src===expected[character.id]));
  assert.match(html,/data-action="character-start" disabled/);assert.match(html,/data-action="wardrobe" disabled/);assert.ok(html.includes(store.getUnlockProgress().characters.find(c=>c.id===character.id).condition));
 }
 assert.equal(store.selectedCharacter,'otto');assert.equal(JSON.stringify(store.data),saved);assert.equal(storage.writes,writes);
});

test('wardrobe retains one real cosmetic canvas for each hero, plus labelled decorative choice and action icons',()=>{
 const {store,storage}=profile(true);
 for(const character of CHARACTERS){
  store.setCosmetic(character.id,'hat','sunhat');store.setCosmetic(character.id,'outfit','fiesta');store.setCosmetic(character.id,'trail','confetti');
  const before=JSON.stringify(store.data),writes=storage.writes,html=wardrobeMenu(store,character.id),canvases=elements(html,'canvas');assert.equal(canvases.length,1);assert.equal(elements(html,'img').length,0);
  assert.equal(canvases[0]['data-character'],character.id);assert.deepEqual(JSON.parse(canvases[0]['data-cosmetics']),{hat:'sunhat',outfit:'fiesta',trail:'confetti'});assert.ok(canvases[0]['aria-label'].includes(character.name));
  const choices=[...html.matchAll(/<button\b([^>]*data-action="cosmetic-[^"]+"[^>]*)>([\s\S]*?)<\/button>/g)];assert.equal(choices.length,12);
  for(const [,attrs,content] of choices){assert.match(content,/<svg\b/);assert.match(content,/aria-hidden="true"/);assert.match(content,/<strong>[^<]+<\/strong>/);assert.ok(attributes(attrs)['aria-pressed']);}
  assert.match(html,/data-action="back">[\s\S]*?<svg\b/);assert.equal(JSON.stringify(store.data),before);assert.equal(storage.writes,writes);
 }
 const menu=characterMenu(store,'otto');for(const action of ['character-start','wardrobe','back'])assert.match(menu,new RegExp('data-action="'+action+'"[^>]*>[\\s\\S]*?<svg\\b'));
});

test('menu painting draws only the procedural wardrobe canvas and never treats a raster portrait as a canvas',()=>{
 const calls=[],context=new Proxy({}, {get(target,key){if(key in target)return target[key];return (...args)=>{calls.push([key,...args]);};}});
 const canvas={width:240,height:240,dataset:{character:'roland',cosmetics:JSON.stringify({hat:'crown',outfit:'fiesta',trail:'sparkle'})},getContext(kind){assert.equal(kind,'2d');return context;}};
 const image={getContext(){assert.fail('raster portraits must not be painted as canvases');}};
 paintCharacterMenus({querySelectorAll(selector){assert.equal(selector,'canvas.character-portrait');return selector.startsWith('canvas')?[canvas]:[canvas,image];}});
 assert.deepEqual(calls[0],['clearRect',0,0,240,240]);assert.ok(calls.some(call=>call[0]==='ellipse'),'the real wardrobe drawing runs');
});
