const KEY_CODES = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft',
  'ArrowRight', 'Escape', 'KeyP', 'Space', 'KeyR', 'KeyM', 'KeyE', 'Enter',
]);

const unit = (x, y) => {
  const length = Math.hypot(x, y);
  return length ? [x / length, y / length] : [0, 0];
};

// Circular deadzone preserves diagonal direction and gives the full stick range.
const stick = (x = 0, y = 0) => {
  const length = Math.hypot(x, y);
  if (length <= 0.19) return [0, 0];
  const strength = Math.min(1, (length - 0.19) / 0.81);
  return [x / length * strength, y / length * strength];
};

export class Input {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.getGamepads = typeof options === 'function' ? options
      : options.getGamepads || (() => globalThis.navigator?.getGamepads?.() || []);
    this.mx = 0;
    this.my = 0;
    this.ax = 1;
    this.ay = 0;
    this.firing = false;
    this.mode = 'keyboard';
    this.connected = false;
    this.gamepadId = '';
    this._keys = new Set();
    this._pressed = new Set();
    this._mouse = { x: 0, y: 0, known: false, down: false };
    this._padIndex = null;
    this._padButtons = [];
    this._menuDirection = 0;
    this._menuRepeat = 0;
    this._focused = true;
    this._visible = !globalThis.document?.hidden;
    this._resyncPadButtons = !this._visible;
    this._listeners = [];

    const listen = (target, type, handler, options) => {
      target?.addEventListener?.(type, handler, options);
      this._listeners.push(() => target?.removeEventListener?.(type, handler, options));
    };
    const host = globalThis.window;
    listen(host, 'keydown', (event) => {
      if (event.code === 'Tab') this.mode = 'keyboard';
      if (!KEY_CODES.has(event.code)) return;
      const tag = event.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || event.target?.isContentEditable) return;
      event.preventDefault();
      if (!this._keys.has(event.code) && !event.repeat) this._pressed.add(event.code);
      this._keys.add(event.code);
      this.mode = 'keyboard';
    });
    listen(host, 'keyup', (event) => this._keys.delete(event.code));
    const updatePointer = (event) => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      this._mouse.x = (event.clientX - rect.left) * 1920 / rect.width;
      this._mouse.y = (event.clientY - rect.top) * 1080 / rect.height;
      this._mouse.known = true;
      this.mode = 'keyboard';
    };
    listen(host, 'pointermove', updatePointer);
    // Overlay buttons are outside the canvas, so clicking a menu cannot start firing.
    listen(canvas, 'pointerdown', (event) => {
      if (event.button !== 0) return;
      updatePointer(event);
      this._mouse.down = true;
      event.preventDefault();
    });
    listen(host, 'pointerup', (event) => {
      if (event.button === 0) this._mouse.down = false;
    });
    listen(host, 'pointercancel', () => { this._mouse.down = false; });
    listen(canvas, 'contextmenu', (event) => event.preventDefault());
    listen(host, 'blur', () => { this._focused = false; this._resyncPadButtons = true; this.clear(); });
    listen(host, 'focus', () => { this._focused = true; });
    const page = globalThis.document;
    listen(page, 'visibilitychange', () => {
      this._visible = !page.hidden;
      this._resyncPadButtons = true;
      this.clear();
    });
  }

  clear() {
    this._keys.clear();
    this._pressed.clear();
    this._mouse.down = false;
    this.mx = this.my = 0;
    this.firing = false;
    this._menuDirection = 0;
    this._menuRepeat = 0;
    // Preserve sampled pad buttons so a held confirm/pause is not a new press.
  }

  destroy() {
    this.clear();
    this._listeners.forEach((remove) => remove());
    this._listeners = [];
  }

  update(player = { x: 960, y: 540 }, dt = 1 / 60) {
    const active = this._focused && this._visible;
    let pads;
    try { pads = Array.from(this.getGamepads() || []); } catch { pads = []; }
    const usable = pads.filter((pad) => pad && pad.connected !== false &&
      (!pad.mapping || pad.mapping === 'standard'));
    const pad = usable.find((candidate) => candidate.index === this._padIndex) || usable[0];
    const previousIndex = this._padIndex;
    const nextIndex = pad ? (pad.index ?? 0) : null;
    const changed = previousIndex !== nextIndex || (pad && (pad.id || '') !== this.gamepadId);
    const disconnected = changed && this.connected;
    const connected = changed && !!pad;
    if (changed) this._padButtons = [];
    this.connected = !!pad;
    this.gamepadId = pad?.id || '';
    this._padIndex = nextIndex;
    if (disconnected && !pad) this.mode = 'keyboard';

    const buttons = pad ? Array.from({ length: 17 }, (_, i) => {
      const button = pad.buttons?.[i];
      return typeof button === 'number' ? button > 0.2
        : !!button?.pressed || (button?.value || 0) > 0.2;
    }) : [];
    // A hidden tab may stop sampling entirely. Treat the first foreground
    // sample as held state, so A/B/Menu/View need a release and fresh press.
    if (active && this._resyncPadButtons) {
      this._padButtons = buttons;
      this._resyncPadButtons = false;
    }
    const edge = (index) => !!buttons[index] && !this._padButtons[index];
    const [leftX, leftY] = stick(pad?.axes?.[0], pad?.axes?.[1]);
    const [rightX, rightY] = stick(pad?.axes?.[2], pad?.axes?.[3]);
    const padActive = !!(leftX || leftY || rightX || rightY ||
      buttons.some((pressed, index) => pressed && !this._padButtons[index]));
    if (active && padActive) this.mode = 'gamepad';

    const held = (code) => active && this._keys.has(code);
    const pressed = (code) => active && this._pressed.has(code);
    const [keyboardX, keyboardY] = unit(+held('KeyD') - +held('KeyA'), +held('KeyS') - +held('KeyW'));
    const [arrowX, arrowY] = unit(+held('ArrowRight') - +held('ArrowLeft'), +held('ArrowDown') - +held('ArrowUp'));
    const padAim = active && !!(rightX || rightY);
    this.mx = active ? (leftX || leftY ? leftX : keyboardX) : 0;
    this.my = active ? (leftX || leftY ? leftY : keyboardY) : 0;
    if (padAim) {
      [this.ax, this.ay] = unit(rightX, rightY);
    } else if (arrowX || arrowY) {
      this.ax = arrowX;
      this.ay = arrowY;
    } else if (this.mode === 'keyboard' && this._mouse.known) {
      const [x, y] = unit(this._mouse.x - player.x, this._mouse.y - (player.y - 36));
      if (x || y) { this.ax = x; this.ay = y; }
    }
    this.firing = active && !!(this._mouse.down || arrowX || arrowY || padAim || buttons[7]);

    const down = (...codes) => codes.some(code => held(code) || pressed(code));
    const keyX = +down('ArrowRight', 'KeyD') - +down('ArrowLeft', 'KeyA');
    const keyY = +down('ArrowDown', 'KeyS') - +down('ArrowUp', 'KeyW');
    const dpadX = active ? +!!buttons[15] - +!!buttons[14] : 0;
    const dpadY = active ? +!!buttons[13] - +!!buttons[12] : 0;
    let navX = 0, navY = 0;
    if (down('ArrowRight','KeyD','ArrowLeft','KeyA','ArrowDown','KeyS','ArrowUp','KeyW')) { navX = keyX; navY = keyY; }
    else if (active && [12,13,14,15].some(i => buttons[i])) { navX = dpadX; navY = dpadY; }
    else if (active && Math.max(Math.abs(leftX), Math.abs(leftY)) > .45) {
      navX = leftX; navY = leftY;
    }
    // Keep diagonal stick wobble on its current axis until the other axis
    // clearly wins. One sample moves one button, never two grid positions.
    const priorHorizontal = Math.abs(this._menuDirection) === 1;
    const nearDiagonal = navX && navY && Math.abs(Math.abs(navX) - Math.abs(navY)) < .15;
    const horizontal = nearDiagonal && this._menuDirection ? priorHorizontal : Math.abs(navX) >= Math.abs(navY);
    const menuDirection = horizontal ? Math.sign(navX) : Math.sign(navY) * 2;
    let menuStep = 0;
    if (menuDirection !== this._menuDirection) {
      this._menuDirection = menuDirection;
      this._menuRepeat = 0.18;
      menuStep = menuDirection;
    } else if (menuDirection) {
      this._menuRepeat -= Math.min(Math.max(dt, 0), 0.1);
      if (this._menuRepeat <= 0) { menuStep = menuDirection; this._menuRepeat += 0.18; }
    }

    const result = {
      moveX: this.mx, moveY: this.my, aimX: this.ax, aimY: this.ay, fire: this.firing,
      dash: pressed('Space') || (active && (edge(6) || edge(4))),
      pause: pressed('Escape') || pressed('KeyP') || (active && edge(9)),
      restart: pressed('KeyR') || (active && edge(8)),
      mute: pressed('KeyM'),
      interact: pressed('KeyE') || pressed('Enter') || (active && edge(0)),
      confirm: pressed('Enter') || (active && edge(0)),
      back: pressed('Escape') || (active && edge(1)),
      menuX: Math.abs(menuStep) === 1 ? menuStep : 0,
      menuY: Math.abs(menuStep) === 2 ? menuStep / 2 : 0,
      menuDelta: Math.abs(menuStep) === 2 ? menuStep / 2 : 0,
      connected: !!connected, disconnected: !!disconnected,
    };
    this._pressed.clear();
    this._padButtons = buttons;
    return result;
  }
}
