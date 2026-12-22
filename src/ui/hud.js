// Cabinet-style side panels flanking the vertical playfield.
import { W, H, PF_X, PF_W, makeCanvas, clamp } from '../core/util.js';
import { say } from '../core/platform.js';
import { drawText, chromeText } from '../core/font.js';
import { SPR } from '../core/sprites.js';
import { drawBollardIcon } from '../game/bollards.js';
import { drawBrand, BRAND } from '../core/brand.js';

const PW = PF_X; // panel width 224
let bgL = null, bgR = null;

function panelBg(side) {
  const c = makeCanvas(PW, H), x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#12052a'); g.addColorStop(0.5, '#1a0838'); g.addColorStop(1, '#0a0318');
  x.fillStyle = g; x.fillRect(0, 0, PW, H);
  // faint grid
  x.strokeStyle = 'rgba(180,80,255,0.08)'; x.lineWidth = 1;
  for (let i = 0; i < PW; i += 16) { x.beginPath(); x.moveTo(i + 0.5, 0); x.lineTo(i + 0.5, H); x.stroke(); }
  for (let j = 0; j < H; j += 16) { x.beginPath(); x.moveTo(0, j + 0.5); x.lineTo(PW, j + 0.5); x.stroke(); }
  // inner neon rail
  const col = side === 0 ? '#ff3fb4' : '#36e6ff';
  const rx = side === 0 ? PW - 3 : 1;
  x.save(); x.shadowColor = col; x.shadowBlur = 10; x.fillStyle = col; x.fillRect(rx, 0, 2, H); x.restore();
  x.fillStyle = 'rgba(0,0,0,0.5)'; x.fillRect(side === 0 ? PW - 1 : 0, 0, 1, H);
  // corner bolts
  x.fillStyle = '#3a2a5a';
  for (const [bx, by] of [[8, 8], [PW - 14, 8], [8, H - 14], [PW - 14, H - 14]]) { x.fillRect(bx, by, 6, 6); x.fillStyle = '#6a5a8a'; x.fillRect(bx + 1, by + 1, 2, 2); x.fillStyle = '#3a2a5a'; }
  return c;
}

function label(ctx, text, x, y, col = '#ff4fa0') {
  drawText(ctx, text, x, y, { color: col });
  ctx.fillStyle = col; ctx.globalAlpha = 0.4; ctx.fillRect(x, y + 9, 196, 1); ctx.globalAlpha = 1;
}

function bar(ctx, x, y, w, h, frac, segs, colorFn) {
  ctx.fillStyle = '#07020f'; ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#2a1a44'; ctx.fillRect(x - 1, y - 1, w + 2, 1); ctx.fillRect(x - 1, y + h, w + 2, 1);
  const sw = w / segs;
  for (let i = 0; i < segs; i++) {
    const on = i < Math.ceil(frac * segs - 0.001);
    ctx.fillStyle = on ? colorFn(i / segs) : '#1c1030';
    ctx.fillRect(Math.round(x + i * sw), y, Math.max(1, Math.round(sw) - 1), h);
  }
}

const LEGEND = [
  ['deco', 'DECORATIVE', 'SMASH -5%', BRAND.mustardMid],
  ['pipe', 'REMOVABLE', 'KNOCK -12%', BRAND.mustardBright],
  ['lit', 'LIGHTED', '-8% -100PTS', '#7ff6ff'],
  ['retract', 'AUTOMATIC', 'SOLID WHEN UP', '#ffb020'],
  ['crash', 'CRASH-RATED', 'FULL STOP -40%', BRAND.vermilionBright],
];

export function drawPanels(ctx, g, info, t) {
  if (!bgL) { bgL = panelBg(0); bgR = panelBg(1); }
  ctx.drawImage(bgL, 0, 0);
  ctx.drawImage(bgR, PF_X + PF_W, 0);
  const p = g.player;

  // ---------------- left
  const l1 = chromeText('CRASH', 3), l2 = chromeText('RATED', 3);
  ctx.drawImage(l1, Math.round(PW / 2 - l1.width / 2), 8);
  ctx.drawImage(l2, Math.round(PW / 2 - l2.width / 2), 32);

  if (Math.floor(t * 2) % 2 || g.demo) drawText(ctx, g.demo ? 'DEMO' : '1UP', 14, 70, { color: '#ff4fa0' });
  drawText(ctx, String(Math.floor(g.score)).padStart(7, '0'), 14, 82, { size: 3, color: '#ffffff', shadow: '#5a1a8a' });

  label(ctx, 'HI-SCORE', 14, 114);
  drawText(ctx, String(Math.max(info.hiscore, Math.floor(g.score))).padStart(7, '0'), 14, 128, { size: 2, color: '#ffd23a', shadow: '#5a3a00' });

  label(ctx, 'CARS', 14, 154);
  for (let i = 0; i < Math.min(6, g.lives); i++) ctx.drawImage(SPR.player, 16 + i * 22, 167);

  label(ctx, `WORLD ${g.worldIndex + 1}   LAP ${g.lap}`, 14, 202);
  drawText(ctx, g.W.name, 14, 216, { color: '#36e6ff' });

  label(ctx, 'RAIDERS STOPPED', 14, 236);
  drawText(ctx, String(g.raiders), 14, 250, { size: 2, color: '#ffffff' });
  if (g.chain > 1) {
    const pulse = 0.6 + 0.4 * Math.sin(t * 12);
    drawText(ctx, 'CHAIN x' + g.chain, 80, 250, { size: 2, color: '#ff3fb4', alpha: pulse });
    ctx.fillStyle = '#ff3fb4'; ctx.fillRect(80, 268, Math.round(118 * clamp(g.chainT / 5, 0, 1)), 2);
  }

  label(ctx, 'BOLLARD GUIDE', 14, 284);
  LEGEND.forEach(([type, name, eff, col], i) => {
    const y = 314 + i * 21;
    drawBollardIcon(ctx, type, 24, y, t, 1);
    drawText(ctx, name, 38, y - 13, { color: col });
    drawText(ctx, eff, 38, y - 4, { color: '#8a7ab0' });
  });

  drawText(ctx, `CREDITS ${String(info.credits).padStart(2, '0')}`, 14, H - 16, { color: '#8a7ab0' });

  // ---------------- right
  const R = PF_X + PF_W + 12;
  label(ctx, 'SPEED', R, 12, '#36e6ff');
  const kmh = Math.max(0, Math.round(p.speed * 0.75));
  drawText(ctx, String(kmh).padStart(3, '0'), R, 26, { size: 3, color: p.boosting ? '#ff3fb4' : '#ffffff', shadow: '#0a3a5a' });
  drawText(ctx, 'KM/H', R + 60, 40, { color: '#36e6ff' });
  // tach
  const tf = clamp(p.speed / (g.maxSpeed * 1.34), 0, 1);
  bar(ctx, R + 94, 28, 100, 12, tf, 16, (f) => (f > 0.75 ? '#ff3fb4' : f > 0.5 ? '#ffd23a' : '#36e6ff'));

  label(ctx, 'ARMOR', R, 60, '#36e6ff');
  const af = clamp(p.armor / 100, 0, 1);
  const crit = af < 0.25 && Math.floor(t * 4) % 2;
  bar(ctx, R, 74, 160, 12, af, 20, () => (crit ? '#ffffff' : af > 0.6 ? '#7dff7a' : af > 0.3 ? '#ffd23a' : '#ff3048'));
  drawText(ctx, Math.ceil(p.armor) + '%', R + 196, 77, { color: '#ffffff', align: 'right' });

  label(ctx, say('NITRO  [SPACE]', 'NITRO'), R, 98, '#36e6ff');
  bar(ctx, R, 112, 196, 8, p.boost / 100, 24, () => '#ff3fb4');

  label(ctx, say('DROP-POSTS  [X]', 'DROP-POSTS'), R, 130, '#36e6ff');
  for (let i = 0; i < g.maxPosts; i++) {
    ctx.globalAlpha = i < g.posts ? 1 : 0.18;
    drawBollardIcon(ctx, 'drop', R + 9 + i * 21, 170, t, 1.6);
  }
  ctx.globalAlpha = 1;

  // route map
  label(ctx, 'ROUTE', R, 186, '#36e6ff');
  const top = 204, bot = 396, mx = R + 14;
  ctx.fillStyle = '#2a1a44'; ctx.fillRect(mx - 1, top, 3, bot - top);
  const yOf = (d) => bot - (bot - top) * clamp(d / g.finishD, 0, 1);
  ctx.fillStyle = '#ff3048'; ctx.fillRect(mx - 6, top - 2, 13, 3);
  drawText(ctx, 'DANGER ZONE', mx + 14, top - 3, { color: '#ff3048' });
  g.checkpoints.forEach((d, i) => {
    const y = yOf(d);
    ctx.fillStyle = i < g.cpIndex ? '#3a6a3a' : '#7dff7a';
    ctx.fillRect(mx - 5, y, 11, 2);
    drawText(ctx, 'CP' + (i + 1), mx + 14, y - 3, { color: i < g.cpIndex ? '#3a6a3a' : '#7dff7a' });
  });
  const py = yOf(p.d);
  ctx.save(); ctx.translate(mx + 0.5, py); ctx.scale(0.5, 0.5); ctx.drawImage(SPR.player, -8, -13); ctx.restore();
  if (g.boss || g.phase === 'bossWarn') {
    drawText(ctx, g.boss ? 'DREADNOUGHT ENGAGED' : 'DREADNOUGHT INBOUND', mx + 14, top + 14, { color: Math.floor(t * 4) % 2 ? '#ff3048' : '#ffffff' });
  } else {
    const next = g.checkpoints[g.cpIndex] ?? g.finishD;
    const m = Math.max(0, Math.round((next - p.d) / 10));
    drawText(ctx, (g.cpIndex < 3 ? 'NEXT CP ' : 'ZONE IN ') + m + 'M', mx + 14, bot - 2, { color: '#ffffff' });
  }

  drawText(ctx, say('ARROWS/WASD DRIVE', ''), R, H - 26, { color: '#6a5a8a' });
  drawText(ctx, say('P PAUSE  M MUTE  V CRT', ''), R, H - 16, { color: '#6a5a8a' });
  drawBrand(ctx, 'icon', W - 50, H - 50, 32, 'left');
}
