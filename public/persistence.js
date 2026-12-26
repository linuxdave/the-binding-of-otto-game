import { CHARACTER_IDS, COSMETICS, createProgression, cleanProgression, cleanProfile, availableCharacters, getUnlockProgress, validatedCosmetics, recordRunMilestones, pruneProgression, validRunId } from './progression.js';

// Public release namespace. A compatible older save in this same browser
// origin can migrate once without altering the original key.
export const SAVE_KEY = 'binding-of-otto.release.v1';
const LEGACY_SAVE_KEY = 'binding-of-otto.gate-two.v1';
export const SAVE_VERSION = 2;
const defaults = () => {
  const progression = createProgression();
  return {
    version: SAVE_VERSION,
    settings: { muted: false, shakeEnabled: true, musicEnabled: true },
    progress: { completions: 0, bestTime: null, lastSeed: null, lastRunId: null, journeys: 0, bestJourneyTime: null, lastJourneyRunId: null, worldClears: [0, 0, 0] },
    progression,
    profile: cleanProfile(null, progression),
  };
};

function clean(value) {
  const result = defaults();
  if (!value || typeof value !== 'object' || ![1, SAVE_VERSION].includes(value.version)) return result;
  const settings = value.settings || {}, progress = value.progress || {};
  for (const key of ['muted', 'shakeEnabled', 'musicEnabled']) {
    if (typeof settings[key] === 'boolean') result.settings[key] = settings[key];
  }
  for (const key of ['completions', 'journeys']) {
    if (Number.isSafeInteger(progress[key]) && progress[key] >= 0) result.progress[key] = progress[key];
  }
  for (const key of ['bestTime', 'bestJourneyTime']) {
    if (Number.isFinite(progress[key]) && progress[key] > 0) result.progress[key] = progress[key];
  }
  if (typeof progress.lastSeed === 'string' || Number.isFinite(progress.lastSeed)) result.progress.lastSeed = String(progress.lastSeed).slice(0, 80);
  for (const key of ['lastRunId', 'lastJourneyRunId']) if (validRunId(progress[key])) result.progress[key] = progress[key];
  if (Array.isArray(progress.worldClears)) result.progress.worldClears = [0, 1, 2].map(i => Number.isSafeInteger(progress.worldClears[i]) && progress.worldClears[i] >= 0 ? progress.worldClears[i] : 0);
  result.progression = cleanProgression(value.progression, result.progress, value.version === 1);
  result.profile = cleanProfile(value.profile, result.progression);
  return result;
}

export class Persistence {
  constructor(storageProvider = () => globalThis.localStorage) {
    this.storageProvider = typeof storageProvider === 'function' ? storageProvider : () => storageProvider;
    this.data = defaults();
    this.available = true;
    try {
      const storage = this.storageProvider();
      const stored = storage.getItem(SAVE_KEY);
      if (stored !== null) this.data = clean(JSON.parse(stored));
      else {
        const prior = storage.getItem(LEGACY_SAVE_KEY);
        if (prior !== null) {
          const old = JSON.parse(prior);
          if (old && typeof old === 'object' && [1,SAVE_VERSION].includes(old.version)) {
            this.data = clean(old);
            storage.setItem(SAVE_KEY, JSON.stringify(this.data));
          }
        }
      }
    } catch {
      // Settings and unlocks remain usable in memory when browser storage fails.
      this.available = false;
    }
  }

  get settings() { return this.data.settings; }
  get progress() { return this.data.progress; }
  get selectedCharacter() { return this.availableCharacters().includes(this.data.profile.selectedCharacter) ? this.data.profile.selectedCharacter : 'otto'; }
  availableCharacters() { return availableCharacters(this.data.progression); }
  getUnlockProgress() { return getUnlockProgress(this.data.progression); }
  getCosmetics(characterId = this.selectedCharacter) {
    return validatedCosmetics(this.data.progression, this.availableCharacters().includes(characterId) ? this.data.profile.cosmetics[characterId] : null);
  }

  selectCharacter(id) {
    if (!this.availableCharacters().includes(id)) return false;
    this.data.profile.selectedCharacter = id;
    this.save();
    return true;
  }

  setCosmetic(characterId, slot, id) {
    if (!this.availableCharacters().includes(characterId) || !Object.hasOwn(COSMETICS, slot)) return false;
    if (!this.getUnlockProgress().cosmetics[slot].some(item => item.id === id && item.unlocked)) return false;
    this.data.profile.cosmetics[characterId][slot] = id;
    this.save();
    return true;
  }

  save() {
    try {
      this.storageProvider().setItem(SAVE_KEY, JSON.stringify(this.data));
      this.available = true;
    } catch { this.available = false; }
    return this.available;
  }

  setSetting(key, value) {
    if (!['muted', 'shakeEnabled', 'musicEnabled'].includes(key) || typeof value !== 'boolean') return false;
    this.data.settings[key] = value;
    return this.save();
  }

  recordRun(snapshot) {
    const result = recordRunMilestones(this.data.progression, snapshot);
    if (result.changed) this.save();
    return result;
  }

  recordCompletion({ runId, time, seed, practice = false, worldIndex = 0, characterId = 'otto', journeyRunId }) {
    if (practice || !validRunId(runId) || !Number.isFinite(time) || time <= 0 || !Number.isInteger(worldIndex) || worldIndex < 0 || worldIndex > 2 || !this.availableCharacters().includes(characterId) || this.data.progression.completedFloors.includes(runId)) return false;
    const parentId = journeyRunId ?? (runId.endsWith(':' + worldIndex) ? runId.slice(0, -2) : null);
    const parent = this.data.progression.runs.find(item => item.id === parentId);
    if (this.data.progression.historyPruned && (!parent || parent.characterId !== characterId || parent.terminal === 'dead')) return false;
    const progress = this.progress;
    progress.completions++;
    progress.worldClears[worldIndex]++;
    progress.bestTime = progress.bestTime === null ? time : Math.min(progress.bestTime, time);
    progress.lastSeed = String(seed).slice(0, 80);
    progress.lastRunId = runId;
    this.data.progression.completedFloors.push(runId);
    this.data.progression.worldsCleared[worldIndex] = true;
    pruneProgression(this.data.progression);
    this.save();
    return true;
  }

  recordJourney({ runId, time, practice = false, characterId = 'otto' }) {
    const state = this.data.progression, run = state.runs.find(item => item.id === runId);
    if (practice || !validRunId(runId) || !Number.isFinite(time) || time <= 0 || !CHARACTER_IDS.includes(characterId) || !this.availableCharacters().includes(characterId) || state.completedJourneys.includes(runId) || (run && (run.terminal === 'dead' || run.characterId !== characterId))) return false;
    if (state.historyPruned && !run) return false;
    recordRunMilestones(state, { runId, characterId, complete: true });
    state.completedJourneys.push(runId);
    this.progress.journeys++;
    this.progress.bestJourneyTime = this.progress.bestJourneyTime === null ? time : Math.min(time, this.progress.bestJourneyTime);
    this.progress.lastJourneyRunId = runId;
    pruneProgression(state);
    this.save();
    return true;
  }
}
