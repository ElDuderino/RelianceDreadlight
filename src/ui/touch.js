// Touch controls and phone layouts. main.js only imports this file on touch-first devices.
import { H, PF_X, PF_W, PF_H, makeCanvas, clamp } from '../core/util.js';
import { drawText } from '../core/font.js';

const HUD_H = 52;       // portrait: status strip above the playfield
const STICK_R = 44;     // px of thumb travel for full steering lock
const DEAD = 0.14;
const TAP_GUARD = 600;  // ms before a new screen accepts taps, so mashing in play can't skip it

const CSS = `
html, body { position: fixed; inset: 0; width: 100%; overscroll-behavior: none; }
body, #touch, #touch * {
  touch-action: none; -webkit-user-select: none; user-select: none;
  -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent;
}
html { --t: env(safe-area-inset-top, 0px); --b: env(safe-area-inset-bottom, 0px);
       --l: env(safe-area-inset-left, 0px); --r: env(safe-area-inset-right, 0px);
       --vh: 100vh; --deck: 0px; --ar: 16 / 9; }
@supports (height: 100dvh) { html { --vh: 100dvh; } }
#screen {
  --aw: 100vw; --ah: calc(var(--vh) - var(--deck) - var(--t));
  width: min(var(--aw), calc(var(--ah) * var(--ar)));
  height: min(var(--ah), calc(var(--aw) / (var(--ar))));
  border-radius: 8px; touch-action: none;
}
html.portrait body { align-items: flex-start; padding-top: var(--t); box-sizing: border-box; }
html.portrait { --deck: calc(188px + var(--b)); }
html.portrait.game { --ar: ${PF_W} / ${PF_H + HUD_H}; }
html.portrait:not(.game) body { align-items: center; padding-bottom: var(--deck); }

#touch { position: fixed; inset: 0; font: 700 12px/1 ui-monospace, Menlo, Consolas, monospace; color: #fff; }
#touch [hidden] { display: none !important; }
#touch button {
  position: absolute; margin: 0; padding: 0; color: inherit; font: inherit; letter-spacing: 1px;
  background: rgba(20, 6, 44, 0.55); border: 2px solid var(--c, #36e6ff); border-radius: 50%;
}
#touch button.on { background: var(--c, #36e6ff); color: #0a0318; }
#steer { position: absolute; left: 0; bottom: 0; width: 46%; height: 72%; }
html.portrait #steer { width: 50%; height: calc(var(--deck) + 40px); }
#ring, #knob { position: absolute; border-radius: 50%; pointer-events: none; }
#ring { width: 112px; height: 112px; margin: -56px; border: 2px solid rgba(54, 230, 255, 0.55); background: rgba(20, 6, 44, 0.35);
  left: calc(var(--l) + 84px); bottom: calc(var(--b) + 80px); top: auto; }
#ring.held { bottom: auto; }
#knob { width: 48px; height: 48px; margin: -24px; left: 50%; top: 50%; background: rgba(54, 230, 255, 0.75); }
#boost { --c: #ff3fb4; width: 88px; height: 88px; right: calc(var(--r) + 14px); bottom: calc(var(--b) + 16px); }
#drop { --c: #ffd23a; width: 76px; height: 76px; right: calc(var(--r) + 110px); bottom: calc(var(--b) + 12px); }
#brake { --c: #ff5a48; width: 62px; height: 62px; right: calc(var(--r) + 88px); bottom: calc(var(--b) + 98px); }
#tools { position: absolute; top: calc(var(--t) + 6px); left: calc(var(--l) + 6px); display: flex; gap: 6px; }
#touch #tools button { position: static; min-width: 44px; height: 36px; padding: 0 8px; border-radius: 8px; font-size: 11px;
  border-width: 1px; --c: #8a7ab0; }
html.portrait #tools { top: auto; bottom: calc(var(--deck) - 40px); left: 0; right: 0; justify-content: center; }
html.portrait.play #tools { left: auto; right: calc(var(--r) + 14px); }
#hint { position: absolute; left: 0; right: 0; bottom: calc(var(--b) + 84px); text-align: center; color: #8a7ab0; pointer-events: none; }
html:not(.portrait) #hint { display: none; }
#keys { position: absolute; left: calc(var(--l) + 6px); right: calc(var(--r) + 6px); bottom: calc(var(--b) + 6px);
  display: grid; gap: 4px; grid-template-columns: repeat(13, 1fr); grid-auto-rows: min(40px, 9.5vh); }
html.portrait #keys { grid-template-columns: repeat(8, 1fr); grid-auto-rows: 40px; }
html.portrait.keys { --deck: calc(232px + var(--b)); }
#touch #keys button { position: static; border-radius: 6px; border-width: 1px; font-size: 16px; }
`;

function el(tag, id, parent, text = '') {
  const e = document.createElement(tag);
  if (id) e.id = id;
  e.textContent = text;
  parent.appendChild(e);
  return e;
}

// view() -> { state, phase, paused, crt, muted }
export function initTouch({ input, synth, view, unlockAudio, hidden }) {
  const root = document.documentElement;
  document.head.appendChild(document.createElement('style')).textContent = CSS;
  document.querySelector('meta[name=viewport]').content =
    'width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no';

  const ui = el('div', 'touch', document.body);
  const steer = el('div', 'steer', ui);
  const ring = el('div', 'ring', steer);
  const knob = el('div', 'knob', ring);
  const hint = el('div', '', ui, 'ROTATE FOR A BIGGER PICTURE');
  hint.id = 'hint';
  const tools = el('div', 'tools', ui);
  const keys = el('div', 'keys', ui);

  // ---------------------------------------------------------------- held controls
  const held = { boost: false, drop: false, down: false };
  let axis = 0;
  let stick = null; // { id, x, y }

  function holdButton(id, text, action) {
    const b = el('button', id, ui, text);
    const fingers = new Set();
    const sync = () => { held[action] = fingers.size > 0; b.classList.toggle('on', held[action]); };
    b.addEventListener('pointerdown', (e) => { fingers.add(e.pointerId); input.latch[action] = true; sync(); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      b.addEventListener(n, (e) => { fingers.delete(e.pointerId); sync(); });
    }
    b.release = () => { fingers.clear(); sync(); };
    return b;
  }
  const pads = [holdButton('boost', 'NITRO', 'boost'), holdButton('drop', 'DROP', 'drop'), holdButton('brake', 'BRAKE', 'down')];

  function moveStick(x) {
    // the origin trails the thumb, so reversing direction always responds at once
    stick.x = clamp(stick.x, x - STICK_R, x + STICK_R);
    const v = (x - stick.x) / STICK_R;
    axis = Math.abs(v) < DEAD ? 0 : v;
    const r = steer.getBoundingClientRect();
    ring.style.left = stick.x - r.left + 'px';
    ring.style.top = stick.y - r.top + 'px';
    knob.style.transform = `translateX(${v * STICK_R}px)`;
  }
  function dropStick() {
    stick = null; axis = 0;
    ring.classList.remove('held');
    ring.style.left = ring.style.top = knob.style.transform = '';
  }
  steer.addEventListener('pointerdown', (e) => {
    if (stick) return;
    stick = { id: e.pointerId, x: e.clientX, y: e.clientY };
    steer.setPointerCapture(e.pointerId);
    ring.classList.add('held');
    moveStick(e.clientX);
  });
  steer.addEventListener('pointermove', (e) => { if (stick?.id === e.pointerId) moveStick(e.clientX); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    steer.addEventListener(n, (e) => { if (stick?.id === e.pointerId) dropStick(); });
  }
  const releaseAll = () => { dropStick(); for (const p of pads) p.release(); };

  // called from Input.poll(), alongside the gamepad
  input.touch = (raw) => {
    if (mode !== 'drive') return;
    if (held.boost) raw.boost = true;
    if (held.drop) raw.drop = true;
    if (held.down) raw.down = true;
    else raw.up = true; // gas is automatic: two thumbs are busy enough
    if (axis) input.padSteer = axis;
  };

  // ---------------------------------------------------------------- small buttons
  // click, not pointerdown: fullscreen needs a completed tap
  function tool(text, fn) {
    const b = el('button', '', tools, text);
    b.addEventListener('click', fn);
    return b;
  }
  const latch = (a) => () => { input.latch[a] = true; };
  const bPause = tool('PAUSE', latch('pause'));
  const bMute = tool('SOUND', latch('mute'));
  const bCrt = tool('CRT', latch('crt'));
  const bFull = tool('FULL', () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else root.requestFullscreen().catch(() => {});
  });
  const canFull = !!(document.fullscreenEnabled && root.requestFullscreen); // not on iPhone

  for (const k of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789') {
    el('button', '', keys, k).addEventListener('pointerdown', () => input.typed.push(k));
  }
  el('button', '', keys, '<').addEventListener('pointerdown', () => input.typed.push('BACK'));

  // ---------------------------------------------------------------- tap / swipe on the picture
  let mode = '';
  let modeAt = 0;
  let down = null;
  window.addEventListener('pointerdown', (e) => {
    down = e.target.closest?.('button') ? null : { id: e.pointerId, x: e.clientX, y: e.clientY, mode };
  });
  window.addEventListener('pointerup', (e) => {
    const d = down;
    if (!d || d.id !== e.pointerId) return;
    down = null;
    if (mode !== 'tap' || d.mode !== 'tap' || performance.now() - modeAt < TAP_GUARD) return;
    const v = view();
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (v.paused) input.latch.pause = true;
    else if (v.state === 'attract' && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) input.latch[dx < 0 ? 'right' : 'left'] = true;
    else if (Math.hypot(dx, dy) < 24) input.latch.start = true;
  });

  // ---------------------------------------------------------------- phone housekeeping
  // Phones only unlock audio when the finger lifts.
  window.addEventListener('pointerup', () => { unlockAudio(); if (synth.ctx?.state !== 'running') synth.ctx?.resume(); });
  window.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  window.addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { releaseAll(); hidden(); synth.ctx?.suspend(); } else synth.ctx?.resume();
  });

  // ---------------------------------------------------------------- per frame
  const tall = makeCanvas(PF_W, PF_H + HUD_H);
  const tctx = tall.getContext('2d');
  let last = '';

  function layout(v) {
    const inGame = v.state === 'play' || v.state === 'gameover';
    const portrait = innerHeight > innerWidth;
    const next = v.state === 'initials' ? 'keys'
      : v.state === 'play' && !v.paused && v.phase !== 'continue' && v.phase !== 'clear' ? 'drive' : 'tap';
    const key = [next, v.state, v.paused, v.phase, portrait, v.crt, v.muted, v.wide].join();
    if (key === last) return portrait && !v.wide;
    last = key;
    if (next !== mode) { releaseAll(); mode = next; modeAt = performance.now(); }
    root.classList.toggle('portrait', portrait);
    root.classList.toggle('game', !v.wide);
    root.classList.toggle('play', mode === 'drive');
    root.classList.toggle('keys', mode === 'keys');
    for (const e of [steer, ...pads]) e.hidden = mode !== 'drive';
    keys.hidden = mode !== 'keys';
    hint.hidden = !(v.wide && v.state === 'attract');
    bPause.hidden = !(mode === 'drive' || v.paused);
    bPause.textContent = v.paused ? 'RESUME' : 'PAUSE';
    const menu = v.paused || v.state === 'attract';
    bMute.hidden = bCrt.hidden = !menu;
    bFull.hidden = !menu || !canFull;
    bMute.textContent = v.muted ? 'SOUND OFF' : 'SOUND ON';
    bCrt.textContent = v.crt ? 'CRT ON' : 'CRT OFF';
    tools.hidden = !inGame && !menu;
    return portrait && !v.wide;
  }

  function meter(name, x, frac, col) {
    drawText(tctx, name, x, 27, { color: '#8a7ab0' });
    tctx.fillStyle = '#1c1030'; tctx.fillRect(x, 37, 92, 7);
    tctx.fillStyle = col; tctx.fillRect(x, 37, Math.round(92 * clamp(frac, 0, 1)), 7);
  }

  function strip(g, T) {
    const p = g.player;
    tctx.fillStyle = '#12052a'; tctx.fillRect(0, 0, PF_W, HUD_H);
    drawText(tctx, String(Math.floor(g.score)).padStart(7, '0'), 8, 6, { size: 2, color: '#ffffff', shadow: '#5a1a8a' });
    drawText(tctx, g.demo ? 'DEMO' : 'CARS ' + g.lives, 112, 10, { color: '#ff4fa0' });
    drawText(tctx, 'WORLD ' + (g.worldIndex + 1), 168, 10, { color: '#36e6ff' });
    drawText(tctx, Math.max(0, Math.round(p.speed * 0.75)) + ' KM/H', PF_W - 8, 10, { color: p.boosting ? '#ff3fb4' : '#ffffff', align: 'right' });
    const a = p.armor / 100;
    const crit = a < 0.25 && Math.floor(T * 4) % 2;
    meter('ARMOR', 8, a, crit ? '#ffffff' : a > 0.6 ? '#7dff7a' : a > 0.3 ? '#ffd23a' : '#ff3048');
    meter('NITRO', 110, p.boost / 100, '#ff3fb4');
    drawText(tctx, 'POSTS', 212, 27, { color: '#8a7ab0' });
    for (let i = 0; i < g.maxPosts; i++) {
      tctx.fillStyle = i < g.posts ? '#ffd23a' : '#1c1030';
      tctx.fillRect(212 + i * 11, 37, 8, 7);
    }
    // route progress
    tctx.fillStyle = '#2a1a44'; tctx.fillRect(0, HUD_H - 3, PF_W, 3);
    tctx.fillStyle = '#36e6ff'; tctx.fillRect(0, HUD_H - 3, Math.round(PF_W * clamp(p.d / g.finishD, 0, 1)), 3);
    tctx.fillStyle = '#7dff7a';
    for (const d of g.checkpoints) tctx.fillRect(Math.round(PF_W * d / g.finishD), HUD_H - 3, 2, 3);
  }

  // Returns the picture to present: the full cabinet, or in portrait just the road plus a status strip.
  return {
    frame(screen, g, T) {
      if (!layout({ ...view(), wide: !g })) return screen;
      strip(g, T);
      tctx.drawImage(screen, PF_X, 0, PF_W, H, 0, HUD_H, PF_W, PF_H);
      return tall;
    },
  };
}
