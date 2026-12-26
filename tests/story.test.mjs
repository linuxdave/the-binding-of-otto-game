import test from 'node:test';
import assert from 'node:assert/strict';
import {INTRO_STORY,ENDING_STORY,StorySequence,storyMarkup} from '../public/story.js';

test('the origin follows six illustrated Otto beats over 24 seconds',()=>{
 assert.deepEqual(INTRO_STORY.map(frame=>frame.id),['pool','cactus','fruit','tummy','launch','cave']);
 assert.equal(INTRO_STORY.reduce((seconds,frame)=>seconds+frame.duration,0),24);
 const story=new StorySequence();
 for(let index=0;index<6;index++){
  assert.equal(story.index,index);assert.equal(story.current,INTRO_STORY[index]);
  assert.equal(story.advance(3.9),false);assert.equal(story.complete,false);
  assert.equal(story.advance(.1),true);
 }
 assert.equal(story.complete,true);assert.equal(story.state.totalProgress,1);
 assert.equal(story.state.progress,1);assert.equal(story.skipped,false);
});

test('the six-second homecoming completes independently of intro and credits',()=>{
 const story=new StorySequence('ending');
 assert.equal(story.current,ENDING_STORY[0]);assert.equal(story.current.id,'home');
 assert.equal(story.advance(5.99),false);assert.equal(story.complete,false);
 assert.equal(story.advance(.01),true);assert.equal(story.complete,true);
 assert.equal(story.current.id,'home','the caller owns the handoff to credits');
});

test('paused, suspended and invalid time never advances or accumulates',()=>{
 const story=new StorySequence();story.advance(1);
 story.advance(100,{suspended:true});story.advance(NaN);story.advance(Infinity);story.advance(0);story.advance(-4);
 assert.equal(story.elapsed,1);assert.equal(story.pause(),true);assert.equal(story.pause(),false);
 assert.equal(story.advance(100),false);assert.equal(story.elapsed,1);
 assert.equal(story.resume(),true);assert.equal(story.resume(),false);
 assert.equal(story.advance(3),true);assert.equal(story.index,1);assert.equal(story.elapsed,0);
});

test('a delayed frame cannot skip multiple illustrations',()=>{
 const story=new StorySequence();assert.equal(story.advance(600),true);
 assert.equal(story.index,1);assert.equal(story.elapsed,0);assert.equal(story.complete,false);
 story.advance(.5);assert.equal(story.elapsed,.5);
});

test('ordinary display-frame timing completes all six beats without leaving a frozen final frame',()=>{
 for(const rate of [30,60,120]){
  const story=new StorySequence();let transitions=0;
  for(let frame=0;frame<rate*24;frame++)if(story.advance(1/rate))transitions++;
  assert.equal(story.complete,true,`${rate} Hz finishes at 24 seconds`);
  assert.equal(transitions,6);assert.equal(story.state.totalProgress,1);
 }
});

test('manual next and previous restart each beat and preserve reading pause',()=>{
 const story=new StorySequence();story.pause();story.next();
 assert.equal(story.index,1);assert.equal(story.paused,true);assert.equal(story.elapsed,0);
 assert.equal(story.previous(),true);assert.equal(story.index,0);assert.equal(story.paused,true);
 assert.equal(story.previous(),false);assert.equal(story.index,0);
 story.resume();story.advance(2);story.next();story.advance(1);story.previous();
 assert.equal(story.elapsed,0);assert.equal(story.state.progress,0);
});

test('skip and natural completion are idempotent until an explicit replay',()=>{
 for(const skip of [true,false]){
  const story=new StorySequence('ending');
  if(skip)story.skip();else story.advance(6);
  const completed=story.state;
  assert.equal(story.skip(),false);assert.equal(story.next(),false);assert.equal(story.previous(),false);
  assert.equal(story.pause(),false);assert.equal(story.resume(),false);assert.equal(story.advance(6),false);
  assert.deepEqual(story.state,completed);assert.equal(story.skipped,skip);
  assert.equal(story.replay(),true);assert.equal(story.complete,false);assert.equal(story.skipped,false);
  assert.equal(story.index,0);assert.equal(story.elapsed,0);assert.equal(story.replay(),false);
 }
});

test('replay retains an explicit reading pause, including reduced-motion usage',()=>{
 const story=new StorySequence();story.pause();story.next();story.skip();story.replay();
 assert.equal(story.paused,true);assert.equal(story.index,0);assert.equal(story.complete,false);
 assert.equal(story.advance(60),false);story.next();assert.equal(story.index,1);
});

test('frame records are immutable, state snapshots are independent, and unknown kinds are rejected',()=>{
 const story=new StorySequence();const state=story.state;state.index=5;state.elapsed=100;
 assert.equal(story.index,0);assert.equal(story.elapsed,0);
 assert.throws(()=>{story.current.caption='changed';},TypeError);
 assert.throws(()=>new StorySequence('combat'),RangeError);
});

test('intro markup exposes caption and frame hooks with four native icon buttons',()=>{
 const story=new StorySequence(),markup=storyMarkup(story);
 assert.match(markup,/class="story-screen story-reveal" data-frame="pool" data-kind="intro"/);
 assert.match(markup,/class="story-caption" role="status"/);
 assert.match(markup,/data-action="story-previous" disabled/);
 for(const name of ['previous','pause','next','skip'])assert.match(markup,new RegExp(`data-action="story-${name}"`));
 assert.match(markup,/assets\/story\/pool\.png/);assert.match(markup,/alt="Otto enjoys/);
 assert.equal((markup.match(/<button /g)||[]).length,4);assert.equal((markup.match(/aria-hidden="true"/g)||[]).length,5);
 assert.doesNotMatch(markup,/onclick|onerror|aria-live="assertive"/);
});

test('pause and final-frame labels stay clear, while home has one credits action',()=>{
 const story=new StorySequence();story.pause();story.next();
 let markup=storyMarkup(story,{animate:false});
 assert.match(markup,/story-screen is-paused"/);assert.match(markup,/>Resume<\/span>/);assert.doesNotMatch(markup,/story-previous" disabled/);
 while(story.index<5)story.next();markup=storyMarkup(story);
 assert.match(markup,/>Let’s go<\/span>/);assert.match(markup,/>Skip story<\/span>/);
 const home=storyMarkup(new StorySequence('ending'));
 assert.match(home,/data-frame="home" data-kind="ending"/);assert.match(home,/data-action="story-skip"/);
 assert.match(home,/>Credits<\/span>/);assert.equal((home.match(/<button /g)||[]).length,2);
 assert.doesNotMatch(home,/story-next|story-previous|story-position/);
});
