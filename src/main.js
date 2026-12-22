// CRASH RATED: boot, attract mode, play loop and high-score flow.
import { W, H, PF_X, PF_W, PF_H, STEP, makeCanvas } from './core/util.js';
import { TOUCH } from './core/platform.js';
import { Input } from './core/input.js';
import { Presenter } from './core/crt.js';
import { buildSprites } from './core/sprites.js';
import './core/brand.js'; // starts loading the logo files
import { chromeText, drawText } from './core/font.js';
import { Synth } from './audio/synth.js';
import { Music } from './audio/music.js';
import { SFX, SILENT } from './audio/sfx.js';
import { Game } from './game/game.js';
import { WORLDS } from './game/worlds.js';
import { renderPlayfield, renderOverlay } from './game/render.js';
import { drawPanels } from './ui/hud.js';
import * as S from './ui/screens.js';

const screen = makeCanvas(W, H);
const sctx = screen.getContext('2d');
const pf = makeCanvas(PF_W, PF_H);
const pctx = pf.getContext('2d');
const presenter = new Presenter(document.getElementById('screen'), TOUCH);
const input = new Input();
const synth = new Synth();
const music = new Music(synth);
const sfx = new SFX(synth);
buildSprites();

const params = new URLSearchParams(location.search);
const START_WORLD = Math.max(0, Math.min(WORLDS.length - 1, parseInt(params.get('world') || '1', 10) - 1));

// ---------------------------------------------------------------- persistence
const SETTINGS_KEY = 'crashrated.settings';
const SCORES_KEY = 'crashrated.scores.v1';
let settings = {};
try { settings = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}'); } catch { settings = {}; }
presenter.crt = settings.crt !== false;
synth.muted = !!settings.mute;
const saveSettings = () => { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify({ crt: presenter.crt, mute: synth.muted })); } catch { /* private mode */ } };

const DEFAULT_SCORES = [
  ['ACE', 60000, 5], ['K12', 50000, 4], ['M50', 42000, 4], ['BLD', 35000, 3], ['NEO', 28000, 3],
  ['SYN', 22000, 2], ['ZAP', 16000, 2], ['CRT', 11000, 1], ['POW', 7000, 1], ['RAD', 4000, 1],
].map(([name, score, world]) => ({ name, score, world }));

function loadScores() {
  try {
    const s = JSON.parse(localStorage.getItem(SCORES_KEY));
    if (Array.isArray(s) && s.length >= 10) return s;
  } catch { /* ignore */ }
  return DEFAULT_SCORES.slice();
}
let scores = loadScores();
const hiscore = () => scores[0].score;

// ---------------------------------------------------------------- state
let state = 'power';
let stateT = 0;
let credits = 0;
let game = null;
let demo = null;
let paused = false;
let entry = null;
let highlight = -1;
let finalResult = null;
const PAGES = [['brand', 5], ['title', 10], ['demo', 32], ['guide', 11], ['raiders', 11], ['scores', 8]];
let page = 0;
let pageT = 0;

function setState(s) { state = s; stateT = 0; }

function gotoPage(i) {
  page = ((i % PAGES.length) + PAGES.length) % PAGES.length;
  pageT = 0;
  if (PAGES[page][0] === 'demo') {
    demo = new Game({
      sfx: SILENT, music, demo: true, world: Math.floor(Math.random() * WORLDS.length),
      onEvent: (ev) => { if (ev === 'demoEnd') gotoPage(page + 1); },
    });
  } else demo = null;
  if (PAGES[page][0] !== 'scores') highlight = -1;
}

function startGame() {
  if (credits > 0) credits--;
  sfx.start();
  demo = null;
  game = new Game({ sfx, music, world: START_WORLD, onEvent: onGameEvent, autopilot: params.has('autopilot') });
  paused = false;
  setState('play');
}

function onGameEvent(ev, data) {
  if (ev === 'continue') { if (credits > 0) credits--; }
  if (ev === 'gameover') { finalResult = data; setState('gameover'); }
}

function toAttract(pageName = 'title') {
  game = null;
  setState('attract');
  gotoPage(PAGES.findIndex((p) => p[0] === pageName));
  music.play('title');
  music.setMuffle(false);
}

// audio + fullscreen need a real user gesture
function gesture() { synth.init(); synth.resume(); if (synth.muted) synth.setMuted(true); }
window.addEventListener('keydown', (e) => {
  gesture();
  if (e.code === 'KeyF' && state !== 'initials') {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  }
});
window.addEventListener('pointerdown', gesture);

// phones and tablets only; desktops never load this module
let touch = null;
if (TOUCH) {
  import('./ui/touch.js').then((m) => {
    touch = m.initTouch({
      input, synth, unlockAudio: gesture,
      view: () => ({ state, phase: game?.phase, paused, crt: presenter.crt, muted: synth.muted }),
      hidden: () => { if (state === 'play' && !paused && game.phase !== 'continue') { paused = true; music.setMuffle(true); } },
    });
  });
}

// ---------------------------------------------------------------- update
function update(dt) {
  stateT += dt;
  if (state !== 'initials' && state !== 'power') {
    if (input.pressed('mute')) { synth.setMuted(!synth.muted); saveSettings(); }
    if (input.pressed('crt')) { presenter.crt = !presenter.crt; saveSettings(); }
  }

  switch (state) {
    case 'power':
      if (input.anyPressed()) {
        gesture();
        sfx.powerOn();
        presenter.power = 0;
        setState('boot');
      }
      break;

    case 'boot':
      presenter.power = Math.min(1, stateT / 0.7);
      if (stateT > 3.1 || (stateT > 1 && input.pressed('start'))) { presenter.power = 1; toAttract('brand'); }
      break;

    case 'attract': {
      pageT += dt;
      sfx.engineUpdate(false, 0, false);
      if (input.pressed('coin')) { credits = Math.min(99, credits + 1); sfx.coin(); }
      if (input.pressed('start')) {
        if (credits === 0) { credits = 1; sfx.coin(); }
        startGame();
        return;
      }
      if (input.pressed('right')) gotoPage(page + 1);
      else if (input.pressed('left')) gotoPage(page - 1);
      if (demo) demo.update(dt, input);
      if (pageT > PAGES[page][1]) gotoPage(page + 1);
      break;
    }

    case 'play':
      if (input.pressed('pause') && game.phase !== 'continue') {
        paused = !paused;
        music.setMuffle(paused);
        sfx.select();
      }
      if (input.pressed('coin') && game.phase !== 'continue') { credits = Math.min(99, credits + 1); sfx.coin(); }
      if (!paused) game.update(dt, input);
      else sfx.engineUpdate(false, 0, false);
      break;

    case 'gameover':
      game.update(dt, input);
      sfx.engineUpdate(false, 0, false);
      if (stateT > 3.6) {
        const r = finalResult || { score: 0, world: 1 };
        if (r.score > scores[scores.length - 1].score) {
          entry = { chars: ['A', 'A', 'A'], pos: 0, score: r.score, world: r.world };
          sfx.highScore();
          music.play('title');
          input.takeTyped(); // flush keys typed before this screen
          setState('initials');
        } else toAttract('scores');
      }
      break;

    case 'initials': {
      const idx = (c) => S.ALPHA.indexOf(c);
      const typed = input.takeTyped();
      if (entry.pos < 3) {
        for (const k of typed) {
          if (k === 'BACK') { entry.pos = Math.max(0, entry.pos - 1); continue; }
          if (entry.pos < 3 && idx(k) >= 0) { entry.chars[entry.pos] = k; entry.pos++; sfx.select(); }
        }
        // letters typed this step win over WASD doubling as directions
        if (entry.pos < 3 && typed.length === 0) {
          const cur = idx(entry.chars[entry.pos]);
          if (input.pressed('up')) { entry.chars[entry.pos] = S.ALPHA[(cur + 1) % S.ALPHA.length]; sfx.select(); }
          if (input.pressed('down')) { entry.chars[entry.pos] = S.ALPHA[(cur - 1 + S.ALPHA.length) % S.ALPHA.length]; sfx.select(); }
          if (input.pressed('left')) entry.pos = Math.max(0, entry.pos - 1);
          if (input.pressed('right') || input.pressed('start') || input.pressed('boost')) { entry.pos++; sfx.select(); }
        }
      }
      if (entry.pos >= 3) {
        if (!entry.doneT) entry.doneT = stateT;
        if (stateT - entry.doneT > 0.6) {
          const rec = { name: entry.chars.join(''), score: entry.score, world: entry.world };
          scores.push(rec);
          scores.sort((a, b) => b.score - a.score);
          scores = scores.slice(0, 10);
          highlight = scores.indexOf(rec);
          try { localStorage.setItem(SCORES_KEY, JSON.stringify(scores)); } catch { /* ignore */ }
          const h = highlight;
          toAttract('scores');
          highlight = h;
        }
      }
      break;
    }
  }
}

// ---------------------------------------------------------------- render
function renderGame(g, T) {
  sctx.fillStyle = '#000';
  sctx.fillRect(0, 0, W, H);
  renderPlayfield(g, pctx, T);
  renderOverlay(g, pctx, T);
  const sx = g.shake ? Math.round((Math.random() - 0.5) * g.shake) : 0;
  const sy = g.shake ? Math.round((Math.random() - 0.5) * g.shake) : 0;
  sctx.drawImage(pf, PF_X + sx, sy);
  drawPanels(sctx, g, { hiscore: hiscore(), credits }, T);
}

function render(T) {
  const info = { hiscore: hiscore(), credits };
  switch (state) {
    case 'power': S.drawPower(sctx, T); break;
    case 'boot': S.drawBoot(sctx, stateT); break;
    case 'attract': {
      const name = PAGES[page][0];
      if (name === 'brand') S.drawBrandSplash(sctx, pageT, PAGES[page][1]);
      else if (name === 'title') S.drawTitle(sctx, T, info);
      else if (name === 'demo' && demo) { renderGame(demo, T); S.drawDemoOverlay(sctx, T, info); }
      else if (name === 'guide') S.drawGuide(sctx, pageT, info);
      else if (name === 'raiders') S.drawRaiders(sctx, T, info);
      else if (name === 'scores') S.drawScores(sctx, T, info, scores, highlight);
      break;
    }
    case 'play':
      renderGame(game, T);
      if (paused) S.drawPaused(sctx, T);
      break;
    case 'gameover': {
      renderGame(game, T);
      sctx.fillStyle = 'rgba(6,1,18,0.55)';
      sctx.fillRect(PF_X, 0, PF_W, PF_H);
      const img = chromeText('GAME OVER', 4, 'fire');
      sctx.drawImage(img, Math.round(PF_X + PF_W / 2 - img.width / 2), 170);
      drawText(sctx, 'FINAL SCORE ' + (finalResult?.score ?? 0), PF_X + PF_W / 2, 230, { size: 1, color: '#ffffff', align: 'center' });
      break;
    }
    case 'initials': S.drawInitials(sctx, T, entry); break;
  }
  presenter.present(touch ? touch.frame(screen, state === 'attract' ? demo : state === 'play' || state === 'gameover' ? game : null, T) : screen, T);
}

// ---------------------------------------------------------------- loop
const TURBO = params.has('turbo'); // test-only: lets slow headless browsers keep real time
const MAX_STEPS = TURBO ? 40 : 6;
let last = performance.now();
let acc = 0;
let T = 0;
function frame(now) {
  const dt = Math.min(TURBO ? 0.5 : 0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  T += dt;
  input.poll();
  let steps = 0;
  while (acc >= STEP && steps < MAX_STEPS) {
    update(STEP);
    input.consume();
    acc -= STEP;
    steps++;
  }
  if (steps === MAX_STEPS) acc = 0;
  render(T);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// test / debug hook
window.CR = {
  get state() { return state; }, get game() { return game; }, get demo() { return demo; },
  get page() { return PAGES[page][0]; }, gotoPage: (n) => gotoPage(PAGES.findIndex((p) => p[0] === n)),
  // debug: jump the running game to just before the danger zone
  toZone() { if (game) { game.player.d = game.finishD - 400; game.player.x = game.road.center(game.player.d); game.bollards = []; game.level.nextD = game.player.d + 300; game.level.propNext = [game.player.d - 300, game.player.d - 300]; game.level.blocks = []; game.level.accents = []; } },
};
