import test from 'node:test';
import assert from 'node:assert/strict';
import { Input } from '../public/input.js';

function harness(t) {
  const oldWindow = globalThis.window, oldDocument = globalThis.document;
  const target = () => {
    const listeners = new Map();
    return {
      addEventListener(type, fn) { if (!listeners.has(type)) listeners.set(type, new Set()); listeners.get(type).add(fn); },
      removeEventListener(type, fn) { listeners.get(type)?.delete(fn); },
      emit(type, values = {}) {
        const event = { target: { tagName: 'BODY' }, preventDefault() { this.prevented = true; }, ...values };
        for (const fn of listeners.get(type) || []) fn(event);
        return event;
      },
    };
  };
  const host = target(), canvas = target(), page = { ...target(), hidden: false };
  canvas.getBoundingClientRect = () => ({ left: 100, top: 50, width: 960, height: 540 });
  globalThis.window = host;
  globalThis.document = page;
  const pad = { index: 0, id: 'Simulated standard Xbox controller', mapping: 'standard', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  let connected = true;
  const input = new Input(canvas, { getGamepads: () => connected ? [pad] : [] });
  t.after(() => { input.destroy(); if (oldWindow === undefined) delete globalThis.window; else globalThis.window = oldWindow; if (oldDocument === undefined) delete globalThis.document; else globalThis.document = oldDocument; });
  return { input, pad, host, canvas, page, connect(value) { connected = value; }, press(index, value = true) { pad.buttons[index] = { pressed: value, value: +value }; } };
}

test('simulated standard pad supports analog movement, right-stick puke, trigger fire, dash, and menu controls', t => {
  const h = harness(t);
  assert.equal(h.input.update().connected, true);
  h.pad.axes = [0.1, -0.1, 0.1, 0.1];
  assert.equal(h.input.update().moveX, 0, 'small stick drift stays in the deadzone');
  h.pad.axes = [1, -1, 0, 1];
  let action = h.input.update();
  assert.ok(Math.abs(Math.hypot(action.moveX, action.moveY) - 1) < 1e-9, 'diagonal movement is normalized');
  assert.equal(action.aimY, 1);
  assert.equal(action.fire, true);
  h.pad.axes = [0, 0, 0, 0];
  h.press(7); action = h.input.update();
  assert.equal(action.fire, true);
  assert.equal(action.aimY, 1, 'RT retains the previous aim direction');
  h.press(7, false);
  for (const [index, field] of [[6, 'dash'], [4, 'dash'], [9, 'pause'], [8, 'restart'], [0, 'confirm'], [1, 'back']]) {
    h.press(index); assert.equal(h.input.update()[field], true, `${field} is available`);
    assert.equal(h.input.update()[field], false, `${field} triggers only once while held`);
    h.press(index, false); h.input.update();
  }
  h.press(13); assert.equal(h.input.update().menuDelta, 1);
  h.press(13, false); h.input.update();
  h.pad.axes[1] = -1; assert.equal(h.input.update().menuDelta, -1);
});

test('clearing menu input suppresses a held confirm; disconnect and reconnect are reported once', t => {
  const h = harness(t);
  h.input.update();h.press(0);
  assert.equal(h.input.update().confirm, true);
  h.input.clear();
  assert.equal(h.input.update().confirm, false, 'entering a new menu does not activate its first button');
  h.connect(false);
  assert.equal(h.input.update().disconnected, true);
  assert.equal(h.input.update().disconnected, false);
  assert.equal(h.input.mode, 'keyboard');
  h.press(0, false);h.connect(true);
  assert.equal(h.input.update().connected, true);
  assert.equal(h.input.update().connected, false);
  h.press(0);assert.equal(h.input.update().confirm, true, 'controller works after reconnect');
});

test('keyboard, scaled mouse aim, and blur recovery prevent stuck movement and fire', t => {
  const h = harness(t);h.connect(false);
  h.host.emit('keydown', { code: 'KeyD' });
  h.canvas.emit('pointerdown', { button: 0, clientX: 800, clientY: 250 });
  let action = h.input.update({ x: 960, y: 540 });
  assert.equal(action.moveX, 1);
  assert.equal(action.fire, true);
  assert.ok(action.aimX > 0 && action.aimY < 0, 'mouse position is mapped from scaled canvas coordinates');
  h.host.emit('blur');action = h.input.update();
  assert.equal(action.moveX, 0);assert.equal(action.fire, false);
  h.host.emit('focus');action = h.input.update();
  assert.equal(action.moveX, 0);assert.equal(action.fire, false);
  h.host.emit('keydown', { code: 'KeyW' });assert.equal(h.input.update().moveY, -1);
  h.host.emit('keyup', { code: 'KeyW' });assert.equal(h.input.update().moveY, 0);
  h.host.emit('keydown', { code: 'KeyR' });assert.equal(h.input.update().restart, true);
  assert.equal(h.input.update().restart, false);
});

test('snack-machine keyboard interaction is a press edge and preserves menu confirmation', t => {
  const h = harness(t);h.connect(false);
  const event = h.host.emit('keydown', { code: 'KeyE' });
  let action = h.input.update();
  assert.equal(event.prevented, true);
  assert.equal(action.interact, true);
  assert.equal(action.confirm, false, 'E opens the machine without acting as menu confirm');
  assert.equal(h.input.update().interact, false, 'holding E does not reopen the machine');
  h.input.clear();
  h.host.emit('keydown', { code: 'KeyE', repeat: true });
  assert.equal(h.input.update().interact, false, 'key repeat after opening the shop remains suppressed');
  h.host.emit('keyup', { code: 'KeyE' });
  h.host.emit('keydown', { code: 'Enter' });
  action = h.input.update();
  assert.equal(action.interact, true);
  assert.equal(action.confirm, true, 'Enter can open a machine or confirm a menu choice');
  h.input.clear();
  h.host.emit('keydown', { code: 'Enter', repeat: true });
  action = h.input.update();
  assert.equal(action.interact, false);
  assert.equal(action.confirm, false, 'held Enter cannot purchase when the shop opens');
  h.host.emit('keyup', { code: 'Enter' });
  h.host.emit('keydown', { code: 'Enter' });
  assert.equal(h.input.update().confirm, true, 'a fresh press can purchase');
});

test('Xbox A opens the machine once and must be released before a purchase', t => {
  const h = harness(t);h.input.update();h.press(0);
  let action = h.input.update();
  assert.equal(action.interact, true);
  assert.equal(action.confirm, true);
  h.input.clear();
  for(let i=0;i<30;i++){
    action=h.input.update();
    assert.equal(action.interact, false);
    assert.equal(action.confirm, false, 'holding the opening button never confirms a purchase');
  }
  h.press(0,false);h.input.update();h.press(0);
  action=h.input.update();
  assert.equal(action.confirm,true);
  assert.equal(action.interact,true);
  h.input.clear();h.press(0,false);h.input.update();h.press(1);
  assert.equal(h.input.update().back,true,'B remains available to leave the shop');
  h.host.emit('blur');h.press(0);
  action=h.input.update();
  assert.equal(action.interact,false);
  assert.equal(action.confirm,false,'an unfocused window cannot buy snacks');
});

test('confirm, back and restart held through an ending cannot activate the following menu',t=>{
 const h=harness(t);h.input.update();
 h.press(0);h.press(1);h.press(8);h.press(9);
 h.input.update();h.input.clear();
 for(let frame=0;frame<120;frame++)h.input.update();
 h.input.clear();
 let action=h.input.update();
 for(const field of ['confirm','back','restart','pause'])assert.equal(action[field],false,field+' does not carry into the ending menu');
 for(const index of [0,1,8,9])h.press(index,false);
 h.input.update();h.press(0);action=h.input.update();
 assert.equal(action.confirm,true,'a fresh A press can skip credits or choose a menu action');
});

test('first connection still recognizes a deliberate held controller button',t=>{
 const h=harness(t);h.press(0);
 const action=h.input.update();
 assert.equal(action.connected,true);assert.equal(action.confirm,true);assert.equal(action.interact,true);
});

test('returning after blur resyncs held buttons even when no frames ran in the background',t=>{
 const h=harness(t);h.input.update();
 for(const [index,fields] of [[0,['confirm','interact']],[1,['back']],[8,['restart']],[9,['pause']],[4,['dash']],[6,['dash']]]){
  h.host.emit('blur');h.press(index);h.host.emit('focus');
  for(let frame=0;frame<10;frame++){
   const action=h.input.update();
   for(const field of fields)assert.equal(action[field],false,`${field} waits for a foreground release`);
  }
  h.press(index,false);h.input.update();h.press(index);
  const fresh=h.input.update();for(const field of fields)assert.equal(fresh[field],true,`${field} accepts the fresh press`);
  h.press(index,false);h.input.update();
 }
});

test('hidden-to-visible without blur also suppresses buttons pressed during a stopped animation loop',t=>{
 const h=harness(t);h.input.update();
 h.page.hidden=true;h.page.emit('visibilitychange');
 for(const index of [0,1,8,9])h.press(index);
 h.page.hidden=false;h.page.emit('visibilitychange');
 const first=h.input.update();
 for(const field of ['confirm','interact','back','restart','pause'])assert.equal(first[field],false);
 h.input.clear();const held=h.input.update();
 for(const field of ['confirm','interact','back','restart','pause'])assert.equal(held[field],false,'menu clears preserve the resynced held buttons');
 for(const index of [0,1,8,9])h.press(index,false);
 h.input.update();h.press(1);assert.equal(h.input.update().back,true);
});

test('hidden frames stay inactive and resync waits until the page is both visible and focused',t=>{
 const h=harness(t);h.input.update();h.host.emit('blur');
 h.page.hidden=true;h.page.emit('visibilitychange');h.pad.axes=[1,1,0,1];h.press(0);h.press(15);h.press(7);
 let action=h.input.update();
 assert.equal(action.confirm,false);assert.equal(action.fire,false);assert.equal(action.moveX,0);assert.equal(action.menuX,0);
 h.page.hidden=false;h.page.emit('visibilitychange');h.input.update();
 h.host.emit('focus');action=h.input.update();assert.equal(action.confirm,false);
 h.press(0,false);h.input.update();h.press(0);assert.equal(h.input.update().confirm,true);
});

test('a fresh keyboard press after focus is not swallowed by controller resync',t=>{
 const h=harness(t);h.input.update();h.host.emit('blur');h.press(1);h.host.emit('focus');
 h.host.emit('keydown',{code:'Enter'});const action=h.input.update();
 assert.equal(action.confirm,true);assert.equal(action.back,false);
 h.host.emit('keyup',{code:'Enter'});assert.equal(h.input.update().confirm,false);
});

const menuVector = action => [action.menuX, action.menuY];

test('all four D-pad directions emit one spatial menu axis and preserve vertical legacy output', t => {
  const h = harness(t); h.input.update();
  for (const [index, expected] of [[14, [-1, 0]], [15, [1, 0]], [12, [0, -1]], [13, [0, 1]]]) {
    h.press(index);
    const action = h.input.update();
    assert.deepEqual(menuVector(action), expected);
    assert.equal(action.menuDelta, expected[1]);
    assert.equal(action.confirm, false); assert.equal(action.fire, false);
    assert.deepEqual([action.moveX, action.moveY], [0, 0], 'D-pad menu controls do not change left-stick movement');
    assert.deepEqual(menuVector(h.input.update(undefined, .01)), [0, 0], 'held direction waits for repeat');
    h.press(index, false); assert.deepEqual(menuVector(h.input.update()), [0, 0]);
  }
});

test('arrow keys and WASD each cover all four menu directions without generating confirm', t => {
  const h = harness(t); h.connect(false);
  for (const [code, expected] of [
    ['ArrowLeft', [-1, 0]], ['ArrowRight', [1, 0]], ['ArrowUp', [0, -1]], ['ArrowDown', [0, 1]],
    ['KeyA', [-1, 0]], ['KeyD', [1, 0]], ['KeyW', [0, -1]], ['KeyS', [0, 1]],
  ]) {
    const event = h.host.emit('keydown', { code });
    const action = h.input.update();
    assert.equal(event.prevented, true);
    assert.deepEqual(menuVector(action), expected, code);
    assert.equal(action.menuDelta, expected[1]);
    assert.equal(action.confirm, false);
    h.host.emit('keydown', { code, repeat: true });
    assert.deepEqual(menuVector(h.input.update(undefined, .01)), [0, 0], 'OS key repeats do not bypass menu timing');
    h.host.emit('keyup', { code }); h.input.update();
  }
});

test('left stick supports horizontal and vertical menus while low deflections stay quiet', t => {
  const h = harness(t); h.input.update();
  h.pad.axes[0] = .4;
  let action = h.input.update();
  assert.ok(action.moveX > 0, 'small deflection can move the player');
  assert.deepEqual(menuVector(action), [0, 0], 'menu threshold is higher than movement deadzone');
  for (const [x, y, expected] of [[1, 0, [1, 0]], [-1, 0, [-1, 0]], [0, -1, [0, -1]], [0, 1, [0, 1]]]) {
    h.pad.axes = [x, y, 0, 0];
    action = h.input.update();
    assert.deepEqual(menuVector(action), expected);
    assert.equal(action.menuDelta, expected[1]);
    assert.equal(action.confirm, false);
    h.pad.axes = [0, 0, 0, 0]; h.input.update();
  }
});

test('stick diagonal wobble keeps its axis until the other axis clearly wins', t => {
  const h = harness(t); h.input.update();
  h.pad.axes = [.86, .80, 0, 0];
  assert.deepEqual(menuVector(h.input.update()), [1, 0]);
  let repeats = 0;
  for (let i = 0; i < 25; i++) {
    h.pad.axes = i % 2 ? [.80, .86, 0, 0] : [.86, .80, 0, 0];
    const action = h.input.update(undefined, .02);
    assert.equal(action.menuY, 0, 'slight diagonal wobble never changes rows');
    if (action.menuX) { assert.equal(action.menuX, 1); repeats++; }
  }
  assert.ok(repeats >= 2);
  h.pad.axes = [.25, .95, 0, 0];
  assert.deepEqual(menuVector(h.input.update()), [0, 1], 'a clearly vertical stick immediately changes axis');
  for (let i = 0; i < 12; i++) {
    h.pad.axes = i % 2 ? [.86, .80, 0, 0] : [.80, .86, 0, 0];
    const action = h.input.update(undefined, .02);
    assert.equal(action.menuX, 0, 'the same diagonal wobble now keeps the vertical axis');
    assert.ok(action.menuY === 0 || action.menuY === 1);
  }
  h.pad.axes = [0, 0, 0, 0]; h.input.update();
  h.pad.axes = [.85, .85, 0, 0];
  assert.deepEqual(menuVector(h.input.update()), [1, 0], 'neutral resets the diagonal axis preference');
});

test('menu repeat is timed, neutral rearms immediately, and direction changes do not wait', t => {
  const h = harness(t); h.input.update(); h.press(15);
  assert.deepEqual(menuVector(h.input.update()), [1, 0]);
  for (let i = 0; i < 8; i++) assert.deepEqual(menuVector(h.input.update(undefined, .02)), [0, 0]);
  assert.deepEqual(menuVector(h.input.update(undefined, .03)), [1, 0]);
  assert.deepEqual(menuVector(h.input.update(undefined, .01)), [0, 0]);
  h.press(15, false); h.press(14);
  assert.deepEqual(menuVector(h.input.update(undefined, .001)), [-1, 0], 'reversing direction emits immediately');
  h.press(14, false); h.input.update(undefined, .001); h.press(14);
  assert.deepEqual(menuVector(h.input.update(undefined, .001)), [-1, 0], 'a fresh press after neutral emits immediately');
  assert.deepEqual(menuVector(h.input.update(undefined, 10)), [0, 0], 'long frame gaps do not produce catch-up navigation');
  assert.deepEqual(menuVector(h.input.update(undefined, 10)), [-1, 0]);
});

test('opposite keys cancel within an axis, including mixed WASD and arrow keys', t => {
  const h = harness(t); h.connect(false);
  for (const codes of [['ArrowLeft', 'ArrowRight'], ['KeyA', 'KeyD'], ['KeyW', 'KeyS'], ['ArrowUp', 'ArrowDown'], ['ArrowRight', 'KeyA'], ['ArrowDown', 'KeyW']]) {
    h.input.clear();
    for (const code of codes) h.host.emit('keydown', { code });
    assert.deepEqual(menuVector(h.input.update()), [0, 0], codes.join(' + '));
  }
  h.input.clear();
  for (const code of ['KeyA', 'KeyD', 'KeyW']) h.host.emit('keydown', { code });
  assert.deepEqual(menuVector(h.input.update()), [0, -1], 'canceling the horizontal axis leaves the vertical axis usable');
});

test('opposite D-pad buttons cancel instead of falling through to the left stick', t => {
  const h = harness(t); h.input.update();
  h.pad.axes = [1, 0, 0, 0]; h.press(14); h.press(15);
  assert.deepEqual(menuVector(h.input.update()), [0, 0], 'Left + Right cancels despite a held stick');
  h.press(12);
  assert.deepEqual(menuVector(h.input.update()), [0, -1], 'an uncanceled D-pad axis still works');
  h.press(12, false); h.press(14, false); h.press(15, false); h.input.update();
  h.pad.axes = [0, 1, 0, 0]; h.press(12); h.press(13);
  assert.deepEqual(menuVector(h.input.update()), [0, 0], 'Up + Down cancels despite a held stick');
});

test('explicit keyboard navigation retains priority even when its opposite keys cancel', t => {
  const h = harness(t); h.input.update();
  h.pad.axes = [1, 0, 0, 0]; h.press(13);
  h.host.emit('keydown', { code: 'KeyA' }); h.host.emit('keydown', { code: 'KeyD' });
  assert.deepEqual(menuVector(h.input.update()), [0, 0], 'canceled keys do not delegate to a different input device');
  h.host.emit('keyup', { code: 'KeyA' });
  assert.deepEqual(menuVector(h.input.update()), [1, 0], 'a remaining keyboard direction wins over the D-pad');
  h.host.emit('keyup', { code: 'KeyD' });
  assert.deepEqual(menuVector(h.input.update()), [0, 1], 'releasing keyboard navigation restores D-pad control');
});

test('blur suppresses all navigation and clears keyboard repeat state until a fresh key press', t => {
  const h = harness(t); h.input.update();
  h.host.emit('keydown', { code: 'ArrowRight' });
  assert.deepEqual(menuVector(h.input.update()), [1, 0]);
  h.host.emit('blur'); h.pad.axes = [0, 1, 0, 0]; h.press(14); h.press(0);
  for (let i = 0; i < 30; i++) {
    const action = h.input.update(undefined, .03);
    assert.deepEqual(menuVector(action), [0, 0]);
    assert.equal(action.confirm, false);
  }
  h.pad.axes = [0, 0, 0, 0]; h.press(14, false); h.host.emit('focus');
  let action = h.input.update();
  assert.deepEqual(menuVector(action), [0, 0], 'the old held keyboard key cannot resume its repeat');
  assert.equal(action.confirm, false, 'held A sampled during blur is not a new confirmation');
  h.host.emit('keydown', { code: 'ArrowDown' });
  assert.deepEqual(menuVector(h.input.update()), [0, 1]);
});

test('confirm and back remain press edges alongside repeated spatial navigation', t => {
  const h = harness(t); h.input.update(); h.press(15); h.press(0);
  let action = h.input.update();
  assert.deepEqual(menuVector(action), [1, 0]); assert.equal(action.confirm, true);
  for (let i = 0; i < 30; i++) assert.equal(h.input.update(undefined, .03).confirm, false);
  h.press(0, false); h.input.update(); h.press(0);
  assert.equal(h.input.update().confirm, true, 'fresh A still confirms while a direction is held');
  h.press(1); assert.equal(h.input.update().back, true);
  assert.equal(h.input.update().back, false);
  h.input.clear(); h.host.emit('keydown', { code: 'Enter' });
  action = h.input.update(); assert.equal(action.confirm, true);
  assert.equal(h.input.update().confirm, false);
});

test('Tab retains native traversal and input fields do not become menu navigation', t => {
  const h = harness(t); h.connect(false);
  const tab = h.host.emit('keydown', { code: 'Tab' });
  assert.equal(tab.prevented, undefined, 'browser Tab traversal remains intact');
  assert.deepEqual(menuVector(h.input.update()), [0, 0]);
  for (const target of [{ tagName: 'INPUT' }, { tagName: 'TEXTAREA' }, { tagName: 'DIV', isContentEditable: true }]) {
    const event = h.host.emit('keydown', { code: 'ArrowRight', target });
    assert.equal(event.prevented, undefined);
    assert.deepEqual(menuVector(h.input.update()), [0, 0]);
  }
});
