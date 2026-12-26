import test from 'node:test';
import assert from 'node:assert/strict';
import { findMenuTarget } from '../public/menu-navigation.js';

const rect = (left, top, width = 100, height = 60, extra = {}) => ({ left, top, right: left + width, bottom: top + height, width, height, ...extra });
const grid = (columns, rows, x = 0, y = 0) => Array.from({ length: columns * rows }, (_, i) => rect(x + i % columns * 120, y + Math.floor(i / columns) * 80));
const left = { x: -1, y: 0 }, right = { x: 1, y: 0 }, up = { x: 0, y: -1 }, down = { x: 0, y: 1 };

test('three-by-two roster navigation follows rows and columns, with lane-only wrapping', () => {
  const roster = grid(3, 2);
  assert.equal(findMenuTarget(roster, 0, right), 1);
  assert.equal(findMenuTarget(roster, 1, right), 2);
  assert.equal(findMenuTarget(roster, 2, right), 0);
  assert.equal(findMenuTarget(roster, 0, left), 2);
  assert.equal(findMenuTarget(roster, 1, down), 4);
  assert.equal(findMenuTarget(roster, 4, up), 1);
  assert.equal(findMenuTarget(roster, 4, down), 1);
  assert.equal(findMenuTarget(roster, 2, up), 5);
});

test('roster arrows can reach a detail-panel action physically to the right', () => {
  const roster = [...grid(3, 2), rect(400, 80, 160), rect(400, 160, 160)];
  assert.equal(findMenuTarget(roster, 5, right), 6);
  assert.equal(findMenuTarget(roster, 6, left), 5);
  assert.equal(findMenuTarget(roster, 6, down), 7);
  assert.equal(findMenuTarget(roster, 2, right), 6, 'a diagonal move can reach the adjacent detail panel');
});

test('three wardrobe columns keep vertical movement within a column and reach a footer', () => {
  const wardrobe = [...grid(3, 4), rect(0, 340, 340)];
  assert.equal(findMenuTarget(wardrobe, 0, down), 3);
  assert.equal(findMenuTarget(wardrobe, 4, down), 7);
  assert.equal(findMenuTarget(wardrobe, 7, down), 10);
  assert.equal(findMenuTarget(wardrobe, 10, right), 11);
  assert.equal(findMenuTarget(wardrobe, 10, down), 12);
  assert.equal(findMenuTarget(wardrobe, 12, up), 10, 'footer returns to the closest column center');
  assert.equal(findMenuTarget(wardrobe, 9, left), 11, 'left edge wraps in the bottom row');
});

test('DOM column-major order does not change the visual wardrobe directions', () => {
  const wardrobe = Array.from({ length: 12 }, (_, i) => rect(Math.floor(i / 4) * 120, i % 4 * 80));
  assert.equal(findMenuTarget(wardrobe, 1, right), 5);
  assert.equal(findMenuTarget(wardrobe, 5, right), 9);
  assert.equal(findMenuTarget(wardrobe, 5, down), 6);
  assert.equal(findMenuTarget(wardrobe, 3, down), 0);
});

test('two-by-two lab and a full-width footer are reachable without flattening rows', () => {
  const lab = [...grid(2, 2), rect(0, 180, 220), rect(0, 260, 220)];
  assert.equal(findMenuTarget(lab, 0, right), 1);
  assert.equal(findMenuTarget(lab, 1, down), 3);
  assert.equal(findMenuTarget(lab, 2, down), 4);
  assert.equal(findMenuTarget(lab, 3, down), 4);
  assert.equal(findMenuTarget(lab, 4, down), 5);
  assert.equal(findMenuTarget(lab, 5, up), 4);
  assert.equal(findMenuTarget(lab, 0, left), 1);
});

test('vertical stacks wrap up and down while left and right stay put', () => {
  const buttons = [rect(0, 0), rect(0, 80), rect(0, 160)];
  assert.equal(findMenuTarget(buttons, 0, down), 1);
  assert.equal(findMenuTarget(buttons, 2, down), 0);
  assert.equal(findMenuTarget(buttons, 0, up), 2);
  assert.equal(findMenuTarget(buttons, 1, left), 1);
  assert.equal(findMenuTarget(buttons, 1, right), 1);
});

test('horizontal title links wrap in their own row and connect to the wide button above', () => {
  const buttons = [rect(0, 0, 340), rect(0, 80), rect(120, 80), rect(240, 80)];
  assert.equal(findMenuTarget(buttons, 1, right), 2);
  assert.equal(findMenuTarget(buttons, 3, right), 1);
  assert.equal(findMenuTarget(buttons, 1, left), 3);
  assert.equal(findMenuTarget(buttons, 3, up), 0);
  assert.equal(findMenuTarget(buttons, 0, down), 2);
});

test('same-row and same-column overlap take priority over nearby diagonal targets', () => {
  const buttons = [rect(0, 0), rect(120, 80), rect(300, 0), rect(0, 240)];
  assert.equal(findMenuTarget(buttons, 0, right), 2);
  assert.equal(findMenuTarget(buttons, 0, down), 3);
});

test('disabled, hidden, and zero-size entries are skipped without renumbering records', () => {
  const buttons = [rect(0, 0), rect(120, 0, 100, 60, { disabled: true }), rect(240, 0, 100, 60, { hidden: true }), rect(360, 0, 0), rect(480, 0)];
  assert.equal(findMenuTarget(buttons, 0, right), 4);
  assert.equal(findMenuTarget(buttons, 4, right), 0);
  assert.equal(findMenuTarget(buttons, 1, right), 0);
});

test('clipped scroll content and negative coordinates remain reachable', () => {
  const buttons = [rect(20, -180), rect(20, -100), rect(20, -20), rect(20, 60), rect(20, 140)];
  assert.equal(findMenuTarget(buttons, 2, up), 1);
  assert.equal(findMenuTarget(buttons, 3, down), 4);
  assert.equal(findMenuTarget(buttons, 4, down), 0);
});

test('an almost perpendicular diagonal does not steal a horizontal move', () => {
  const buttons = [rect(0, 0), rect(4, 300)];
  assert.equal(findMenuTarget(buttons, 0, right), 0);
  assert.equal(findMenuTarget(buttons, 0, down), 1);
});

test('ties are deterministic and use original index only after geometry', () => {
  const buttons = [rect(0, 80), rect(120, 0), rect(120, 160)];
  for (let i = 0; i < 5; i++) assert.equal(findMenuTarget(buttons, 0, right), 1);
  const unequal = [rect(0, 80), rect(120, 200), rect(120, 0)];
  assert.equal(findMenuTarget(unequal, 0, right), 2);
});

test('empty, invalid current, missing direction, and one-button menus are safe', () => {
  assert.equal(findMenuTarget([], 0, down), -1);
  assert.equal(findMenuTarget(null, 0, down), -1);
  assert.equal(findMenuTarget([rect(0, 0, 10, 10, { hidden: true })], 0, down), -1);
  const buttons = [rect(0, 0), rect(0, 80)];
  assert.equal(findMenuTarget(buttons, -1, down), 0);
  assert.equal(findMenuTarget(buttons, 1), 1);
  assert.equal(findMenuTarget(buttons, 1, null), 1);
  assert.equal(findMenuTarget([rect(0, 0)], 0, right), 0);
});

test('dominant analog axis determines direction, with horizontal ties', () => {
  const buttons = grid(3, 2);
  assert.equal(findMenuTarget(buttons, 0, { x: .9, y: .2 }), 1);
  assert.equal(findMenuTarget(buttons, 0, { x: .2, y: .9 }), 3);
  assert.equal(findMenuTarget(buttons, 0, { x: .8, y: .8 }), 1);
  assert.equal(findMenuTarget(buttons, 1, { x: NaN, y: 0 }), 1);
});

test('rectangle normalization accepts dimensions without edges and rejects invalid geometry', () => {
  const buttons = [{ left: 0, top: 0, width: 100, height: 60 }, { left: 120, top: 0, width: 100, height: 60 }, rect(NaN, 0), rect(300, 0, -10)];
  assert.equal(findMenuTarget(buttons, 0, right), 1);
  assert.equal(findMenuTarget(buttons, 1, right), 0);
});

test('navigation is pure and does not mutate caller records or their order', () => {
  const buttons = grid(3, 2).map(Object.freeze), before = JSON.stringify(buttons);
  Object.freeze(buttons);
  findMenuTarget(buttons, 4, up); findMenuTarget(buttons, 0, left);
  assert.equal(JSON.stringify(buttons), before);
});
