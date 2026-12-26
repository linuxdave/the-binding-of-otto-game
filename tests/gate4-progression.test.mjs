import test from 'node:test';
import assert from 'node:assert/strict';
import { Persistence, SAVE_KEY, SAVE_VERSION } from '../public/persistence.js';
import { CHARACTER_IDS, CHARACTER_UNLOCKS, COSMETICS, DEFAULT_COSMETICS, RUN_HISTORY_LIMIT, FLOOR_HISTORY_LIMIT } from '../public/progression.js';
import { Game } from '../public/model.js';

function memory(initial = null) {
  let raw = initial, writes = 0;
  return { getItem: () => raw, setItem: (key, value) => { assert.equal(key, SAVE_KEY); raw = value; writes++; }, get writes() { return writes; } };
}
const character = (store, id) => store.getUnlockProgress().characters.find(item => item.id === id);
const cosmetic = (store, slot, id) => store.getUnlockProgress().cosmetics[slot].find(item => item.id === id);
const snapshot = (store, runId, values = {}) => store.recordRun({ runId, ...values });

test('a new profile has only Otto and the three appearance defaults', () => {
  const store = new Persistence(memory());
  assert.equal(store.data.version, SAVE_VERSION);
  assert.deepEqual(store.availableCharacters(), ['otto']);
  assert.equal(store.selectedCharacter, 'otto');
  assert.deepEqual(store.getCosmetics(), DEFAULT_COSMETICS);
  assert.deepEqual(CHARACTER_UNLOCKS.map(item => item.id), CHARACTER_IDS);
  for (const [slot, items] of Object.entries(COSMETICS)) {
    assert.equal(items.length, 4);
    assert.equal(new Set(items.map(item => item.id)).size, 4);
    assert.equal(store.getUnlockProgress().cosmetics[slot].filter(item => item.unlocked).length, 1);
    for (const item of items) assert.ok(item.condition.length > 0);
  }
});

test('Idaho requires Otto reaching home, not a floor or another character victory', () => {
  const store = new Persistence(memory());
  store.recordCompletion({ runId: 'cave', time: 100, worldIndex: 0 });
  assert.equal(character(store, 'dax').unlocked, true);
  assert.equal(character(store, 'idaho').unlocked, false);
  store.recordJourney({ runId: 'dax-home', time: 900, characterId: 'dax' });
  assert.equal(character(store, 'idaho').unlocked, false);
  const result = snapshot(store, 'otto-home', { complete: true });
  assert.ok(result.unlocks.some(item => item.kind === 'character' && item.id === 'idaho'));
  assert.equal(character(store, 'idaho').unlocked, true);
  assert.equal(store.data.progression.victories.otto, 1);
  assert.equal(store.progress.journeys, 1, 'milestone snapshots do not double as journey counters');
});

test('Dax and world cosmetics unlock at actual world clears or arrival in the next world', () => {
  const store = new Persistence(memory());
  snapshot(store, 'worlds', { worldIndex: 0, metrics: { roomsCleared: 16 } });
  assert.equal(character(store, 'dax').unlocked, false);
  snapshot(store, 'worlds', { worldIndex: 1 });
  assert.equal(character(store, 'dax').unlocked, true);
  assert.equal(cosmetic(store, 'hat', 'sunhat').unlocked, true);
  assert.equal(cosmetic(store, 'outfit', 'fiesta').unlocked, false);
  snapshot(store, 'worlds', { worldsCleared: [0, 1] });
  assert.equal(cosmetic(store, 'outfit', 'fiesta').unlocked, true);
});

test('Kieran requires three distinct held upgrades and supports Sets, arrays, and counts', () => {
  for (const upgrades of [new Set(['fork', 'soda', 'hot']), ['fork', 'soda', 'hot'], 3]) {
    const store = new Persistence(memory());
    snapshot(store, 'snacks', { upgrades: ['fork', 'fork', 'soda'] });
    assert.equal(character(store, 'kieran').current, 2);
    assert.equal(character(store, 'kieran').unlocked, false);
    const result = snapshot(store, 'snacks', { upgrades });
    assert.equal(character(store, 'kieran').unlocked, true);
    assert.equal(cosmetic(store, 'hat', 'starcap').unlocked, true);
    assert.deepEqual(result.unlocks.map(item => item.id).sort(), ['kieran', 'starcap']);
  }
});

test('Roland counts coins found before spending, with the dust trail at six', () => {
  const store = new Persistence(memory());
  snapshot(store, 'coins', { metrics: { coinsCollected: 5 } });
  assert.equal(cosmetic(store, 'trail', 'dust').unlocked, false);
  snapshot(store, 'coins', { coinsCollected: 6 });
  assert.equal(cosmetic(store, 'trail', 'dust').unlocked, true);
  assert.equal(character(store, 'roland').unlocked, false);
  snapshot(store, 'coins', { metrics: { coinsCollected: 11, coinsSpent: 10 }, coins: 1 });
  assert.equal(character(store, 'roland').current, 11);
  snapshot(store, 'coins', { metrics: { coinsCollected: 12, coinsSpent: 10 }, coins: 2 });
  assert.equal(character(store, 'roland').unlocked, true);
});

test('Billy and Sparkles require one hundred landed hits, not shots fired', () => {
  const store = new Persistence(memory());
  snapshot(store, 'aim', { metrics: { shots: 1000, hits: 99 } });
  assert.equal(character(store, 'billy').unlocked, false);
  assert.equal(cosmetic(store, 'trail', 'sparkle').unlocked, false);
  snapshot(store, 'aim', { metrics: { hits: 100 } });
  assert.equal(character(store, 'billy').unlocked, true);
  assert.equal(cosmetic(store, 'trail', 'sparkle').unlocked, true);
});

test('dash, combat, home, and Idaho-home cosmetics each enforce their own milestone', () => {
  const store = new Persistence(memory());
  snapshot(store, 'wardrobe', { metrics: { dashes: 14 }, kills: 49 });
  assert.equal(cosmetic(store, 'outfit', 'trail').unlocked, false);
  assert.equal(cosmetic(store, 'outfit', 'midnight').unlocked, false);
  snapshot(store, 'wardrobe', { metrics: { dashes: 15 }, kills: 50 });
  assert.equal(cosmetic(store, 'outfit', 'trail').unlocked, true);
  assert.equal(cosmetic(store, 'outfit', 'midnight').unlocked, true);
  assert.equal(cosmetic(store, 'hat', 'crown').unlocked, false);
  snapshot(store, 'wardrobe', { complete: true });
  assert.equal(cosmetic(store, 'hat', 'crown').unlocked, true);
  assert.equal(cosmetic(store, 'trail', 'confetti').unlocked, false);
  snapshot(store, 'idaho-trip', { characterId: 'idaho', complete: true });
  assert.equal(cosmetic(store, 'trail', 'confetti').unlocked, true);
});

test('high-water snapshots do not sum repeated counters or combine different runs', () => {
  const storage = memory(), store = new Persistence(storage);
  snapshot(store, 'a', { metrics: { hits: 60, coinsCollected: 7 } });
  const writes = storage.writes;
  assert.deepEqual(snapshot(store, 'a', { metrics: { hits: 60, coinsCollected: 7 } }), { changed: false, unlocks: [] });
  assert.equal(storage.writes, writes, 'unchanged batches do not rewrite storage');
  snapshot(store, 'b', { metrics: { hits: 60, coinsCollected: 7 } });
  assert.equal(character(store, 'billy').current, 60);
  assert.equal(character(store, 'roland').current, 7);
  snapshot(store, 'a', { metrics: { hits: 20, coinsCollected: 1 } });
  assert.equal(character(store, 'billy').current, 60, 'an older snapshot cannot erase progress');
});

test('practice snapshots and terminal calls cannot unlock anything or create a run ledger', () => {
  const store = new Persistence(memory()), before = JSON.stringify(store.data);
  snapshot(store, 'lab', { practice: 1, complete: true, worldIndex: 2, upgrades: 9, kills: 100, metrics: { hits: 1000, dashes: 1000, coinsCollected: 1000 } });
  store.recordJourney({ runId: 'lab', practice: true, time: 10 });
  store.recordCompletion({ runId: 'lab:0', practice: true, time: 10 });
  assert.equal(JSON.stringify(store.data), before);
});

test('death keeps earned milestones, seals the run, and cannot later become a victory', () => {
  const storage = memory(), store = new Persistence(storage);
  snapshot(store, 'dead', { dead: true, upgrades: 3, metrics: { hits: 50 } });
  assert.equal(character(store, 'kieran').unlocked, true);
  const loaded = new Persistence(storage), before = JSON.stringify(loaded.data);
  snapshot(loaded, 'dead', { complete: true, metrics: { hits: 100 } });
  assert.equal(loaded.recordJourney({ runId: 'dead', time: 99 }), false);
  assert.equal(JSON.stringify(loaded.data), before);
  assert.equal(character(loaded, 'idaho').unlocked, false);
});

test('all victory entry points share a ledger, including repeats after another run and reload', () => {
  const storage = memory(), store = new Persistence(storage);
  snapshot(store, 'a', { complete: true, metrics: { hits: 100 } });
  assert.equal(store.recordJourney({ runId: 'a', time: 100 }), true);
  assert.equal(store.recordJourney({ runId: 'b', time: 90 }), true);
  const loaded = new Persistence(storage);
  assert.equal(loaded.recordJourney({ runId: 'a', time: 50 }), false);
  assert.equal(snapshot(loaded, 'a', { complete: true }).changed, false);
  assert.equal(loaded.progress.journeys, 2);
  assert.equal(loaded.progress.bestJourneyTime, 90);
  assert.equal(loaded.data.progression.victories.otto, 2);
  loaded.recordCompletion({ runId: 'a:0', time: 20 });
  loaded.recordCompletion({ runId: 'b:0', time: 30 });
  assert.equal(new Persistence(storage).recordCompletion({ runId: 'a:0', time: 10 }), false);
});

test('legacy Otto victories are grandfathered without losing preferences or records', () => {
  const raw = { version: 1, settings: { muted: true, shakeEnabled: false, musicEnabled: false }, progress: { completions: 7, journeys: 2, bestTime: 123, bestJourneyTime: 456, lastSeed: 'old', lastRunId: 'last-floor', lastJourneyRunId: 'old-win', worldClears: [3, 2, 2] } };
  const storage = memory(JSON.stringify(raw)), store = new Persistence(storage);
  assert.deepEqual(store.settings, raw.settings);
  assert.deepEqual(store.progress, raw.progress);
  assert.equal(character(store, 'idaho').unlocked, true);
  assert.equal(store.data.progression.victories.otto, 2);
  assert.equal(cosmetic(store, 'hat', 'crown').unlocked, true);
  assert.equal(cosmetic(store, 'trail', 'confetti').unlocked, false);
  assert.equal(store.recordJourney({ runId: 'old-win', time: 10 }), false);
  store.save();
  assert.equal(new Persistence(storage).data.progression.victories.otto, 2, 'migration runs once');
});

test('legacy floor-only records cannot unlock Idaho or the home crown', () => {
  const store = new Persistence(memory(JSON.stringify({ version: 1, progress: { completions: 20, worldClears: [20, 0, 0] } })));
  assert.equal(character(store, 'dax').unlocked, true);
  assert.equal(character(store, 'idaho').unlocked, false);
  assert.equal(cosmetic(store, 'hat', 'crown').unlocked, false);
});

test('selected character and separate wardrobes survive reload without affecting other characters', () => {
  const storage = memory(), store = new Persistence(storage);
  snapshot(store, 'home', { complete: true, upgrades: 3, metrics: { coinsCollected: 12, dashes: 15 } });
  assert.equal(store.setCosmetic('otto', 'hat', 'sunhat'), true);
  assert.equal(store.setCosmetic('otto', 'outfit', 'trail'), true);
  assert.equal(store.setCosmetic('idaho', 'hat', 'crown'), true);
  assert.equal(store.setCosmetic('idaho', 'trail', 'dust'), true);
  assert.equal(store.selectCharacter('idaho'), true);
  const loaded = new Persistence(storage);
  assert.equal(loaded.selectedCharacter, 'idaho');
  assert.deepEqual(loaded.getCosmetics('otto'), { hat: 'sunhat', outfit: 'trail', trail: 'none' });
  assert.deepEqual(loaded.getCosmetics('idaho'), { hat: 'crown', outfit: 'default', trail: 'dust' });
  const copy = loaded.getCosmetics('idaho'); copy.hat = 'sunhat';
  assert.equal(loaded.getCosmetics('idaho').hat, 'crown', 'returned choices cannot mutate persistence');
});

test('locked or invalid selections are rejected, including malformed saved appearance choices', () => {
  const store = new Persistence(memory());
  for (const id of ['idaho', 'unknown', '__proto__']) assert.equal(store.selectCharacter(id), false);
  assert.equal(store.setCosmetic('otto', 'hat', 'crown'), false);
  assert.equal(store.setCosmetic('idaho', 'hat', 'default'), false);
  assert.equal(store.setCosmetic('otto', '__proto__', 'default'), false);
  assert.equal(store.setCosmetic('otto', 'trail', 'sunhat'), false);
  store.data.profile = { selectedCharacter: 'idaho', cosmetics: { otto: { hat: 'crown', outfit: 12, trail: 'unknown', hp: 99 }, idaho: { hat: 'crown' } } };
  const loaded = new Persistence(memory(JSON.stringify(store.data)));
  assert.equal(loaded.selectedCharacter, 'otto');
  assert.deepEqual(loaded.getCosmetics('otto'), DEFAULT_COSMETICS);
  assert.deepEqual(loaded.getCosmetics('idaho'), DEFAULT_COSMETICS);
});

test('bad progression fields, invalid snapshots, and changed character IDs do not unlock content', () => {
  const raw = { version: 2, progression: { best: { hits: '100', coins: -4, upgrades: Infinity }, victories: { otto: '1' }, worldsCleared: ['true'], runs: [null, {}, { id: 'bad', characterId: '__proto__' }], completedFloors: 'bad' }, profile: null };
  const store = new Persistence(memory(JSON.stringify(raw)));
  assert.deepEqual(store.availableCharacters(), ['otto']);
  for (const value of [null, {}, { runId: '' }, { runId: 'invalid', characterId: 'unknown' }, { runId: 'locked', characterId: 'idaho', complete: true }, { runId: 'invalid', complete: 'true' }, { runId: 'both', complete: true, dead: true }]) assert.equal(store.recordRun(value).changed, false);
  snapshot(store, 'identity', { worldIndex: 1 });
  assert.equal(snapshot(store, 'identity', { characterId: 'dax', complete: true }).changed, false);
  assert.equal(store.data.progression.victories.dax, 0);
});

test('storage failures preserve earned unlocks and accepted choices in memory', () => {
  const store = new Persistence({ getItem: () => null, setItem: () => { throw new Error('QuotaExceeded'); } });
  snapshot(store, 'home', { complete: true });
  assert.equal(store.available, false);
  assert.equal(store.selectCharacter('idaho'), true);
  assert.equal(store.setCosmetic('idaho', 'hat', 'crown'), true);
  assert.equal(store.selectedCharacter, 'idaho');
  assert.equal(store.getCosmetics().hat, 'crown');
});

test('restoring diagnostic data also restores milestone deduplication state', () => {
  const store = new Persistence(memory()), before = JSON.stringify(store.data);
  snapshot(store, 'fixture', { complete: true });
  store.recordJourney({ runId: 'fixture', time: 50 });
  store.data = JSON.parse(before);
  assert.deepEqual(store.availableCharacters(), ['otto']);
  assert.equal(snapshot(store, 'fixture', { complete: true }).changed, true);
  assert.equal(store.recordJourney({ runId: 'fixture', time: 50 }), true);
});

test('real model snapshots use cumulative economy stats, and cosmetic reset choices leave Otto stats unchanged', () => {
  const store = new Persistence(memory()), game = new Game(441);
  game.metrics.coinsCollected = 12; game.coins = 2;
  game.metrics.hits = 100; game.metrics.dashes = 15; game.kills = 50;
  game.upgrades = new Set(['fork', 'soda', 'hot']);
  store.recordRun({ runId: 'model', characterId: game.characterId, worldIndex: game.worldIndex, metrics: game.metrics, upgrades: game.upgrades, kills: game.kills });
  for (const id of ['kieran', 'roland', 'billy']) assert.equal(character(store, id).unlocked, true);
  store.setCosmetic('otto', 'hat', 'starcap'); store.setCosmetic('otto', 'outfit', 'midnight'); store.setCosmetic('otto', 'trail', 'sparkle');
  game.reset(0, 441, { characterId: store.selectedCharacter, cosmetics: store.getCosmetics() });
  assert.equal(game.player.hp, 6); assert.equal(game.player.maxHp, 6); assert.equal(game.player.r, 23);
  assert.equal(game.upgrades.size, 0);
  assert.deepEqual(game.player.cosmetics, store.getCosmetics());
  game.reset(1, 441, { characterId: 'billy', cosmetics: store.getCosmetics() });
  assert.equal(game.characterId, 'otto');
  assert.deepEqual(game.player.cosmetics, DEFAULT_COSMETICS);
});

test('hundreds of journeys retain bounded history and reject ancient terminal replays after reload', () => {
  const storage = memory(), store = new Persistence(storage), total = RUN_HISTORY_LIMIT + 80;
  for (let i = 0; i < total; i++) {
    const runId = 'long-history-' + i;
    snapshot(store, runId, { metrics: { hits: 100 }, upgrades: 3 });
    for (let worldIndex = 0; worldIndex < 3; worldIndex++) {
      assert.equal(store.recordCompletion({ runId: runId + ':' + worldIndex, time: 100, worldIndex }), true);
    }
    assert.equal(snapshot(store, runId, { complete: true }).changed, true);
    assert.equal(store.recordJourney({ runId, time: 400 }), true);
  }
  const loaded = new Persistence(storage);
  assert.equal(loaded.data.progression.historyPruned, true);
  assert.equal(loaded.data.progression.runs.length, RUN_HISTORY_LIMIT);
  assert.equal(loaded.data.progression.completedJourneys.length, RUN_HISTORY_LIMIT);
  assert.equal(loaded.data.progression.completedFloors.length, FLOOR_HISTORY_LIMIT);
  assert.equal(loaded.progress.journeys, total);
  assert.equal(loaded.progress.completions, total * 3);
  assert.equal(loaded.data.progression.victories.otto, total);
  assert.equal(character(loaded, 'billy').unlocked, true);
  assert.equal(snapshot(loaded, 'long-history-0', { complete: true }).changed, false);
  assert.equal(loaded.recordJourney({ runId: 'long-history-0', time: 1 }), false);
  assert.equal(loaded.recordCompletion({ runId: 'long-history-0:0', time: 1 }), false);
  assert.equal(loaded.progress.journeys, total);
  assert.ok(JSON.stringify(loaded.data).length < 90_000, 'bounded metadata remains comfortably below browser storage quotas');
  snapshot(loaded, 'next-normal-run');
  assert.equal(loaded.recordJourney({ runId: 'next-normal-run', time: 300 }), true, 'new registered journeys still count');
});
