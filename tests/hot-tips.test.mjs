import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_HOT_TIPS,HOT_TIP_INTERVAL,HotTips,loadHotTips,parseHotTips} from '../public/hot-tips.js';

test('editable tips accept comments, blank lines, CRLF, punctuation and literal markup',()=>{
 assert.deepEqual(parseHotTips('# Notes\r\n\r\n  First tip!  \r\nFirst tip!\r\n # another comment\r\nKeep #1 handy.\r\n<img src=x>'),['First tip!','Keep #1 handy.','<img src=x>']);
 assert.deepEqual(parseHotTips(null),[]);
});

test('the built-in fallback offers varied, concise starter tips',()=>{
 assert.ok(DEFAULT_HOT_TIPS.length>=10);assert.ok(DEFAULT_HOT_TIPS.every(tip=>tip.length<=200));
 assert.equal(new Set(DEFAULT_HOT_TIPS).size,DEFAULT_HOT_TIPS.length);
});

test('random selection never immediately repeats when more than one tip exists',()=>{
 const tips=new HotTips(['A','B','C'],()=>0);
 assert.equal(tips.current,'A');
 for(let i=0;i<50;i++){const before=tips.current;assert.equal(tips.advance(HOT_TIP_INTERVAL,true),true);assert.notEqual(tips.current,before);}
 const other=new HotTips(['A','B','C'],()=>.999);
 assert.equal(other.current,'C');other.advance(7,true);assert.equal(other.current,'B');
});

test('only time spent visibly on the title advances the interval or randomness',()=>{
 let draws=0;const tips=new HotTips(['A','B'],()=>{draws++;return 0;});
 assert.equal(tips.advance(3,true),false);
 assert.equal(tips.advance(90,false),false);
 assert.equal(draws,1);assert.equal(tips.current,'A');
 assert.equal(tips.advance(3.9,true),false);
 assert.equal(tips.advance(.1,true),true);
 assert.equal(draws,2);assert.equal(tips.current,'B');
});

test('replacing the catalogue preserves the visible tip and its reading time when possible',()=>{
 const tips=new HotTips(['A','B'],()=>0);tips.advance(5,true);
 tips.setTips(['C','A','B']);assert.equal(tips.current,'A');assert.equal(tips.elapsed,5);
 tips.setTips(['D','E']);assert.equal(tips.current,'D');assert.equal(tips.elapsed,0);
 tips.setTips([]);assert.ok(DEFAULT_HOT_TIPS.includes(tips.current));
});

test('one tip stays readable, long frames choose once, invalid clocks do nothing',()=>{
 const one=new HotTips(['One','One'],()=>0);
 assert.equal(one.advance(7,true),false);assert.equal(one.current,'One');
 let draws=0;const tips=new HotTips(['A','B','C'],()=>{draws++;return 0;});
 assert.equal(tips.advance(70,true),true);assert.equal(draws,2);assert.equal(tips.elapsed,0);
 for(const seconds of [0,-1,NaN,Infinity])assert.equal(tips.advance(seconds,true),false);
 assert.equal(draws,2);
});

test('loading the editable file bypasses cache and uses its plain-text tips',async()=>{
 const result=await loadHotTips(async(url,options)=>{
  assert.ok(url.pathname.endsWith('/hot-tips.txt'));assert.equal(options.cache,'no-store');assert.ok(options.signal);
  return {ok:true,text:async()=>'# My tips\nMine.\nYours.'};
 });
 assert.deepEqual(result,['Mine.','Yours.']);
});

test('empty, missing and unreadable tip files quietly retain usable starter tips',async()=>{
 for(const fetcher of [async()=>({ok:false}),async()=>({ok:true,text:async()=>'# Empty\n'}),async()=>{throw Error('offline');},null]){
  assert.deepEqual(await loadHotTips(fetcher),DEFAULT_HOT_TIPS);
 }
});
