import test from 'node:test';
import assert from 'node:assert/strict';
import { OttoAudio } from '../public/audio.js';

// These verify Web Audio scheduling and controls, not sound output or listening.
function audioHarness(t, options = {}) {
  const previous = globalThis.AudioContext;
  const metrics = { contexts: 0, sourcesScheduled: 0, parameterEvents: 0, decodes: 0 };
  class Parameter {
    value = 0;
    setValueAtTime(value, time) {
      assert.ok(Number.isFinite(value), 'audio parameter must be finite');
      assert.ok(Number.isFinite(time) && time >= 0, 'envelope time must be valid');
      this.value = value;
      metrics.parameterEvents++;
    }
    linearRampToValueAtTime(value, time) { this.setValueAtTime(value, time); }
    exponentialRampToValueAtTime(value, time) {
      assert.ok(value > 0, 'exponential envelopes must stay positive');
      this.setValueAtTime(value, time);
    }
    setTargetAtTime(value, time, constant) {
      assert.ok(Number.isFinite(constant) && constant > 0);
      this.setValueAtTime(value, time);
    }
  }
  class AudioNode {
    constructor(context) {
      this.context = context;
      this.connections = [];
      for (const name of ['gain', 'frequency', 'Q', 'pan', 'playbackRate', 'delayTime', 'threshold', 'knee', 'ratio', 'attack', 'release']) {
        this[name] = new Parameter();
      }
      this.playbackRate.value = 1;
    }
    connect(destination) { assert.ok(destination); this.connections.push(destination); return destination; }
    start(time = 0, offset = 0) {
      assert.ok(Number.isFinite(time) && time >= 0 && Number.isFinite(offset) && offset >= 0);
      this.started = time;
      if (this.buffer) this.endedAt = time + (this.buffer.duration - offset) / this.playbackRate.value;
      metrics.sourcesScheduled++;
    }
    stop(time = 0) {
      assert.ok(Number.isFinite(time) && time >= 0);
      this.endedAt = time;
    }
  }
  class AudioContextMock {
    constructor() {
      metrics.contexts++;
      this.currentTime = 0;
      this.sampleRate = 48000;
      this.state = 'suspended';
      this.destination = {};
      this.sources = [];
    }
    async resume() { this.state = 'running'; }
    createBuffer(channels, length, sampleRate) {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      return { duration: length / sampleRate, numberOfChannels: channels, length, sampleRate, getChannelData: channel => data[channel] };
    }
    async decodeAudioData(bytes) { metrics.decodes++; return options.decode ? options.decode(bytes, this) : this.createBuffer(1, 9600, this.sampleRate); }
    createBufferSource() {
      const source = new AudioNode(this);
      this.sources.push(source);
      return source;
    }
    createOscillator() { return this.createBufferSource(); }
    advance(time) {
      this.currentTime = time;
      for (const source of this.sources) {
        if (source.endedAt <= time && source.onended) {
          source.onended();
          source.onended = null;
        }
      }
    }
  }
  for (const method of ['createGain', 'createDynamicsCompressor', 'createDelay', 'createBiquadFilter', 'createStereoPanner']) {
    AudioContextMock.prototype[method] = function () { return new AudioNode(this); };
  }
  globalThis.AudioContext = AudioContextMock;
  t.after(() => {
    if (previous === undefined) delete globalThis.AudioContext;
    else globalThis.AudioContext = previous;
  });
  return { audio: new OttoAudio(options), metrics };
}

test('audio remains silent until explicit unlock; mute and pause control effects', async t => {
  const { audio, metrics } = audioHarness(t);
  assert.equal(metrics.contexts, 0, 'construction must not create an autoplay context');
  assert.equal(audio.play('shoot'), false);
  assert.equal(audio.getStats().state, 'locked');
  assert.equal(await audio.unlock(), true);
  assert.equal(metrics.contexts, 1);
  assert.equal(await audio.unlock(), true);
  assert.equal(metrics.contexts, 1, 'repeated activation must reuse the context');
  assert.equal(audio.play('pickup'), true);
  assert.ok(audio.getStats().activeEffectVoices > 0);
  audio.setPaused(true);
  assert.equal(audio.getStats().activeEffectVoices, 0, 'pause must clear pending effects');
  assert.equal(audio.play('hit'), false);
  audio.setPaused(false);
  audio.setMuted(true);
  assert.equal(audio.play('hit'), false);
  audio.setMuted(false);
  assert.equal(audio.play('hit'), true);
});

test('an explicit shop purchase chime works while paused and still respects master mute', async t => {
  const { audio } = audioHarness(t);
  await audio.unlock();audio.setPaused(true);
  assert.equal(audio.play('pickup'),false);
  assert.equal(audio.play('pickup',{ui:true}),true);
  assert.equal(audio.play('shoot',{ui:true}),false);
  audio.ctx.advance(1);audio.setMuted(true);
  assert.equal(audio.play('pickup',{ui:true}),false);
});

test('rapid fire is bounded while every representative effect remains available', async t => {
  const { audio } = audioHarness(t);
  await audio.unlock();
  let audibleShots = 0;
  for (let frame = 0; frame < 240; frame++) {
    audio.ctx.advance(frame / 240);
    if (audio.play('shoot')) audibleShots++;
  }
  assert.ok(audibleShots >= 10 && audibleShots <= 16, '240 shot requests must produce a restrained audible rate');
  for (const effect of ['hit', 'kill', 'hurt', 'pickup', 'combo', 'dash', 'start', 'death', 'win']) {
    assert.equal(audio.play(effect), true, `${effect} must schedule successfully`);
  }
  assert.equal(audio.play('unknown-effect'), false);
});

test('death and victory stings survive the terminal pause while gameplay effects stay silent', async t => {
  const { audio } = audioHarness(t);
  await audio.unlock();
  const playingMusicGain = audio.music.gain.value;
  for (const sting of ['death', 'win']) {
    audio.setPaused(false);
    audio.setPaused(true);
    assert.ok(audio.music.gain.value < playingMusicGain, 'terminal pause must duck the music');
    assert.equal(audio.getStats().activeEffectVoices, 0);
    assert.equal(audio.play('shoot'), false, 'paused gameplay must remain silent');
    assert.equal(audio.play(sting), true, `${sting} must play after the terminal pause`);
    assert.ok(audio.getStats().activeEffectVoices > 0, `${sting} must retain audible voices`);
    assert.equal(audio.getStats().paused, true);
  }
  audio.setMuted(true);
  assert.equal(audio.play('death'), false, 'global mute must also silence terminal stings');
  assert.equal(audio.play('win'), false);
});

test('recorded music states do not alter the original sound effects or trigger the retired score', async t => {
  const { audio } = audioHarness(t);
  audio.setMusicState('boss');
  assert.equal(audio.getStats().musicState, 'boss');
  await audio.unlock();
  await audio.recordedMusic.loading;
  assert.equal(audio.getStats().musicState, 'boss');
  assert.equal(audio.getStats().musicSteps, undefined);
  assert.equal(audio.play('hit'), true);
  assert.equal(audio.setMusicState('explore'), true);
  assert.equal(audio.getStats().musicState, 'explore');
  assert.equal(audio.setMusicState('bad-state'), false);
  assert.equal(audio.play('pickup'), true);
  assert.equal(audio.getStats().error, null);
});


test('music can be disabled and restored independently of sound effects, including while paused',async t=>{
 const {audio}=audioHarness(t);audio.setMusicEnabled(false);await audio.unlock();
 assert.equal(audio.music.gain.value,0);assert.equal(audio.getStats().musicEnabled,false);assert.equal(audio.play('shoot'),true);
 audio.setPaused(true);assert.equal(audio.music.gain.value,0);audio.setMusicEnabled(true);assert.ok(audio.music.gain.value>0&&audio.music.gain.value<.2);
 audio.setPaused(false);assert.ok(audio.music.gain.value>.5);audio.setMusicEnabled(false);assert.equal(audio.music.gain.value,0);assert.equal(audio.play('hit'),true);
});

test('world and credits routing survives a locked context and preserves independent audio controls',async t=>{
 const {audio}=audioHarness(t,{decode:(bytes,ctx)=>ctx.createBuffer(1,ctx.sampleRate*8,ctx.sampleRate)});
 audio.setMusicState('boss',2);audio.setMusicEnabled(false);audio.setMuted(true);audio.setPaused(true);
 assert.equal(audio.getStats().musicWorldIndex,2);assert.equal(audio.getStats().musicState,'boss');
 await audio.unlock();assert.equal(audio.recordedMusic.worldIndex,2);assert.equal(audio.recordedMusic.state,'boss');
 audio.setMusicState('credits');assert.equal(audio.recordedMusic.state,'credits');assert.equal(audio.music.gain.value,0);assert.equal(audio.master.gain.value,0);
 audio.setMuted(false);audio.setMusicEnabled(true);assert.ok(audio.music.gain.value>0&&audio.music.gain.value<.2);audio.setPaused(false);assert.ok(audio.music.gain.value>.5);
 audio.setMusicState('explore',1);assert.equal(audio.getStats().musicWorldIndex,1);assert.equal(audio.setMusicState('invalid',0),false);assert.equal(audio.getStats().musicWorldIndex,1);
});

test('coin, healing and dash have distinct short sound profiles without touching the music',async t=>{
 const {audio}=audioHarness(t);await audio.unlock();
 const profiles=new Map(),musicGain=audio.music.gain.value;
 for(const name of ['coin','heal','dash']){
  audio.ctx.advance(audio.ctx.currentTime+2);
  const before=audio.ctx.sources.length,strings=audio.pluckCache.size;
  assert.equal(audio.play(name),true);
  const sources=audio.ctx.sources.slice(before);
  assert.ok(sources.length>0&&sources.length<=4);
  assert.ok(sources.every(s=>s.endedAt-s.started<.31),`${name} is a brief feedback cue`);
  assert.equal(audio.pluckCache.size,strings,`${name} does not reuse the upgrade's plucked melody`);
  assert.equal(audio.music.gain.value,musicGain);
  profiles.set(name,sources.map(s=>[s.buffer===audio.fartBuffer?'fart':s.buffer?'noise':s.type,s.frequency.value,+((s.endedAt-s.started).toFixed(3))]));
  assert.equal(audio.getStats().effectCounts[name],1);
 }
 assert.equal(new Set([...profiles.values()].map(p=>JSON.stringify(p))).size,3);
 assert.ok(profiles.get('coin').filter(p=>p[0]==='sine').every(p=>p[1]>1500),'coin rings in a bright metallic register');
 assert.ok(profiles.get('heal').filter(p=>p[0]==='sine').every(p=>p[1]<650),'healing uses low, rounded throat bubbles');
 assert.ok(profiles.get('dash').some(p=>p[0]==='fart'),'dash plays its short synthesized lip-flutter buffer');
 audio.ctx.advance(20);assert.equal(audio.getStats().activeEffectVoices,0);
});

test('the cached dash fart is finite, unclipped, brief and reusable',async t=>{
 const {audio}=audioHarness(t);await audio.unlock();
 const buffer=audio.fartBuffer,data=buffer.getChannelData(0);
 assert.ok(buffer.duration>=.17&&buffer.duration<=.20);
 let energy=0,peak=0;for(const sample of data){assert.ok(Number.isFinite(sample));energy+=sample*sample;peak=Math.max(peak,Math.abs(sample));}
 assert.ok(peak<1&&peak>.1);assert.ok(Math.sqrt(energy/data.length)>.025,'the fart contains audible signal');
 assert.equal(data[0],0);assert.ok(Math.abs(data[data.length-1])<.001,'the tail releases without a click');
 audio.play('dash');audio.ctx.advance(.3);audio.play('dash');
 assert.equal(audio.fartBuffer,buffer,'repeated dashes reuse the same procedural buffer');
 assert.equal(audio.ctx.sources.filter(s=>s.buffer===buffer).length,2);
});

test('gate and boss cues survive presentation pause, including repeated pause calls and aliases',async t=>{
 const {audio,metrics}=audioHarness(t);
 for(const name of ['coin','heal','gateClose','gateOpen','bossDefeat','death','win'])assert.equal(audio.play(name),false);
 assert.equal(metrics.contexts,0,'new effects cannot unlock audio on their own');
 await audio.unlock();audio.setPaused(true);
 for(const name of ['coin','heal','dash','shoot','hit'])assert.equal(audio.play(name,{ui:true}),false,'UI flags cannot enable gameplay sound during a pause');
 for(const name of ['gateClose','gateOpen','bossDefeat','death','victory']){
  audio.ctx.advance(audio.ctx.currentTime+3);
  assert.equal(audio.play(name),true,`${name} schedules during presentation`);
  const voices=audio.getStats().activeEffectVoices;assert.ok(voices>0);
  audio.setPaused(true);assert.equal(audio.getStats().activeEffectVoices,voices,'an unchanged pause must not cut off its cinematic cue');
 }
 audio.setMuted(true);audio.ctx.advance(20);
 for(const name of ['gateClose','gateOpen','bossDefeat','death','win'])assert.equal(audio.play(name),false);
 assert.equal(audio.master.gain.value,0);
});

test('dense effects stay within the voice cap and leave room for an important ending',async t=>{
 const {audio}=audioHarness(t);await audio.unlock();
 for(let frame=0;frame<120;frame++){
  audio.ctx.advance(frame/240);
  for(const name of ['coin','heal','combo','pickup','shoot','hit','kill'])audio.play(name);
  assert.ok(audio.getStats().activeEffectVoices<=48,'scheduled and playing effect sources share one hard limit');
 }
 assert.ok(audio.getStats().effectsDropped>0,'rate and voice limits suppress excessive requests');
 const before=audio.getStats().activeEffectVoices;assert.ok(before>32,'fixture creates enough live tails to require space for victory');
 const stoppedBefore=audio.ctx.sources.filter(s=>s.endedAt===audio.ctx.currentTime).length;
 assert.equal(audio.play('win'),true,'victory can replace older combat tails');
 assert.ok(audio.ctx.sources.filter(s=>s.endedAt===audio.ctx.currentTime).length>stoppedBefore);
 assert.ok(audio.getStats().activeEffectVoices<=audio.getStats().effectVoiceLimit);
 assert.equal(audio.play('win'),false,'duplicate terminal events do not stack a second sting');
 audio.ctx.advance(20);assert.equal(audio.getStats().activeEffectVoices,0,'finished effect sources leave the active set');
});

test('the default sound-file manifest makes no requests and preserves synthesized cues', async t => {
 const requests = [];
 const {audio} = audioHarness(t, {fetcher: async url => { requests.push(url); throw Error('No default file should be requested'); }});
 await audio.unlock();await audio.effectLoading;
 assert.deepEqual(requests, []);assert.deepEqual(audio.getStats().effectFiles, {});
 assert.equal(audio.play('coin'), true);assert.equal(audio.getStats().activeEffectVoices, 4);
 assert.equal(audio.getStats().fileEffectsPlayed, 0);
});

test('sound files load once after unlock, share decoded data, and never replay a pending cue', async t => {
 const requests = [];let finish;
 const response = new Promise(resolve => { finish = resolve; });
 const {audio,metrics} = audioHarness(t, {
  effectFiles: {coin:{url:'assets/sounds/shared.wav',level:.4},heal:{url:'assets/sounds/shared.wav',level:.6}},
  fetcher: async (url,init) => {requests.push([url,init]);return response;},
 });
 assert.equal(audio.play('coin'),false);assert.equal(metrics.contexts,0);assert.deepEqual(requests,[]);
 await Promise.all([audio.unlock(),audio.unlock()]);
 assert.equal(requests.length,1);assert.equal(requests[0][1].redirect,'error');assert.equal(metrics.sourcesScheduled,0,'loading does not play the file');
 assert.equal(audio.getStats().effectFilesLoading,true);
 assert.equal(audio.play('coin'),true);assert.equal(audio.getStats().activeEffectVoices,4,'pending file uses the original cue');
 const scheduled = metrics.sourcesScheduled;
 finish({ok:true,arrayBuffer:async()=>new ArrayBuffer(4)});await audio.effectLoading;
 assert.equal(metrics.sourcesScheduled,scheduled,'decode completion does not replay an old event');
 assert.equal(metrics.decodes,1);assert.equal(audio.getStats().effectFilesLoading,false);
 audio.ctx.advance(1);assert.equal(audio.play('coin'),true);
 assert.equal(audio.getStats().activeEffectVoices,1);assert.equal(audio.getStats().fileEffectsPlayed,1);
 const source = audio.ctx.sources.at(-1),gain = source.connections[0],pan = gain.connections[0];
 assert.equal(source.buffer,audio.effectFiles.get('heal').buffer,'two cue mappings share one decoded file');
 assert.equal(pan.connections[0],audio.fx,'replacement uses the ordinary effects bus');
 assert.equal(audio.fx.connections[0],audio.master);
 await audio.unlock();assert.equal(requests.length,1);
 audio.ctx.advance(2);assert.equal(audio.getStats().activeEffectVoices,0,'file end frees its voice');
});

test('missing, undecodable and invalid sound files retain the synthesized fallback', async t => {
 const requests = [];
 const files = {
  coin:{url:'assets/sounds/missing.wav'},heal:{url:'assets/sounds/broken.wav'},dash:{url:'assets/sounds/long.wav'},
  hit:{url:'https://example.com/hit.wav'},kill:{url:'assets/sounds/../kill.wav'},hurt:{url:'assets/sounds/level.wav',level:NaN},
  shoot:{url:'assets/sounds/empty.wav'},pickup:{url:'assets/sounds/channels.wav'},gateOpen:{url:'assets/sounds/samples.wav'},
  gateClose:{url:'assets/sounds/large.wav'},typo:{url:'assets/sounds/unknown.wav'},
 };
 const {audio} = audioHarness(t, {effectFiles:files,
  fetcher:async url=>{
   requests.push(url);
   if(url.includes('missing'))return{ok:false,status:404};
   if(url.includes('large'))return{ok:true,headers:{get:()=>String(9*1024*1024)},arrayBuffer:async()=>{throw Error('Oversized body should not be read');}};
   return{ok:true,arrayBuffer:async()=>{
    if(url.includes('empty'))return new ArrayBuffer(0);
    return new Uint8Array([url.includes('broken')?1:url.includes('long')?2:url.includes('channels')?3:4]).buffer;
   }};
  },
  decode:async (bytes,context)=>{
   const id=new Uint8Array(bytes)[0];if(id===1)throw Error('Unsupported audio');
   const buffer=context.createBuffer(id===3?3:1,id===2?context.sampleRate*16:100,context.sampleRate);
   if(id===4)buffer.getChannelData(0)[0]=NaN;
   return buffer;
  },
 });
 assert.equal(await audio.unlock(),true);await audio.effectLoading;
 assert.equal(audio.getStats().error,null,'bad optional files do not fail audio activation');
 assert.equal(audio.getStats().effectFileErrors.length,Object.keys(files).length);
 assert.ok(audio.getStats().effectFileErrors.some(error=>/coin: HTTP 404/.test(error)));
 assert.equal(requests.length,7,'invalid paths, levels and cue names are rejected before fetching');
 for(const name of Object.keys(files).filter(name=>name!=='typo')){
  audio.ctx.advance(audio.ctx.currentTime+3);assert.equal(audio.play(name),true,`${name} still has its original sound`);
 }
 assert.equal(audio.getStats().fileEffectsPlayed,0);
 await audio.unlock();assert.equal(requests.length,7,'failed files are not retried on every gesture');
});

test('file overrides retain alias, rate, pitch, pause, purchase and master-mute behavior', async t => {
 const {audio}=audioHarness(t, {effectFiles:Object.fromEntries(['coin','shoot','pickup','gateOpen','bossDefeat','win'].map(name=>[name,{url:'assets/sounds/test.mp3'}])),fetcher:async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(4)})});
 await audio.unlock();await audio.effectLoading;
 audio.setMusicEnabled(false);
 assert.equal(audio.play('fire',{pitch:100,pan:-100}),true);
 const source=audio.ctx.sources.at(-1);
 assert.equal(source.playbackRate.value,2);assert.equal(source.connections[0].connections[0].pan.value,-.75);
 assert.equal(audio.play('shoot'),false,'aliases share the canonical cooldown');
 audio.setPaused(true);assert.equal(audio.getStats().activeEffectVoices,0);
 for(const name of ['coin','shoot','pickup'])assert.equal(audio.play(name),false);
 assert.equal(audio.play('coin',{ui:true}),false);
 for(const name of ['gateOpen','bossDefeat','victory'])assert.equal(audio.play(name),true);
 assert.equal(audio.play('upgrade',{ui:true}),true);
 const count=audio.getStats().activeEffectVoices;
 audio.setPaused(true);assert.equal(audio.getStats().activeEffectVoices,count);
 audio.setMuted(true);audio.ctx.advance(2);
 for(const name of ['gateOpen','bossDefeat','win','pickup'])assert.equal(audio.play(name,{ui:true}),false);
 assert.equal(audio.master.gain.value,0);
 audio.setMuted(false);audio.setPaused(false);
 assert.equal(audio.play('shoot',{pitch:NaN,pan:Infinity}),true);
 assert.equal(audio.ctx.sources.at(-1).playbackRate.value,1);
 assert.equal(audio.ctx.sources.at(-1).connections[0].connections[0].pan.value,0);
});

test('one file voice fits the same hard budget without reserving the synthesized voice count', async t => {
 const {audio}=audioHarness(t, {effectFiles:{coin:{url:'assets/sounds/coin.ogg'},win:{url:'assets/sounds/win.ogg'}},fetcher:async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(4)})});
 await audio.unlock();await audio.effectLoading;
 for(let i=0;i<47;i++)audio._tone(220,0,10,.01,'sine',audio.fx);
 const stopped=()=>audio.ctx.sources.filter(source=>source.endedAt===audio.ctx.currentTime).length;
 assert.equal(audio.play('coin'),true);assert.equal(audio.getStats().activeEffectVoices,48);assert.equal(stopped(),0);
 audio.ctx.currentTime=.1;assert.equal(audio.play('coin'),false,'normal file playback cannot exceed the cap');
 assert.equal(audio.play('victory'),true,'important file cue can make space');
 assert.equal(stopped(),1,'only one old voice is replaced for a one-voice file');
 assert.equal(audio.getStats().activeEffectVoices,48);
 audio.ctx.advance(30);assert.equal(audio.getStats().activeEffectVoices,0);
});
