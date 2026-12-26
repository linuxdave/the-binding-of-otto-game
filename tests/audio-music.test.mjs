import test from 'node:test';
import assert from 'node:assert/strict';
import { RecordedMusic, seamlessLoop } from '../public/music.js';
import {MUSIC_TRACKS,musicTrackFor} from '../public/soundtrack.js';

function buffer(channels = 2, length = 2000, sampleRate = 100) {
  const arrays = Array.from({ length: channels }, () => new Float32Array(length));
  return { numberOfChannels: channels, length, sampleRate, duration: length / sampleRate, getChannelData: channel => arrays[channel] };
}
function harness(fetcher,tracks) {
  const sources = [], ramps = [];
  const context = {
    currentTime: 0, state: 'running', createBuffer: buffer,
    createGain() { return { gain: { value: 0, cancelScheduledValues() {}, setValueAtTime(v, t) { this.value = v;ramps.push([v, t]); }, linearRampToValueAtTime(v, t) { this.value = v;ramps.push([v, t]); } }, connect() {} }; },
    createBufferSource() {
      const source = { connect() {}, disconnect() {}, start(time, offset) { this.started = time;this.offset = offset; }, stop(time) { this.stopped = time; } };
      sources.push(source);return source;
    },
    async decodeAudioData() { return buffer(); },
  };
  const fetchCalls = [];
  const music = new RecordedMusic(context, {}, { tracks,fetcher: fetcher || (async url => { fetchCalls.push(url);return { ok: true, arrayBuffer: async () => new ArrayBuffer(4) }; }) });
  return { music, context, sources, ramps, fetchCalls };
}

test('recordings wait for explicit audio start and load once from local assets', async () => {
  const h = harness();
  assert.equal(h.sources.length, 0);assert.equal(h.fetchCalls.length, 0);
  h.music.start();await h.music.loading;
  assert.deepEqual(h.fetchCalls.sort(), Object.values(MUSIC_TRACKS).map(track=>track.url).sort());
  assert.equal(h.music.getStats().currentTrack, 'cave');
  assert.equal(h.music.getStats().musicLoading, false);
  assert.equal(h.sources.length, 1);
  h.music.start();await h.music.loading;
  assert.equal(h.fetchCalls.length, 6);
  assert.equal(h.sources.length, 1, 'repeated gestures never layer duplicate music');
});

test('ordinary rooms and menu transitions preserve the playing track and position', async () => {
  const h = harness();h.music.start();await h.music.loading;
  h.context.currentTime = 7;h.music.setState('explore');h.music.update();
  assert.equal(h.music.getStats().musicPosition, 7);
  h.context.currentTime = 9;h.music.setState('explore');h.music.setState('menu');
  assert.equal(h.music.getStats().musicPosition, 9);
  assert.equal(h.sources.length, 1);
  assert.equal(h.music.setState('unknown'), false);
  assert.equal(h.music.getStats().musicState, 'menu');
});

test('boss transitions crossfade, stop the silent source, and resume exploration at its retained position', async () => {
  const h = harness();h.music.start();await h.music.loading;
  h.context.currentTime = 5;h.music.setState('boss');
  assert.equal(h.sources.length, 2);
  assert.equal(h.music.getStats().activeMusicVoices, 2, 'both tracks overlap during crossfade');
  assert.equal(h.music.getStats().currentTrack, 'cave-boss');
  h.context.currentTime = 6.3;h.music.update();
  assert.equal(h.music.getStats().activeMusicVoices, 1);
  assert.equal(h.sources[0].stopped, 6.3);
  h.context.currentTime = 12;h.music.setState('explore');
  assert.equal(h.sources.length, 3);
  assert.ok(Math.abs(h.sources[2].offset - 6.3) < 1e-9, 'previous exploration position is restored');
  h.context.currentTime = 13.3;h.music.update();
  assert.equal(h.music.getStats().activeMusicVoices, 1);
  assert.ok(h.ramps.some(([, t]) => t === 6.2), 'crossfade envelopes are scheduled in audio time');
});

test('rapid track changes do not duplicate sources or leave music silent', async () => {
  const h = harness();h.music.start();await h.music.loading;
  h.context.currentTime = 5;h.music.setState('boss');
  h.context.currentTime = 5.2;h.music.setState('explore');
  h.context.currentTime = 7;h.music.update();
  assert.equal(h.sources.length, 2);
  assert.equal(h.music.getStats().activeMusicVoices, 1);
  assert.equal(h.music.getStats().currentTrack, 'cave');
});

test('missing music reports a specific error without rejecting audio initialization', async () => {
  const h = harness(async () => ({ ok: false, status: 404 }));
  h.music.start();await h.music.loading;
  assert.equal(h.music.getStats().currentTrack, null);
  assert.equal(h.music.getStats().musicLoading, false);
  assert.equal(h.music.getStats().musicErrors.length, 6);
  assert.match(h.music.getStats().musicErrors[0], /404/);
  assert.equal(h.sources.length, 0);
});

test('each world has distinct exploration and boss routing, with stable menu and credits choices',async()=>{
 const h=harness();h.music.start();await h.music.loading;const visited=new Set();
 for(const world of [0,1,2])for(const state of ['explore','boss']){
  h.context.currentTime+=2;h.music.setState(state,world);h.music.update();const stats=h.music.getStats();
  assert.equal(stats.currentTrack,musicTrackFor(state,world));assert.equal(stats.requestedTrack,stats.currentTrack);assert.equal(stats.musicWorldIndex,world);assert.equal(stats.musicFallback,false);visited.add(stats.currentTrack);
 }
 assert.equal(visited.size,6);assert.equal(new Set(Object.values(MUSIC_TRACKS).map(track=>track.url)).size,6);
 h.music.setState('menu',2);assert.equal(h.music.getStats().currentTrack,'cave');
 h.music.setState('credits');assert.equal(h.music.getStats().currentTrack,'tucson');assert.equal(h.music.getStats().musicState,'credits');
 h.music.setState('boss');assert.equal(h.music.getStats().currentTrack,'tucson-boss','omitting the world keeps the selected world');
 h.music.setState('explore',99);assert.equal(h.music.getStats().currentTrack,'cave','invalid world has a safe deterministic fallback');
});

test('rapid changes across all six recordings cap playback at two voices and retain per-track positions',async()=>{
 const h=harness();h.music.start();await h.music.loading;
 for(let i=0;i<24;i++){
  h.context.currentTime+=.18;h.music.setState(i%2?'boss':'explore',Math.floor(i/2)%3);assert.ok(h.music.getStats().activeMusicVoices<=2);
 }
 h.context.currentTime+=2;h.music.update();assert.equal(h.music.getStats().activeMusicVoices,1);
 const before=h.music.tracks.desert.position;assert.ok(before>0);h.music.setState('explore',1);assert.equal(h.music.tracks.desert.source.offset,before);
});

test('loading preserves music, a failed boss falls back within its world, and failure remains visible',async()=>{
 let finishBoss;
 const h=harness(url=>url===MUSIC_TRACKS['desert-boss'].url?new Promise(resolve=>{finishBoss=resolve;}):Promise.resolve({ok:true,arrayBuffer:async()=>new ArrayBuffer(4)}));
 h.music.start();await new Promise(resolve=>setImmediate(resolve));h.music.setState('explore',1);assert.equal(h.music.getStats().currentTrack,'desert');
 h.music.setState('boss',1);assert.equal(h.music.getStats().musicLoading,true);assert.equal(h.music.getStats().currentTrack,'desert');
 finishBoss({ok:false,status:404});await h.music.loading;const stats=h.music.getStats();
 assert.equal(stats.currentTrack,'desert');assert.equal(stats.requestedTrack,'desert-boss');assert.equal(stats.musicFallback,true);assert.equal(stats.musicLoading,false);assert.match(stats.musicErrors[0],/Sun Chase.*404/);
 h.music.setState('boss',2);assert.equal(h.music.getStats().currentTrack,'tucson-boss');
});

test('one failed world still uses a playable local fallback and original two-slot replacement definitions work',async()=>{
 const h=harness(async url=>({ok:url!==MUSIC_TRACKS.desert.url,status:404,arrayBuffer:async()=>new ArrayBuffer(4)}));h.music.setState('explore',1);h.music.start();await h.music.loading;
 assert.equal(h.music.getStats().currentTrack,'cave');assert.equal(h.music.getStats().musicFallback,true);
 const legacy=harness(undefined,{explore:{url:'assets/music/custom-room.wav',title:'Custom room',level:.8,loopFade:0},boss:{url:'assets/music/custom-boss.wav',title:'Custom boss',level:.8,loopFade:0}});
 legacy.music.start();await legacy.music.loading;assert.equal(legacy.music.getStats().currentTrack,'explore');legacy.music.setState('boss',2);assert.equal(legacy.music.getStats().currentTrack,'boss');
});

test('a single surviving boss file remains an audible fallback when every other recording fails',async()=>{
 const h=harness(async url=>({ok:url===MUSIC_TRACKS['tucson-boss'].url,status:404,arrayBuffer:async()=>new ArrayBuffer(4)}));
 h.music.start();await h.music.loading;assert.equal(h.music.getStats().currentTrack,'tucson-boss');assert.equal(h.music.getStats().musicFallback,true);assert.equal(h.music.getStats().musicErrors.length,5);
});

test('replacement music rejects remote paths and invalid samples without fetching outside the game',async()=>{
 let requests=0;
 const h=harness(async()=>{requests++;return {ok:true,arrayBuffer:async()=>new ArrayBuffer(4)};},{cave:{url:'https://example.com/track.mp3',title:'Remote',level:1,loopFade:0},desert:{url:'assets/music/../private.wav',title:'Traversal',level:1,loopFade:0},tucson:{url:'assets/music/custom.wav',title:'Broken samples',level:1,loopFade:0}});
 h.context.decodeAudioData=async()=>{const b=buffer();b.getChannelData(0)[0]=NaN;return b;};h.music.start();await h.music.loading;
 assert.equal(requests,1);assert.equal(h.music.getStats().musicErrors.length,3);assert.equal(h.music.getStats().activeMusicVoices,0);
});

test('the default browser fetch path forwards redirect rejection for all local music files',async t=>{
 const previous=globalThis.fetch,requests=[];t.after(()=>{globalThis.fetch=previous;});
 globalThis.fetch=async(url,init)=>{requests.push({url,init});return {ok:true,arrayBuffer:async()=>new ArrayBuffer(4)};};
 const h=harness(),music=new RecordedMusic(h.context,{});music.start();await music.loading;
 assert.equal(requests.length,6);assert.ok(requests.every(({url,init})=>url.startsWith('assets/music/')&&init.redirect==='error'));assert.equal(music.getStats().musicErrors.length,0);
});

test('decoded recording loop retains channels and forms continuous boundaries', () => {
  const original = buffer(2, 1000, 100);
  for (let c = 0; c < 2; c++) for (let i = 0; i < 1000; i++) original.getChannelData(c)[i] = i / 1000 * (c + 1);
  const loop = seamlessLoop({ createBuffer: buffer }, original, 1);
  assert.equal(loop.length, 900);assert.equal(loop.numberOfChannels, 2);
  for (let c = 0; c < 2; c++) {
    const data = loop.getChannelData(c);
    assert.ok(Math.abs(data[0] - data[data.length - 1]) < 0.003, 'end joins the crossfaded beginning without a discontinuity');
    assert.ok(Math.abs(data[99] - data[100]) < 0.003, 'crossfade returns continuously to the recording');
    assert.ok(data.every(Number.isFinite));
  }
});
