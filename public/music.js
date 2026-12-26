// Same-origin recordings only. Web Audio starts after the game receives a gesture.
import {MUSIC_TRACKS,MUSIC_STATES,musicTrackFor,normalizeMusicWorld} from './soundtrack.js';
export {MUSIC_TRACKS} from './soundtrack.js';
const CROSSFADE = 1.2;

// Overlap the recording's tail with its beginning once, before playback. The
// resulting buffer loops without a timer, an abrupt cut, or an MP3 encoder gap.
export function seamlessLoop(context, original, overlapSeconds) {
  const overlap = Math.min(Math.floor(original.length / 4), Math.round(overlapSeconds * original.sampleRate));
  if (overlap < 2) return original;
  const length = original.length - overlap;
  const result = context.createBuffer(original.numberOfChannels, length, original.sampleRate);
  for (let channel = 0; channel < original.numberOfChannels; channel++) {
    const input = original.getChannelData(channel), output = result.getChannelData(channel);
    for (let i = 0; i < overlap; i++) {
      const angle = i / (overlap - 1) * Math.PI / 2;
      output[i] = input[length + i] * Math.cos(angle) + input[i] * Math.sin(angle);
    }
    output.set(input.subarray(overlap, length), overlap);
  }
  return result;
}

export class RecordedMusic {
  constructor(context, destination, options = {}) {
    this.context = context;
    this.destination = destination;
    this.fetcher = options.fetcher || ((url,init) => globalThis.fetch(url,init));
    this.definitions = options.tracks || MUSIC_TRACKS;
    this.state = 'menu';
    this.worldIndex = 0;
    this.current = null;
    this.started = false;
    this.loading = null;
    this.tracks = Object.fromEntries(Object.entries(this.definitions).map(([id, definition]) => {
      const gain = context.createGain();gain.gain.value = 0;gain.connect(destination);
      return [id, { ...definition, id, gain, status: 'unloaded', buffer: null, source: null, position: 0, startedAt: 0, error: null, stopAt: null, ramp: { from: 0, to: 0, start: 0, end: 0 } }];
    }));
  }

  load() {
    if (this.loading) return this.loading;
    this.loading = Promise.all(Object.values(this.tracks).map(async track => {
      track.status = 'loading';
      try {
        if(typeof track.url!=='string'||!track.url.startsWith('assets/music/')||/[?#%\\\x00-\x1f]/.test(track.url)||track.url.split('/').some(part=>!part||part==='.'||part==='..')||!/\.(mp3|wav|ogg)$/i.test(track.url))throw new Error('Use a local assets/music/ MP3, WAV or OGG file');
        if(!Number.isFinite(track.level)||track.level<0||track.level>1||!Number.isFinite(track.loopFade)||track.loopFade<0)throw new Error('Use level 0–1 and a nonnegative loopFade');
        const response = await this.fetcher(track.url,{redirect:'error'});
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        if(Number(response.headers?.get('content-length'))>16*1024*1024)throw new Error('Music file exceeds 16 MiB');
        const bytes=await response.arrayBuffer();if(!bytes.byteLength||bytes.byteLength>16*1024*1024)throw new Error('Music file is empty or exceeds 16 MiB');
        const decoded = await this.context.decodeAudioData(bytes);
        if (!decoded || !Number.isFinite(decoded.duration) || decoded.duration < 5 || decoded.duration>240 || ![1,2].includes(decoded.numberOfChannels)) throw new Error('Use a mono or stereo recording between 5 and 240 seconds');
        for(let channel=0;channel<decoded.numberOfChannels;channel++)if(!decoded.getChannelData(channel).every(Number.isFinite))throw new Error('Recording contains invalid samples');
        track.buffer = seamlessLoop(this.context, decoded, track.loopFade);
        track.status = 'ready';track.error = null;
        if (this.started) this.update();
      } catch (error) {
        track.status = 'error';track.error = `${track.title}: ${error?.message || 'Music unavailable'}`;
        if (this.started) this.update();
      }
    }));
    return this.loading;
  }

  start() { this.started = true;this.load();this.update(); }

  setState(state,worldIndex=this.worldIndex) {
    if (!MUSIC_STATES.includes(state)) return false;
    this.state = state;
    this.worldIndex = normalizeMusicWorld(worldIndex);
    if (this.started) this.update();
    return true;
  }

  valueAt(track, now) {
    const ramp = track.ramp;
    if (now >= ramp.end) return ramp.to;
    if (now <= ramp.start) return ramp.from;
    return ramp.from + (ramp.to - ramp.from) * (now - ramp.start) / (ramp.end - ramp.start);
  }

  fade(track, value, now) {
    if (track.ramp.to === value) return;
    const from = this.valueAt(track, now);
    track.gain.gain.cancelScheduledValues(now);
    track.gain.gain.setValueAtTime(from, now);
    track.gain.gain.linearRampToValueAtTime(value, now + CROSSFADE);
    track.ramp = { from, to: value, start: now, end: now + CROSSFADE };
  }

  play(track, now) {
    if (track.source) return;
    const source = this.context.createBufferSource();
    source.buffer = track.buffer;source.loop = true;source.loopStart = 0;source.loopEnd = track.buffer.duration;
    source.connect(track.gain);source.start(now, track.position % track.buffer.duration);
    track.startedAt = now;track.source = source;
  }

  positionOf(track, now = this.context.currentTime) {
    if (!track.buffer) return 0;
    return (track.position + (track.source ? Math.max(0, now - track.startedAt) : 0)) % track.buffer.duration;
  }

  stop(track, now) {
    if (!track.source) return;
    track.position = this.positionOf(track, now);
    try { track.source.stop(now);track.source.disconnect(); } catch { /* Context may have closed. */ }
    track.source = null;track.stopAt = null;
  }

  update() {
    if (!this.started || this.context.state !== 'running') return;
    const now = this.context.currentTime;
    const wanted = musicTrackFor(this.state,this.worldIndex),requested = this.tracks[wanted];
    const candidates = [...new Set([wanted,this.state==='boss'?'boss':'explore',musicTrackFor('explore',this.worldIndex),'cave','tucson','desert',...Object.keys(this.tracks)])];
    const fallback = candidates.map(id=>this.tracks[id]).find(track=>track?.status==='ready');
    // Keep the available track playing while the destination recording loads.
    // If it fails, prefer that world's exploration loop, then another local loop.
    const next = requested?.status==='ready'?requested:requested?.status==='loading'&&this.tracks[this.current]?.source?this.tracks[this.current]:fallback;
    if (next) {
      if (this.current !== next.id) {
        for (const track of Object.values(this.tracks)) {
          if (track.id !== next.id && track.source) {
            // A third rapid world change retires the older fade, bounding voices.
            if(track.id!==this.current)this.stop(track,now);
            else { this.fade(track, 0, now);track.stopAt = now + CROSSFADE; }
          }
        }
        this.current = next.id;
      }
      next.stopAt = null;this.play(next, now);
      this.fade(next, next.level * (this.state === 'menu' ? 0.60 : this.state === 'credits' ? .78 : 1), now);
    }
    for (const track of Object.values(this.tracks)) {
      if (track.stopAt !== null && now >= track.stopAt) this.stop(track, now);
    }
  }

  getStats() {
    const current = this.current && this.tracks[this.current];
    const wantedId=musicTrackFor(this.state,this.worldIndex),wanted = this.tracks[wantedId];
    return {
      musicState: this.state,
      musicWorldIndex: this.worldIndex,
      requestedTrack: wantedId,
      musicFallback: !!current&&current.id!==wantedId,
      currentTrack: current?.id || null,
      musicTitle: current?.title || null,
      musicLoading: wanted?.status === 'loading' || wanted?.status === 'unloaded',
      musicPosition: current ? +this.positionOf(current).toFixed(2) : 0,
      loopSeconds: current?.buffer?.duration || null,
      musicErrors: Object.values(this.tracks).map(track => track.error).filter(Boolean),
      musicTracks: Object.fromEntries(Object.values(this.tracks).map(track => [track.id, { status: track.status, duration: track.buffer?.duration || null, position: +this.positionOf(track).toFixed(2) }])),
      activeMusicVoices: Object.values(this.tracks).filter(track => track.source).length,
    };
  }
}
