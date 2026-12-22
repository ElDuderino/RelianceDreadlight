// Keyboard + gamepad input with edge detection that survives variable frame rates.

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  Space: 'boost',
  KeyX: 'drop', KeyZ: 'drop', KeyK: 'drop', // not Shift: tapping it on Windows triggers Sticky Keys
  KeyC: 'coin', Digit5: 'coin',
  Enter: 'start', NumpadEnter: 'start', Digit1: 'start',
  KeyP: 'pause', Escape: 'pause',
  KeyM: 'mute', KeyF: 'fullscreen', KeyV: 'crt',
};

const ACTIONS = ['left', 'right', 'up', 'down', 'boost', 'drop', 'coin', 'start', 'pause', 'mute', 'fullscreen', 'crt'];

export class Input {
  constructor() {
    this.keys = new Set();
    this.prev = {};
    this.state = {};
    this.latch = {};
    this.anyLatch = false;
    this.typed = [];
    this.padSteer = 0;
    this.padThrottle = 0;
    this.touch = null; // set by ui/touch.js on phones and tablets
    for (const a of ACTIONS) { this.prev[a] = false; this.state[a] = false; this.latch[a] = false; }

    window.addEventListener('keydown', (e) => {
      if (KEYMAP[e.code] || e.code === 'Tab') e.preventDefault();
      if (!e.repeat) {
        this.anyLatch = true;
        const a = KEYMAP[e.code];
        if (a) this.latch[a] = true; // survives press+release within one frame
        if (/^[a-zA-Z0-9]$/.test(e.key)) this.typed.push(e.key.toUpperCase());
        if (e.key === 'Backspace') this.typed.push('BACK');
      }
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    window.addEventListener('pointerdown', () => { this.anyLatch = true; this.clicked = true; });
  }

  poll() {
    const raw = {};
    for (const a of ACTIONS) raw[a] = false;
    for (const code of this.keys) { const a = KEYMAP[code]; if (a) raw[a] = true; }

    this.padSteer = 0; this.padThrottle = 0;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) {
      if (!p) continue;
      const b = (i) => p.buttons[i] && p.buttons[i].pressed;
      const ax = p.axes[0] || 0;
      if (Math.abs(ax) > 0.2) this.padSteer = ax;
      if (b(14)) raw.left = true;
      if (b(15)) raw.right = true;
      if (b(12) || b(7)) raw.up = true;
      if (b(13) || b(6)) raw.down = true;
      if (b(0)) raw.boost = true;
      if (b(1) || b(2) || b(5) || b(4)) raw.drop = true;
      if (b(9)) raw.start = true;
      if (b(8)) raw.coin = true;
      const ay = p.axes[1] || 0;
      if (ay < -0.5) raw.up = true;
      if (ay > 0.5) raw.down = true;
      for (let i = 0; i < p.buttons.length; i++) if (p.buttons[i].pressed && !this._padPrev?.[i]) this.anyLatch = true;
      this._padPrev = p.buttons.map((x) => x.pressed);
    }

    if (this.touch) this.touch(raw);

    for (const a of ACTIONS) {
      if (raw[a] && !this.prev[a]) this.latch[a] = true;
      this.state[a] = raw[a];
      this.prev[a] = raw[a];
    }
  }

  down(a) { return this.state[a]; }
  pressed(a) { return this.latch[a]; }
  anyPressed() { return this.anyLatch; }
  steer() {
    let s = (this.state.right ? 1 : 0) - (this.state.left ? 1 : 0);
    if (s === 0 && this.padSteer) s = this.padSteer;
    return s;
  }
  takeTyped() { const t = this.typed; this.typed = []; return t; }

  consume() {
    for (const a of ACTIONS) this.latch[a] = false;
    this.anyLatch = false;
    this.clicked = false;
  }
}
