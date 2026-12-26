// Appearance and unlock rules are independent of combat stats and saved room state.
export const CHARACTER_IDS = Object.freeze(['otto', 'idaho', 'dax', 'kieran', 'roland', 'billy']);
export const DEFAULT_COSMETICS = Object.freeze({ hat: 'default', outfit: 'default', trail: 'none' });
export const RUN_HISTORY_LIMIT = 128;
export const FLOOR_HISTORY_LIMIT = RUN_HISTORY_LIMIT * 3;
const entry = (id, name, condition, metric, target = 1) => Object.freeze({ id, name, condition, metric, target });

export const CHARACTER_UNLOCKS = Object.freeze([
  entry('otto', 'Otto', 'Ready for the journey.', 'always'),
  entry('idaho', 'OTTO-BOT', 'Bring Otto home.', 'ottoWins'),
  entry('dax', 'Dax', 'Clear the Cave.', 'cave'),
  entry('kieran', 'Ciaran', 'Hold 3 upgrades in one run.', 'upgrades', 3),
  entry('roland', 'Roland', 'Collect 12 coins in one run.', 'coins', 12),
  entry('billy', "Billy's Turtle", 'Land 100 hits in one run.', 'hits', 100),
]);
export const HATS = Object.freeze([
  entry('default', 'Original Look', 'Always available.', 'always'),
  entry('sunhat', 'Sun Hat', 'Clear the Cave.', 'cave'),
  entry('starcap', 'Star Cap', 'Hold 3 upgrades in one run.', 'upgrades', 3),
  entry('crown', 'Home Crown', 'Bring any character home.', 'wins'),
]);
export const OUTFITS = Object.freeze([
  entry('default', 'Original Clothes', 'Always available.', 'always'),
  entry('trail', 'Trail Clothes', 'Fart dash 15 times in one run.', 'dashes', 15),
  entry('midnight', 'Midnight Clothes', 'Pop 50 enemies in one run.', 'kills', 50),
  entry('fiesta', 'Fiesta Clothes', 'Clear the Desert.', 'desert'),
]);
export const TRAILS = Object.freeze([
  entry('none', 'No Trail', 'Always available.', 'always'),
  entry('dust', 'Dust', 'Collect 6 coins in one run.', 'coins', 6),
  entry('sparkle', 'Sparkles', 'Land 100 hits in one run.', 'hits', 100),
  entry('confetti', 'Confetti', 'Bring OTTO-BOT home.', 'idahoWins'),
]);
export const COSMETICS = Object.freeze({ hat: HATS, outfit: OUTFITS, trail: TRAILS });

const METRICS = ['upgrades', 'coins', 'hits', 'dashes', 'kills'];
const zeroMetrics = () => Object.fromEntries(METRICS.map(id => [id, 0]));
export const validRunId = id => typeof id === 'string' && id.length > 0 && id.length <= 160;
const count = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;
const uniqueIds = value => Array.isArray(value) ? [...new Set(value.filter(validRunId))] : [];
const own = (object, key) => Object.prototype.hasOwnProperty.call(object || {}, key);

export function createProgression() {
  return {
    best: zeroMetrics(), worldsCleared: [false, false, false],
    victories: Object.fromEntries(CHARACTER_IDS.map(id => [id, 0])),
    runs: [], completedFloors: [], completedJourneys: [], historyPruned: false,
  };
}

// A run ledger contains only milestone high-water marks, never playable room state.
export function cleanProgression(raw, progress, legacy = false) {
  const result = createProgression();
  if (!legacy && raw && typeof raw === 'object') {
    for (const id of METRICS) result.best[id] = count(raw.best?.[id]);
    result.best.upgrades = Math.min(9, result.best.upgrades);
    for (let i = 0; i < 3; i++) result.worldsCleared[i] = raw.worldsCleared?.[i] === true;
    for (const id of CHARACTER_IDS) result.victories[id] = count(raw.victories?.[id]);
    result.completedFloors = uniqueIds(raw.completedFloors);
    result.completedJourneys = uniqueIds(raw.completedJourneys);
    result.historyPruned = raw.historyPruned === true;
    const seen = new Set();
    if (Array.isArray(raw.runs)) for (const run of raw.runs) {
      if (!run || !validRunId(run.id) || seen.has(run.id) || !CHARACTER_IDS.includes(run.characterId)) continue;
      seen.add(run.id);
      const metrics = zeroMetrics();
      for (const id of METRICS) metrics[id] = count(run.metrics?.[id]);
      metrics.upgrades = Math.min(9, metrics.upgrades);
      result.runs.push({ id: run.id, characterId: run.characterId, metrics,
        worldsCleared: [0, 1, 2].map(i => run.worldsCleared?.[i] === true),
        terminal: ['won', 'dead'].includes(run.terminal) ? run.terminal : null });
    }
  }
  // Old saves had only Otto. A floor completion alone is never a home victory.
  if (legacy) {
    result.victories.otto = count(progress.journeys);
    for (let i = 0; i < 3; i++) result.worldsCleared[i] = count(progress.worldClears?.[i]) > 0;
    if (progress.journeys > 0) result.worldsCleared.fill(true);
  }
  if (validRunId(progress.lastRunId) && !result.completedFloors.includes(progress.lastRunId)) result.completedFloors.push(progress.lastRunId);
  if (validRunId(progress.lastJourneyRunId) && !result.completedJourneys.includes(progress.lastJourneyRunId)) result.completedJourneys.push(progress.lastJourneyRunId);
  pruneProgression(result);
  return result;
}

// After history rolls over, orphan terminal events are rejected. New journeys
// register through their ordinary nonterminal snapshots before their first clear.
export function pruneProgression(state) {
  for (const [key, limit] of [['runs', RUN_HISTORY_LIMIT], ['completedJourneys', RUN_HISTORY_LIMIT], ['completedFloors', FLOOR_HISTORY_LIMIT]]) {
    if (state[key].length > limit) {
      state[key].splice(0, state[key].length - limit);
      state.historyPruned = true;
    }
  }
}

function metricValue(state, metric) {
  if (metric === 'always') return 1;
  if (metric === 'cave') return Number(state.worldsCleared[0]);
  if (metric === 'desert') return Number(state.worldsCleared[1]);
  if (metric === 'ottoWins') return state.victories.otto;
  if (metric === 'idahoWins') return state.victories.idaho;
  if (metric === 'wins') return CHARACTER_IDS.reduce((sum, id) => sum + state.victories[id], 0);
  return state.best[metric] || 0;
}

export function getUnlockProgress(state) {
  const status = item => {
    const current = Math.min(item.target, metricValue(state, item.metric));
    return { ...item, current, unlocked: current >= item.target };
  };
  return { characters: CHARACTER_UNLOCKS.map(status),
    cosmetics: Object.fromEntries(Object.entries(COSMETICS).map(([slot, catalog]) => [slot, catalog.map(status)])) };
}

export function availableCharacters(state) {
  return getUnlockProgress(state).characters.filter(item => item.unlocked).map(item => item.id);
}

export function validatedCosmetics(state, choices) {
  const result = { ...DEFAULT_COSMETICS }, progress = getUnlockProgress(state).cosmetics;
  for (const slot of Object.keys(COSMETICS)) {
    if (progress[slot].some(item => item.id === choices?.[slot] && item.unlocked)) result[slot] = choices[slot];
  }
  return result;
}

export function cleanProfile(raw, state) {
  const characters = availableCharacters(state), cosmetics = {};
  for (const id of CHARACTER_IDS) cosmetics[id] = characters.includes(id) ? validatedCosmetics(state, own(raw?.cosmetics, id) ? raw.cosmetics[id] : null) : { ...DEFAULT_COSMETICS };
  return { selectedCharacter: characters.includes(raw?.selectedCharacter) ? raw.selectedCharacter : 'otto', cosmetics };
}

function unlockKeys(state) {
  const progress = getUnlockProgress(state);
  return [...progress.characters.map(item => ({ ...item, kind: 'character' })),
    ...Object.entries(progress.cosmetics).flatMap(([kind, items]) => items.map(item => ({ ...item, kind })))].filter(item => item.unlocked);
}

export function newUnlocks(before, state) {
  const previous = new Set(unlockKeys(before).map(item => item.kind + ':' + item.id));
  return unlockKeys(state).filter(item => !previous.has(item.kind + ':' + item.id)).map(({ kind, id, name }) => ({ kind, id, name }));
}

function upgradeCount(value, fallback) {
  if (value instanceof Set) value = [...value];
  if (Array.isArray(value)) return Math.min(9, new Set(value.filter(id => typeof id === 'string' && id.length > 0)).size);
  return Math.min(9, count(value ?? fallback));
}

// Snapshots contain cumulative counters for this run. Values are merged with max,
// never summed; a terminal snapshot seals the run against later/replayed events.
export function recordRunMilestones(state, snapshot = {}) {
  if (!snapshot || typeof snapshot !== 'object') return { changed: false, unlocks: [] };
  const { runId, characterId = 'otto', practice = false, complete = false, dead = false } = snapshot;
  if (practice || !validRunId(runId) || !CHARACTER_IDS.includes(characterId) || typeof complete !== 'boolean' || typeof dead !== 'boolean' || (complete && dead)) return { changed: false, unlocks: [] };
  let run = state.runs.find(item => item.id === runId);
  if (run && (run.characterId !== characterId || run.terminal)) return { changed: false, unlocks: [] };
  if (!run && (!availableCharacters(state).includes(characterId) || state.completedJourneys.includes(runId))) return { changed: false, unlocks: [] };
  if (!run && state.historyPruned && (complete || dead)) return { changed: false, unlocks: [] };
  const before = { best: { ...state.best }, worldsCleared: [...state.worldsCleared], victories: { ...state.victories } };
  let changed = false;
  if (!run) {
    run = { id: runId, characterId, metrics: zeroMetrics(), worldsCleared: [false, false, false], terminal: null };
    state.runs.push(run); changed = true;
  }
  const metrics = snapshot.metrics || {};
  const incoming = {
    upgrades: upgradeCount(snapshot.upgrades, metrics.collected),
    coins: count(snapshot.coinsCollected ?? metrics.coinsCollected),
    hits: count(metrics.hits), dashes: count(metrics.dashes), kills: count(snapshot.kills ?? metrics.kills),
  };
  for (const id of METRICS) {
    if (incoming[id] > run.metrics[id]) { run.metrics[id] = incoming[id]; changed = true; }
    if (run.metrics[id] > state.best[id]) { state.best[id] = run.metrics[id]; changed = true; }
  }
  const cleared = snapshot.worldsCleared ?? metrics.worldsCleared;
  const reached = Number.isInteger(snapshot.worldIndex) && snapshot.worldIndex >= 0 && snapshot.worldIndex <= 2 ? snapshot.worldIndex : 0;
  for (let i = 0; i < 3; i++) {
    const isClear = complete || i < reached || (Array.isArray(cleared) ? cleared.includes(i) : Number.isInteger(cleared) && cleared >= 0 && cleared <= 3 && i < cleared);
    if (isClear && !run.worldsCleared[i]) { run.worldsCleared[i] = true; changed = true; }
    if (run.worldsCleared[i] && !state.worldsCleared[i]) { state.worldsCleared[i] = true; changed = true; }
  }
  if (complete || dead) {
    run.terminal = complete ? 'won' : 'dead'; changed = true;
    if (complete) state.victories[characterId]++;
  }
  pruneProgression(state);
  return { changed, unlocks: newUnlocks(before, state) };
}
