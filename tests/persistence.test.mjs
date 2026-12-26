import test from 'node:test';
import assert from 'node:assert/strict';
import { Persistence, SAVE_KEY } from '../public/persistence.js';
const memory = (initial = null) => {
  let saved = initial;
  return { getItem: key => key === SAVE_KEY ? saved : null, setItem: (key, value) => { assert.equal(key, SAVE_KEY); saved = value; } };
};

test('settings and normal floor completions survive a fresh load without run state', () => {
  const storage = memory(), store = new Persistence(storage);
  store.setSetting('muted', true);
  store.setSetting('shakeEnabled', false);
  assert.equal(store.recordCompletion({ runId: 'floor-a', time: 160, seed: 987 }), true);
  const loaded = new Persistence(storage);
  assert.deepEqual(loaded.settings, { muted: true, shakeEnabled: false, musicEnabled: true });
  assert.deepEqual(loaded.progress, { completions: 1, bestTime: 160, lastSeed: '987', lastRunId: 'floor-a', journeys:0,bestJourneyTime:null,lastJourneyRunId:null,worldClears:[1,0,0] });
  assert.deepEqual(Object.keys(loaded.data).sort(), ['profile', 'progress', 'progression', 'settings', 'version']);
  assert.equal(loaded.data.version, 2);
  assert.equal(loaded.data.progression.runs.length, 0, 'floor records never save playable room state');
});

test('practice and duplicate victory events never advance progress; fastest normal completion wins', () => {
  const store = new Persistence(memory());
  assert.equal(store.recordCompletion({ runId: 'lab', time: 5, seed: 1, practice: true }), false);
  assert.equal(store.progress.completions, 0);
  store.recordCompletion({ runId: 'a', time: 190, seed: 11 });
  assert.equal(store.recordCompletion({ runId: 'a', time: 190, seed: 11 }), false);
  store.recordCompletion({ runId: 'b', time: 210, seed: 12 });
  assert.equal(store.progress.bestTime, 190);
  store.recordCompletion({ runId: 'c', time: 170, seed: 13 });
  assert.equal(store.progress.bestTime, 170);
  assert.equal(store.progress.completions, 3);
  assert.equal(store.progress.lastSeed, '13');
});

test('missing, obsolete, malformed, and wrong-type saves fall back to playable defaults', () => {
  for (const raw of [null, '{"version":0}', 'null', '{"version":1,"settings":{"muted":"true"},"progress":{"completions":-3,"bestTime":"1"}}']) {
    const store = new Persistence(memory(raw));
    assert.equal(store.settings.muted, false);
    assert.equal(store.progress.completions, 0);
    assert.equal(store.progress.bestTime, null);
  }
  const storage = memory('not json'), store = new Persistence(storage);
  assert.equal(store.available, false);
  store.setSetting('muted', true);
  assert.equal(store.available, true, 'a successful write recovers corrupt storage');
  assert.equal(new Persistence(storage).settings.muted, true);
});

test('blocked or full storage retains usable settings and progress in memory', () => {
  const blocked = new Persistence(() => { throw new Error('SecurityError'); });
  assert.equal(blocked.available, false);
  assert.equal(blocked.setSetting('muted', true), false);
  assert.equal(blocked.settings.muted, true);
  assert.equal(blocked.recordCompletion({ runId: 'a', time: 60, seed: 3 }), true);
  assert.equal(blocked.progress.completions, 1);
  const full = new Persistence({ getItem: () => null, setItem: () => { throw new Error('QuotaExceeded'); } });
  assert.equal(full.setSetting('shakeEnabled', false), false);
  assert.equal(full.settings.shakeEnabled, false);
  assert.equal(full.setSetting('unknown', true), false);
  assert.equal(full.setSetting('muted', 'yes'), false);
});


test('Gate Two saves retain settings and floor progress without falsely becoming full journeys',()=>{
 const raw=JSON.stringify({version:1,settings:{muted:true,shakeEnabled:false},progress:{completions:4,bestTime:221,lastSeed:'123',lastRunId:'old'}});
 const store=new Persistence(memory(raw));assert.equal(store.progress.completions,4);assert.equal(store.progress.journeys,0);assert.equal(store.settings.muted,true);assert.equal(store.settings.musicEnabled,true);
 store.setSetting('musicEnabled',false);const loaded=new Persistence(store.storageProvider);assert.equal(loaded.settings.musicEnabled,false);assert.equal(loaded.settings.muted,true);
});

test('three floor completions remain separate from one normal journey home and practice never unlocks progress',()=>{
 const storage=memory(),store=new Persistence(storage);
 for(let worldIndex=0;worldIndex<3;worldIndex++)assert.equal(store.recordCompletion({runId:'journey:'+worldIndex,time:300+worldIndex*80,seed:worldIndex,worldIndex}),true);
 assert.deepEqual(store.progress.worldClears,[1,1,1]);assert.equal(store.progress.journeys,0);
 assert.equal(store.recordJourney({runId:'journey',time:1200}),true);assert.equal(store.recordJourney({runId:'journey',time:1200}),false);
 assert.equal(store.recordJourney({runId:'lab',time:20,practice:true}),false);
 const loaded=new Persistence(storage);assert.equal(loaded.progress.journeys,1);assert.equal(loaded.progress.bestJourneyTime,1200);assert.equal(loaded.progress.completions,3);
});
