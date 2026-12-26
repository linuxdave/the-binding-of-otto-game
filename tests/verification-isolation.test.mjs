import test from 'node:test';
import assert from 'node:assert/strict';
import { installVerification } from '../public/verification.js';
import { Game } from '../public/model.js';
import { Persistence, SAVE_KEY } from '../public/persistence.js';

// Minimal DOM and clock adapter exercises the actual review callbacks/runner.
// It does not launch a browser, wait thirty real seconds, or touch localStorage.
function harness(t) {
  const originals = new Map();
  const global = (key, value) => { originals.set(key, Object.getOwnPropertyDescriptor(globalThis, key)); Object.defineProperty(globalThis, key, { value, configurable: true, writable: true }); };
  t.after(() => { for (const [key, descriptor] of originals) { if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key]; } });
  class Element {
    constructor(tag) { this.tagName = tag.toUpperCase(); this.children = []; this.style = {}; this.dataset = {}; this.attributes = {}; this.disabled = false; this.textContent = ''; }
    append(...children) { this.children.push(...children); }
    set innerHTML(html) {
      this.children = []; const div = new Element('div'), pre = new Element('pre'); pre.id = 'verification-report';
      for (const match of html.matchAll(/<button\b([^>]*)>(.*?)<\/button>/g)) {
        const button = new Element('button'); button.id = /id="([^"]+)"/.exec(match[1])?.[1]; button.textContent = match[2]; button.disabled = /\bdisabled\b/.test(match[1]); div.append(button);
      }
      this.append(div, pre);
    }
    all() { return this.children.flatMap(child => [child, ...child.all()]); }
    querySelector(selector) { return this.all().find(node => selector.startsWith('#') ? node.id === selector.slice(1) : node.tagName.toLowerCase() === selector); }
    querySelectorAll(selector) { return this.all().filter(node => node.tagName.toLowerCase() === selector); }
    addEventListener(type, callback) { if (type === 'click') this.onclick = callback; }
    setAttribute(key, value) { this.attributes[key] = value; }
    getAttribute(key) { return this.attributes[key] ?? null; }
    scrollIntoView() {}
  }
  const body = new Element('body'), shell = new Element('div'); shell.id = 'shell'; body.append(shell);
  global('document', { body, hidden: false, createElement: tag => new Element(tag), getElementById: id => body.all().find(node => node.id === id) });
  global('navigator', { userAgent: 'Unit fixture', hardwareConcurrency: 1 });
  global('window', {}); global('innerWidth', 1920); global('innerHeight', 1080); global('devicePixelRatio', 1);
  const saved = new Map(), writes = [], storage = { getItem: key => saved.get(key) ?? null, setItem: (key, value) => { writes.push(key); saved.set(key, value); }, removeItem: key => { writes.push(key); saved.delete(key); } };
  global('localStorage', storage);
  const persistence = new Persistence(storage); persistence.data.settings.muted = true;
  const originalData = JSON.stringify(persistence.data); saved.set(SAVE_KEY, originalData); saved.set('binding-of-otto.local-verification.v2', 'previous diagnostic data');
  const game = new Game(42), canvas = { dataset: { performance: '{}' }, width: 1920, height: 1080, clientWidth: 1920, clientHeight: 1080 };
  let scene = 'title', runId = '', serial = 0, stamp = 0, onFrame = null, muted = true;
  const record = () => { if (runId && !game.comboTrial) persistence.recordRun({ runId, characterId: game.characterId, worldIndex: game.worldIndex, metrics: game.metrics, upgrades: game.upgrades, kills: game.kills }); };
  const start = (combo = 0, seed) => { record(); game.reset(combo, seed); runId = 'review-unit-' + ++serial; record(); scene = 'playing'; };
  const act = action => { if (action === 'title') { record(); scene = 'title'; } else if (action === 'mute') { muted = !muted; persistence.setSetting('muted', muted); } };
  const input = { getGamepads: () => [], clear() {} }, audio = { getStats: () => ({ muted }), unlock: () => Promise.resolve(true), setMusicEnabled() {} }, renderer = { shakeEnabled: true };
  global('performance', { now: () => stamp });
  global('requestAnimationFrame', callback => setImmediate(() => { stamp += 1000; record(); onFrame?.(); callback(stamp); }));
  installVerification({ game, input, audio, start, act, getScene: () => scene, canvas, persistence, renderer, endVerification: () => { runId = ''; } });
  return { game, input, persistence, writes, saved, originalData, getScene: () => scene, element: id => body.all().find(node => node.id === id), onFrame: callback => { onFrame = callback; } };
}

test('every formerly direct playable preview isolates start, periodic progress and menu settings writes', async t => {
  const h = harness(t), playerControllerProvider = h.input.getGamepads;
  const ids = ['machine', 'quiet', 'crowded', 'room', 'desert', 'city', 'boss', 'desert-boss', 'city-boss', 'treasure', 'character', 'next-boss'];
  let stagedMenus = 0;
  h.onFrame(() => {
    if (h.getScene() === 'playing') {
      assert.equal(h.input.getGamepads, playerControllerProvider, 'playable previews retain the real controller provider');
      // Represents changing Settings or collecting milestones during a preview.
      h.persistence.setSetting('shakeEnabled', false); h.game.metrics.hits = 100; stagedMenus++;
    }
  });
  for (const id of ids) {
    await h.element('verification-' + id).onclick();
    const report = JSON.parse(h.element('verification-report').textContent);
    assert.equal(report.status, 'PASS', id + ': ' + (report.error || ''));
    assert.equal(report.playerSaveUntouched, true, id);
    assert.equal(report.durationSeconds, 30, id);
    assert.equal(h.saved.get(SAVE_KEY), h.originalData, id);
    assert.equal(JSON.stringify(h.persistence.data), h.originalData, id);
    assert.equal(h.saved.get('binding-of-otto.local-verification.v2'), 'previous diagnostic data', id);
    assert.equal(h.element('verification-panel').dataset.running, 'false', id);
  }
  assert.ok(stagedMenus > 0);
  assert.ok(h.writes.length > 0, 'the checks exercise real persistence writes');
  assert.equal(h.writes.includes(SAVE_KEY), false, 'no actual player save write occurs, including cleanup');
});

test('Stop interrupts a playable preview and still restores data, storage provider and controls', async t => {
  const h = harness(t), originalProvider = h.persistence.storageProvider;
  h.onFrame(() => { if (h.getScene() === 'playing' && h.game.worldIndex === 1) h.element('verification-stop').onclick(); });
  await h.element('verification-machine').onclick();
  const report = JSON.parse(h.element('verification-report').textContent);
  assert.equal(report.status, 'ERROR'); assert.match(report.error, /Stopped by user/);
  assert.equal(report.playerSaveUntouched, true);
  assert.equal(h.persistence.storageProvider, originalProvider);
  assert.equal(h.saved.get(SAVE_KEY), h.originalData);
  assert.equal(JSON.stringify(h.persistence.data), h.originalData);
  assert.equal(h.writes.includes(SAVE_KEY), false);
  assert.equal(h.element('verification-panel').dataset.running, 'false');
  assert.equal(h.element('verification-stop').disabled, true);
  assert.equal(h.element('verification-machine').disabled, false);
  assert.equal(h.getScene(), 'title');
});
