/* The Binding of Otto — provisional recorded music and original procedural effects.
 * Recording credits and production notes: docs/MUSIC.md.
 * Audio remains locked until a supported browser gesture.
 */
import { RecordedMusic } from './music.js';
import { SOUND_EFFECT_FILES } from './sound-effects.js';
import {MUSIC_STATES,normalizeMusicWorld} from './soundtrack.js';
const MIDI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const MAX_EFFECT_VOICES = 48;
const MAX_EFFECT_FILE_BYTES = 8 * 1024 * 1024;
const EFFECTS = Object.freeze({
  shoot: { gap:.063, voices:3 }, hit:{ gap:.040, voices:2 }, kill:{ gap:.040, voices:4 },
  hurt:{ gap:.12, voices:3 }, pickup:{ gap:.09, voices:6 }, combo:{ gap:.4, voices:13 },
  coin:{ gap:.055, voices:4 }, heal:{ gap:.16, voices:4 }, dash:{ gap:.10, voices:2 },
  start:{ gap:.3, voices:4 }, gateClose:{ gap:.24, voices:5, presentation:true },
  gateOpen:{ gap:.24, voices:5, presentation:true }, bossDefeat:{ gap:1, voices:8, presentation:true },
  death:{ gap:1, voices:7, presentation:true }, win:{ gap:1, voices:16, presentation:true },
});
const ALIASES = { fire:'shoot', damage:'hurt', upgrade:'pickup', victory:'win', enemyHit:'hit', enemyDeath:'kill' };

function frequency(note) {
  if (typeof note === 'number') return note;
  const m = /^([A-G])([#b]?)(\d)$/.exec(note);
  if (!m) return 440;
  const midi = (Number(m[3]) + 1) * 12 + MIDI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  return 440 * 2 ** ((midi - 69) / 12);
}

function randomGenerator(seed) {
  let x = seed >>> 0;
  return () => {
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
    return (x >>> 0) / 4294967296;
  };
}

export class OttoAudio {
  constructor(options = {}) {
    this.ctx = null;
    this.unlocked = false;
    this.muted = false;
    this.musicEnabled = true;
    this.paused = false;
    this.musicState = 'menu';
    this.musicWorldIndex = 0;
    this.recordedMusic = null;
    this.effectsPlayed = 0;
    this.effectsDropped = 0;
    this.effectCounts = Object.create(null);
    this.lastEffect = Object.create(null);
    this.effectSources = new Set();
    this.pluckCache = new Map();
    this.effectFileDefinitions = options.effectFiles ?? SOUND_EFFECT_FILES;
    this.effectFetcher = options.fetcher || ((url, init) => globalThis.fetch(url, init));
    this.effectFiles = new Map();
    this.effectFileLoads = new Map();
    this.effectLoading = null;
    this.fileEffectsPlayed = 0;
  }

  async unlock() {
    try {
      if (!this.ctx) {
        const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!Audio) return false;
        this.ctx = new Audio({ latencyHint: 'interactive' });
        this._buildGraph();
      }
      if (this.ctx.state === 'suspended') await this.ctx.resume();
      this.unlocked = this.ctx.state === 'running';
      if (this.unlocked) {
        this.recordedMusic.start();
        this._loadEffectFiles();
      }
      this.update(0);
      return this.unlocked;
    } catch (error) {
      this.error = error?.message || 'Audio unavailable';
      return false;
    }
  }

  _buildGraph() {
    const c = this.ctx;
    this.master = c.createGain();
    this.master.gain.value = this.muted ? 0 : 0.66;
    this.compressor = c.createDynamicsCompressor();
    this.compressor.threshold.value = -12;
    this.compressor.knee.value = 12;
    this.compressor.ratio.value = 5;
    this.compressor.attack.value = 0.004;
    this.compressor.release.value = 0.14;
    this.master.connect(this.compressor);
    this.compressor.connect(c.destination);

    this.music = c.createGain();
    this.music.gain.value = this.musicEnabled ? (this.paused ? 0.14 : 0.62) : 0;
    this.music.connect(this.master);
    this.fx = c.createGain();
    this.fx.gain.value = 0.76;
    this.fx.connect(this.master);

    this.recordedMusic = new RecordedMusic(c, this.music);
    this.recordedMusic.setState(this.musicState,this.musicWorldIndex);

    const rnd = randomGenerator(0x4f54544f);
    this.noiseBuffer = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = rnd() * 2 - 1;
    // A tiny lip-flutter rasp, made entirely from local oscillation and noise.
    // The falling pitch, uneven pulses and soft tail make dash a comic fart.
    this.fartBuffer = c.createBuffer(1, Math.ceil(c.sampleRate * .18), c.sampleRate);
    const fart = this.fartBuffer.getChannelData(0), breath = randomGenerator(0x46415254);
    let phase = 0, air = 0;
    for (let i = 0; i < fart.length; i++) {
      const seconds = i / c.sampleRate, u = i / fart.length;
      const hz = 103 - 53*u + 7*Math.sin(seconds*Math.PI*58);
      phase += Math.PI*2*hz/c.sampleRate;
      air = air*.82 + (breath()*2-1)*.18;
      const flutter = .67 + .33*Math.sin(seconds*Math.PI*66);
      const voiced = .56*Math.sin(phase) + .23*Math.sin(phase*2) + .1*Math.sin(phase*3) + .08*Math.sign(Math.sin(phase));
      const envelope = Math.min(1,seconds/.007)*Math.pow(1-u,1.75);
      fart[i] = (voiced + air*.3)*flutter*envelope*.72;
    }
  }

  setMuted(value) {
    this.muted = Boolean(value);
    if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.66, this.ctx.currentTime, 0.025);
  }

  _loadEffectFiles() {
    if (this.effectLoading) return this.effectLoading;
    // Empty/null slots make no request. No event is queued or replayed by loading.
    this.effectLoading = Promise.all(Object.entries(this.effectFileDefinitions).filter(([, definition]) => definition != null).map(async ([name, definition]) => {
      const file = { status: 'loading', url: definition?.url || null, level: definition?.level ?? .6, buffer: null, error: null };
      this.effectFiles.set(name, file);
      try {
        if (!Object.hasOwn(EFFECTS, name)) throw new Error('Unknown cue name; use a key from sound-effects.js');
        if (typeof file.url !== 'string' || !file.url.startsWith('assets/sounds/') || /[?#%\\\x00-\x1f]/.test(file.url) || file.url.split('/').some(part => !part || part === '.' || part === '..') || !/\.(wav|mp3|ogg)$/i.test(file.url)) {
          throw new Error('Use a local assets/sounds/ path ending in .wav, .mp3 or .ogg');
        }
        if (!Number.isFinite(file.level) || file.level < 0 || file.level > 1) throw new Error('level must be a number from 0 to 1');
        if (!this.effectFileLoads.has(file.url)) {
          this.effectFileLoads.set(file.url, (async () => {
            const response = await this.effectFetcher(file.url, { redirect: 'error' });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const declaredSize = Number(response.headers?.get('content-length'));
            if (declaredSize > MAX_EFFECT_FILE_BYTES) throw new Error('Sound file exceeds 8 MiB');
            const bytes = await response.arrayBuffer();
            if (!bytes.byteLength || bytes.byteLength > MAX_EFFECT_FILE_BYTES) throw new Error('Sound file is empty or exceeds 8 MiB');
            const buffer = await this.ctx.decodeAudioData(bytes);
            if (!buffer || !Number.isFinite(buffer.duration) || buffer.duration <= 0 || buffer.duration > 15 || ![1, 2].includes(buffer.numberOfChannels)) throw new Error('Use a mono or stereo sound no longer than 15 seconds');
            for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
              if (!buffer.getChannelData(channel).every(Number.isFinite)) throw new Error('Sound contains invalid samples');
            }
            return buffer;
          })());
        }
        file.buffer = await this.effectFileLoads.get(file.url);
        file.status = 'ready';
      } catch (error) {
        file.status = 'error';
        file.error = `${name}: ${error?.message || 'Sound file unavailable'}`;
      }
    }));
    return this.effectLoading;
  }

  setPaused(value) {
    const enteringPause = Boolean(value) && !this.paused;
    this.paused = Boolean(value);
    if (!this.ctx) return;
    this.music.gain.setTargetAtTime(this.musicEnabled ? (this.paused ? 0.14 : 0.62) : 0, this.ctx.currentTime, 0.09);
    if (enteringPause) {
      for (const source of this.effectSources) {
        try { source.stop(this.ctx.currentTime); } catch { /* Already ended. */ }
      }
      this.effectSources.clear();
    }
  }

  setMusicEnabled(value) {
    this.musicEnabled = Boolean(value);
    if (this.music) this.music.gain.setTargetAtTime(this.musicEnabled ? (this.paused ? 0.14 : 0.62) : 0, this.ctx.currentTime, 0.09);
  }

  setMusicState(state,worldIndex=this.musicWorldIndex) {
    if (!MUSIC_STATES.includes(state)) return false;
    this.musicState = state;
    this.musicWorldIndex = normalizeMusicWorld(worldIndex);
    this.recordedMusic?.setState(state,this.musicWorldIndex);
    return true;
  }

  update() {
    if (!this.unlocked || !this.ctx || this.ctx.state !== 'running') return;
    this.recordedMusic?.update();
  }

  _track(source, bus) {
    if (bus !== this.fx) return;
    this.effectSources.add(source);
    source.onended = () => this.effectSources.delete(source);
  }

  _reserveVoices(count, important) {
    if (this.effectSources.size + count <= MAX_EFFECT_VOICES) return true;
    if (!important) return false;
    // Gates and endings can displace the oldest combat tails without touching music.
    for (const source of this.effectSources) {
      try { source.stop(this.ctx.currentTime); } catch { /* Already ended. */ }
      this.effectSources.delete(source);
      if (this.effectSources.size + count <= MAX_EFFECT_VOICES) break;
    }
    return true;
  }

  _tone(note, time, duration, volume, type, bus, options = {}) {
    if (bus === this.fx && this.effectSources.size >= MAX_EFFECT_VOICES) return;
    const c = this.ctx;
    const osc = c.createOscillator();
    const gain = c.createGain();
    const pan = c.createStereoPanner();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency(note), time);
    if (options.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, options.slide), time + duration * 0.88);
    const attack = options.attack || 0.005;
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(volume, time + Math.min(attack, duration * 0.3));
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    pan.pan.value = options.pan || 0;
    osc.connect(gain);
    gain.connect(pan);
    pan.connect(bus);
    osc.start(time);
    osc.stop(time + duration + 0.03);
    this._track(osc, bus);
  }

  _noise(time, duration, volume, cutoff, type, bus, options = {}) {
    if (bus === this.fx && this.effectSources.size >= MAX_EFFECT_VOICES) return;
    const c = this.ctx;
    const source = c.createBufferSource();
    source.buffer = this.noiseBuffer;
    const filter = c.createBiquadFilter();
    filter.type = type;
    filter.Q.value = options.q || 0.7;
    filter.frequency.setValueAtTime(cutoff, time);
    if (options.slide) filter.frequency.exponentialRampToValueAtTime(options.slide, time + duration);
    const gain = c.createGain();
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    const pan = c.createStereoPanner();
    pan.pan.value = options.pan || 0;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(pan);
    pan.connect(bus);
    source.start(time, (time * 0.73) % 0.8);
    source.stop(time + duration + 0.01);
    this._track(source, bus);
  }

  _pluck(note, time, volume, pan = 0, bus = this.music) {
    if (bus === this.fx && this.effectSources.size >= MAX_EFFECT_VOICES) return;
    const c = this.ctx;
    const freq = frequency(note);
    if (!this.pluckCache.has(freq)) {
      // Karplus–Strong string, a short bright pick softening into a wooden twang.
      const size = Math.max(2, Math.round(c.sampleRate / freq - 0.5));
      const ring = new Float32Array(size);
      const rnd = randomGenerator(Math.round(freq * 2017));
      for (let i = 0; i < size; i++) ring[i] = (rnd() * 2 - 1) * 0.9;
      const buffer = c.createBuffer(1, Math.ceil(c.sampleRate * 1.45), c.sampleRate);
      const data = buffer.getChannelData(0);
      let read = 0;
      for (let i = 0; i < data.length; i++) {
        const sample = ring[read];
        ring[read] = (sample + ring[(read + 1) % size]) * 0.497;
        data[i] = sample * Math.min(1, i / 45) * Math.min(1, (data.length - i) / 600);
        read = (read + 1) % size;
      }
      this.pluckCache.set(freq, buffer);
    }
    const source = c.createBufferSource();
    source.buffer = this.pluckCache.get(freq);
    const gain = c.createGain();
    gain.gain.value = volume;
    const panner = c.createStereoPanner();
    panner.pan.value = pan;
    source.connect(gain);
    gain.connect(panner);
    panner.connect(bus);
    source.start(time);
    this._track(source, bus);
  }

  _fart(time, pan) {
    if (this.effectSources.size >= MAX_EFFECT_VOICES) return;
    const source = this.ctx.createBufferSource(), gain = this.ctx.createGain(), panner = this.ctx.createStereoPanner();
    source.buffer = this.fartBuffer;gain.gain.value = .34;panner.pan.value = pan;
    source.connect(gain);gain.connect(panner);panner.connect(this.fx);
    source.start(time);source.stop(time + .19);this._track(source,this.fx);
  }

  _fileEffect(file, time, pan, pitch) {
    const source = this.ctx.createBufferSource(), gain = this.ctx.createGain(), panner = this.ctx.createStereoPanner();
    source.buffer = file.buffer;
    source.playbackRate.value = pitch;
    const duration = file.buffer.duration / pitch;
    const edge = Math.min(.004, duration / 4);
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(file.level, time + edge);
    gain.gain.setValueAtTime(file.level, time + duration - edge);
    gain.gain.linearRampToValueAtTime(0, time + duration);
    panner.pan.value = pan;
    source.connect(gain);gain.connect(panner);panner.connect(this.fx);
    source.start(time);source.stop(time + duration);this._track(source, this.fx);
    this.fileEffectsPlayed++;
  }

  play(name, options = {}) {
    name = ALIASES[name] || name;
    if (!Object.hasOwn(EFFECTS,name)) return false;
    const effect = EFFECTS[name], uiPurchase = options.ui === true && name === 'pickup';
    if (!this.unlocked || !this.ctx || this.ctx.state !== 'running' || this.muted || (this.paused && !effect.presentation && !uiPurchase)) return false;
    const now = this.ctx.currentTime;
    if (now - (this.lastEffect[name] ?? -100) < effect.gap) { this.effectsDropped++;return false; }
    const configuredFile = this.effectFiles.get(name);
    const file = configuredFile?.status === 'ready' ? configuredFile : null;
    if (!this._reserveVoices(file ? 1 : effect.voices,effect.presentation||uiPurchase)) { this.effectsDropped++;return false; }
    this.lastEffect[name] = now;
    const t = now + 0.004;
    const pan = Math.max(-0.75, Math.min(0.75, Number.isFinite(options.pan) ? options.pan : 0));
    const pitch = Number.isFinite(options.pitch) ? Math.max(.5,Math.min(2,options.pitch)) : 1;
    if (file) this._fileEffect(file, t, pan, pitch);
    else switch (name) {
      case 'shoot':
        this._tone(270 * pitch, t, 0.10, 0.12, 'sine', this.fx, { slide: 115 * pitch, pan });
        this._noise(t, 0.082, 0.135, 1100, 'bandpass', this.fx, { slide: 330, q: 2.0, pan });
        this._tone(520 * pitch, t + 0.012, 0.050, 0.037, 'sine', this.fx, { slide: 270 * pitch, pan });
        break;
      case 'hit':
        this._noise(t, 0.075, 0.28, 2300, 'bandpass', this.fx, { slide: 680, pan });
        this._tone(148, t, 0.092, 0.20, 'sine', this.fx, { slide: 61, pan });
        break;
      case 'kill':
        this._noise(t, 0.18, 0.25, 1800, 'lowpass', this.fx, { slide: 290, pan });
        [180, 270, 390].forEach((hz, i) => this._tone(hz, t + i * 0.034, 0.11, 0.12, 'sine', this.fx, { slide: hz * 0.46, pan }));
        break;
      case 'hurt':
        this._tone(155, t, 0.24, 0.21, 'triangle', this.fx, { slide: 76 });
        this._tone(162, t, 0.19, 0.08, 'sine', this.fx, { slide: 80 });
        this._noise(t, 0.09, 0.24, 820, 'lowpass', this.fx);
        break;
      case 'pickup':
        ['D5', 'A5', 'D6'].forEach((note, i) => {
          this._pluck(note, t + i * 0.068, 0.5, (i - 1) * 0.18, this.fx);
          this._tone(note, t + i * 0.068, 0.32, 0.055, 'sine', this.fx);
        });
        break;
      case 'coin':
        // Inharmonic, high metallic partials: one plink rather than an upgrade melody.
        this._tone(1760,t,.19,.115,'sine',this.fx,{pan});
        this._tone(2637,t+.003,.12,.066,'sine',this.fx,{pan});
        this._tone(4211,t+.007,.075,.031,'sine',this.fx,{pan});
        this._noise(t,.019,.047,3900,'highpass',this.fx,{pan});
        break;
      case 'heal':
        // Two rounded throat bubbles and a quiet wet swallow.
        this._tone(350,t,.13,.15,'sine',this.fx,{slide:145,pan});
        this._tone(610,t,.095,.07,'sine',this.fx,{slide:225,pan});
        this._tone(215,t+.12,.15,.13,'sine',this.fx,{slide:390,pan});
        this._noise(t+.065,.14,.105,630,'bandpass',this.fx,{slide:280,q:1.3,pan});
        break;
      case 'combo':
        ['D4', 'A4', 'D5', 'F5', 'A5', 'D6'].forEach((note, i) => {
          this._pluck(note, t + i * 0.05, 0.63, (i % 2 ? 1 : -1) * 0.35, this.fx);
          this._tone(note, t + i * 0.05, 0.5, 0.070, 'sine', this.fx);
        });
        this._noise(t, 0.42, 0.085, 400, 'bandpass', this.fx, { slide: 4200 });
        break;
      case 'dash':
        this._fart(t,pan);
        this._noise(t,.11,.075,320,'lowpass',this.fx,{slide:130,pan});
        break;
      case 'gateClose':
        this._noise(t,.46,.15,370,'lowpass',this.fx,{slide:85,pan});
        this._tone(63,t,.52,.17,'triangle',this.fx,{slide:39,pan});
        this._tone(117,t+.04,.37,.075,'sine',this.fx,{slide:68,pan});
        this._tone(236,t+.14,.18,.052,'sine',this.fx,{slide:142,pan});
        this._noise(t+.14,.052,.09,1800,'bandpass',this.fx,{q:1.8,pan});
        break;
      case 'gateOpen':
        this._noise(t,.44,.12,380,'bandpass',this.fx,{slide:1450,q:.8,pan});
        this._tone(57,t,.52,.12,'triangle',this.fx,{slide:96,pan});
        this._tone(94,t+.11,.31,.072,'sine',this.fx,{slide:142,pan});
        this._tone(187,t+.26,.21,.053,'sine',this.fx,{slide:234,pan});
        this._noise(t+.35,.055,.073,1800,'bandpass',this.fx,{pan});
        break;
      case 'bossDefeat':
        this._noise(t,.90,.17,290,'lowpass',this.fx,{slide:65});
        this._tone(54,t,1.15,.19,'sine',this.fx,{slide:29});
        this._tone(82,t+.03,.85,.075,'triangle',this.fx,{slide:48});
        ['D3','A3','D4','F4'].forEach((note,i)=>this._tone(note,t+.16+i*.11,.72,.083,'triangle',this.fx,{pan:(i-1.5)*.15,attack:.018}));
        this._noise(t+.12,.15,.08,1750,'bandpass',this.fx,{slide:600});
        break;
      case 'start':
        ['D4', 'F4', 'A4', 'D5'].forEach((note, i) => this._pluck(note, t + i * 0.074, 0.70, (i - 1.5) * 0.15, this.fx));
        break;
      case 'death':
        this._noise(t,.42,.17,540,'lowpass',this.fx,{slide:100});
        this._tone(47,t,.78,.16,'sine',this.fx,{slide:27});
        ['D4', 'C4', 'A3', 'D3'].forEach((note, i) => this._tone(note, t + .1 + i * .17, .55, .13, 'triangle', this.fx, { slide: frequency(note) * .89 }));
        this._tone('D2',t+.65,.92,.10,'sine',this.fx,{slide:frequency('D2')*.91});
        break;
      case 'win':
        ['D4', 'F4', 'A4', 'D5', 'E5', 'D5'].forEach((note, i) => {
          this._pluck(note, t + i * 0.115, 0.62, (i % 3 - 1) * 0.25, this.fx);
          this._tone(note, t + i * 0.115, 0.43, 0.058, 'sine', this.fx);
        });
        ['D4','F4','A4'].forEach((note,i)=>this._tone(note,t+.8,.92,.055,'triangle',this.fx,{pan:(i-1)*.22,attack:.025}));
        this._noise(t+.15,.44,.055,1700,'bandpass',this.fx,{slide:4600});
        break;
      default:
        return false;
    }
    this.effectsPlayed++;
    this.effectCounts[name] = (this.effectCounts[name] || 0) + 1;
    return true;
  }

  getStats() {
    return {
      state: this.ctx?.state || 'locked',
      unlocked: this.unlocked,
      muted: this.muted,
      musicEnabled: this.musicEnabled,
      paused: this.paused,
      sampleRate: this.ctx?.sampleRate || null,
      outputLatency: this.ctx?.outputLatency ?? null,
      baseLatency: this.ctx?.baseLatency ?? null,
      ...(this.recordedMusic?.getStats() || { musicState: this.musicState, musicWorldIndex:this.musicWorldIndex, currentTrack: null, musicLoading: false, musicPosition: 0, musicErrors: [], activeMusicVoices: 0 }),
      effectsPlayed: this.effectsPlayed,
      effectsDropped: this.effectsDropped,
      effectCounts: {...this.effectCounts},
      fileEffectsPlayed: this.fileEffectsPlayed,
      effectFilesLoading: [...this.effectFiles.values()].some(file => file.status === 'loading'),
      effectFileErrors: [...this.effectFiles.values()].map(file => file.error).filter(Boolean),
      effectFiles: Object.fromEntries([...this.effectFiles].map(([name, file]) => [name, { status: file.status, url: file.url, level: file.level, duration: file.buffer?.duration || null }])),
      activeEffectVoices: this.effectSources.size,
      effectVoiceLimit: MAX_EFFECT_VOICES,
      cachedStrings: this.pluckCache.size,
      error: this.error || null,
    };
  }
}
