import test from 'node:test';
import assert from 'node:assert/strict';
import {Persistence,SAVE_KEY} from '../public/persistence.js';
const oldKey='binding-of-otto.gate-two.v1';
const fixture=()=>{const map=new Map();return {map,getItem:k=>map.has(k)?map.get(k):null,setItem:(k,v)=>map.set(k,v)};};
test('new release namespace copies compatible own-browser old save without mutating it',()=>{
 const s=fixture(),old=JSON.stringify({version:1,settings:{muted:true,shakeEnabled:false,musicEnabled:false},progress:{completions:2,journeys:1,worldClears:[1,1,1]}});
 s.map.set(oldKey,old);const p=new Persistence(s);
 assert.equal(p.settings.muted,true);assert.equal(p.progress.journeys,1);
 assert.equal(s.map.get(oldKey),old);assert.ok(s.map.has(SAVE_KEY));
 p.setSetting?.('muted',false);
 const read=new Persistence(s);assert.equal(read.progress.journeys,1);assert.equal(s.map.get(oldKey),old);
});
test('existing release save takes precedence over legacy save',()=>{
 const s=fixture();s.map.set(oldKey,JSON.stringify({version:1,progress:{journeys:4}}));s.map.set(SAVE_KEY,JSON.stringify({version:2,progress:{journeys:1}}));
 assert.equal(new Persistence(s).progress.journeys,1);
});
test('unknown old version is never copied',()=>{
 const s=fixture();s.map.set(oldKey,JSON.stringify({version:999,progress:{journeys:4}}));assert.equal(new Persistence(s).progress.journeys,0);assert.ok(!s.map.has(SAVE_KEY));
});
