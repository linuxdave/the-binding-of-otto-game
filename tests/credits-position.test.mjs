import test from 'node:test';
import assert from 'node:assert/strict';
import {creditsOffset,creditsProgress,creditsReadingPosition} from '../public/credits-position.js';

const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-9,`${actual} should equal ${expected}`);

test('credits enter below the window and finish after all text passes it',()=>{
 assert.equal(creditsOffset(0,500,1200),400);
 assert.equal(creditsOffset(1,500,1200),-1200);
});

test('pausing preserves visible text throughout the roll, including its entrance',()=>{
 for(const progress of [0,.1,.25,.5,.9,1]){
  const offset=creditsOffset(progress,500,1200);
  const reading=creditsReadingPosition(offset,500);
  close(reading.marginTop-reading.scrollTop,offset);
  assert.equal(reading.marginBottom,500);
  close(creditsProgress(offset,500,1200),progress);
 }
});

test('continuing follows the manual reading position instead of the old timeline',()=>{
 const paused=creditsReadingPosition(creditsOffset(.5,500,1200),500);
 const offsetAfterScroll=paused.marginTop-(paused.scrollTop+137.25);
 const resumed=creditsProgress(offsetAfterScroll,500,1200);
 assert.ok(resumed>.5);
 close(creditsOffset(resumed,500,1200),offsetAfterScroll);
 assert.ok(creditsOffset(resumed+.01,500,1200)<offsetAfterScroll);
});

test('reduced-motion reading starts at the top and continues without an entrance gap',()=>{
 assert.deepEqual(creditsReadingPosition(0,500),{marginTop:0,marginBottom:500,scrollTop:0});
 const resumed=creditsProgress(0,500,1200);
 assert.ok(resumed>0);
 close(creditsOffset(resumed,500,1200),0);
});

test('reading position is preserved across viewport sizes and repeated toggles',()=>{
 for(const [viewport,roll] of [[383,1327],[720,1800],[1080,2673]]){
  let offset=-357.125;
  for(let i=0;i<10;i++){
   const paused=creditsReadingPosition(offset,viewport);
   offset=creditsOffset(creditsProgress(paused.marginTop-paused.scrollTop,viewport,roll),viewport,roll);
   close(offset,-357.125);
  }
 }
});

test('position helpers bound progress and handle unavailable dimensions',()=>{
 assert.equal(creditsOffset(-1,500,1200),400);
 assert.equal(creditsOffset(2,500,1200),-1200);
 assert.equal(creditsProgress(1000,500,1200),0);
 assert.equal(creditsProgress(-2000,500,1200),1);
 assert.equal(creditsProgress(NaN,0,0),0);
 assert.equal(creditsOffset(NaN,NaN,-1),0);
 assert.deepEqual(creditsReadingPosition(NaN,NaN),{marginTop:0,marginBottom:0,scrollTop:0});
});
