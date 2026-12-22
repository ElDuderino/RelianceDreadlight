// Full-screen arcade pages: power-on, boot test, title, guides, high scores, initials.
import { W, H, makeCanvas, glowSprite, TAU } from '../core/util.js';
import { say } from '../core/platform.js';
import { drawText, chromeText } from '../core/font.js';
import { SPR } from '../core/sprites.js';
import { drawBollardIcon } from '../game/bollards.js';
import { drawBrand, BRAND } from '../core/brand.js';

const HZ = 246;
const sunC = makeCanvas(220, 220);

function drawSun(ctx, t) {
  const x = sunC.getContext('2d');
  x.clearRect(0, 0, 220, 220);
  const g = x.createLinearGradient(0, 10, 0, 210);
  g.addColorStop(0, '#fff6a0'); g.addColorStop(0.45, '#ffb020'); g.addColorStop(0.75, '#ff4f7a'); g.addColorStop(1, '#ff2bd6');
  x.fillStyle = g;
  x.beginPath(); x.arc(110, 110, 100, 0, TAU); x.fill();
  x.globalCompositeOperation = 'destination-out';
  const shift = (t * 10) % 14;
  for (let i = 0; i < 8; i++) {
    const y = 100 + i * 14 + shift;
    const hh = 1 + i * 0.9;
    x.fillRect(0, y, 220, hh);
  }
  x.globalCompositeOperation = 'source-over';
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const gl = glowSprite('#ff4fa0', 190);
  ctx.globalAlpha = 0.45;
  ctx.drawImage(gl, W / 2 - 190, HZ - 120 - 190);
  ctx.restore();
  ctx.drawImage(sunC, W / 2 - 110, HZ - 120 - 110 + 4, 220, 220);
}

const STARS = Array.from({ length: 140 }, (_, i) => [(i * 137.508) % W, (i * 71.3 + (i % 7) * 13) % (HZ - 40), i % 5]);

export function drawSynthwave(ctx, t, opts = {}) {
  const sky = ctx.createLinearGradient(0, 0, 0, HZ);
  sky.addColorStop(0, '#06021a'); sky.addColorStop(0.55, '#2a0b52'); sky.addColorStop(1, '#ff2e88');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, HZ);
  for (const [x, y, k] of STARS) {
    const a = 0.4 + 0.6 * Math.abs(Math.sin(t * (0.8 + k * 0.3) + x));
    ctx.fillStyle = `rgba(255,255,255,${a * (1 - y / HZ)})`;
    ctx.fillRect(x, y, k === 0 ? 2 : 1, k === 0 ? 2 : 1);
  }
  drawSun(ctx, t);
  // mountains
  const ridge = (seed, base, amp, col, line) => {
    ctx.beginPath(); ctx.moveTo(0, HZ);
    for (let x = 0; x <= W; x += 16) {
      const y = base - Math.abs(Math.sin(x * 0.011 + seed) * amp + Math.sin(x * 0.031 + seed * 2) * amp * 0.4);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, HZ); ctx.closePath();
    ctx.fillStyle = col; ctx.fill();
    ctx.save(); ctx.strokeStyle = line; ctx.lineWidth = 1; ctx.shadowColor = line; ctx.shadowBlur = 6; ctx.stroke(); ctx.restore();
  };
  ridge(1.3, HZ, 54, '#1a0636', '#b44dff');
  ridge(4.1, HZ, 30, '#10032a', '#ff2bd6');
  // city skyline silhouette
  ctx.fillStyle = '#0a0220';
  for (let i = 0; i < 40; i++) {
    const bw = 10 + (i * 7) % 14, bh = 8 + ((i * 37) % 30);
    const bx = (i * 19.7) % W;
    if (Math.abs(bx - W / 2) < 130) continue;
    ctx.fillRect(bx, HZ - bh, bw, bh);
    if (i % 3 === 0) { ctx.fillStyle = '#ff4fa0'; ctx.fillRect(bx + 2, HZ - bh + 3, 1, 1); ctx.fillStyle = '#0a0220'; }
  }
  // ground
  const gg = ctx.createLinearGradient(0, HZ, 0, H);
  gg.addColorStop(0, '#1a0438'); gg.addColorStop(1, '#05010f');
  ctx.fillStyle = gg; ctx.fillRect(0, HZ, W, H - HZ);
  const speed = opts.speed ?? 1.4;
  const frac = (t * speed) % 1;
  ctx.save();
  ctx.strokeStyle = '#ff2bd6'; ctx.lineWidth = 1; ctx.shadowColor = '#ff2bd6'; ctx.shadowBlur = 6;
  ctx.beginPath();
  for (let k = 0; k < 26; k++) {
    const z = k + 1 - frac;
    const y = HZ + (H - HZ) / (1 + z * 0.55) - 0.5;
    ctx.moveTo(0, y); ctx.lineTo(W, y);
  }
  for (let i = -16; i <= 16; i++) { ctx.moveTo(W / 2 + i * 6, HZ); ctx.lineTo(W / 2 + i * 90, H); }
  ctx.stroke();
  ctx.restore();
  // horizon glow
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const hg = ctx.createLinearGradient(0, HZ - 6, 0, HZ + 10);
  hg.addColorStop(0, 'rgba(255,60,160,0)'); hg.addColorStop(0.5, 'rgba(255,90,180,0.7)'); hg.addColorStop(1, 'rgba(255,60,160,0)');
  ctx.fillStyle = hg; ctx.fillRect(0, HZ - 6, W, 16);
  ctx.restore();

  if (opts.road !== false) {
    // road
    const halfNear = 175, halfFar = 6;
    ctx.fillStyle = '#0d0420';
    ctx.beginPath(); ctx.moveTo(W / 2 - halfFar, HZ); ctx.lineTo(W / 2 + halfFar, HZ); ctx.lineTo(W / 2 + halfNear, H); ctx.lineTo(W / 2 - halfNear, H); ctx.fill();
    ctx.save(); ctx.strokeStyle = '#36e6ff'; ctx.shadowColor = '#36e6ff'; ctx.shadowBlur = 8; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(W / 2 - halfFar, HZ); ctx.lineTo(W / 2 - halfNear, H); ctx.moveTo(W / 2 + halfFar, HZ); ctx.lineTo(W / 2 + halfNear, H); ctx.stroke();
    ctx.restore();
    const f2 = (t * speed * 1.5) % 1;
    for (let k = 0; k < 14; k++) {
      const z = k + 1 - f2;
      const s = 1 / (1 + z * 0.55);
      const y = HZ + (H - HZ) * s;
      const half = halfFar + (halfNear - halfFar) * s;
      // centre dashes
      if (k % 2 === 0) { ctx.fillStyle = '#ffd23a'; ctx.fillRect(W / 2 - 2 * s, y - 10 * s, Math.max(1, 4 * s), Math.max(1, 14 * s)); }
      // bollards lining the road
      const types = ['crash', 'lit', 'deco'];
      const type = types[k % 3];
      for (const sd of [-1, 1]) {
        const bx = W / 2 + sd * (half + 14 * s);
        drawBollardIcon(ctx, type, bx, y, t, 3.2 * s);
        if (type === 'lit' || type === 'crash') {
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          const gl = glowSprite(type === 'lit' ? '#36e6ff' : BRAND.vermilionBright, Math.max(3, 30 * s));
          ctx.drawImage(gl, bx - gl.width / 2, y - 40 * s - gl.height / 2);
          ctx.restore();
        }
      }
    }
  }
  if (opts.car !== false) {
    const cx = W / 2 + Math.sin(t * 0.9) * 26;
    const cy = 362;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.cos(t * 0.9) * 0.05);
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(-21, -36, 48, 84);
    ctx.drawImage(SPR.player, -24, -40, 48, 81);
    ctx.restore();
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const tl = glowSprite('#ff2340', 22);
    ctx.drawImage(tl, cx - 12 - 22, cy + 38 - 22); ctx.drawImage(tl, cx + 12 - 22, cy + 38 - 22);
    const hl = glowSprite('#fff6c0', 40);
    ctx.globalAlpha = 0.5; ctx.drawImage(hl, cx - 40, cy - 80);
    ctx.restore();
  }
}

function dim(ctx, a = 0.6) { ctx.fillStyle = `rgba(6,1,18,${a})`; ctx.fillRect(0, 0, W, H); }

function center(ctx, img, y) { ctx.drawImage(img, Math.round(W / 2 - img.width / 2), y); }

function footer(ctx, t, info) {
  const blink = Math.floor(t * 2) % 2;
  if (info.credits > 0) {
    if (blink) drawText(ctx, say('PRESS ENTER TO START', 'TAP TO START'), W / 2, H - 34, { size: 2, color: '#ffd23a', align: 'center', shadow: '#3a1a00' });
  } else if (blink) {
    drawText(ctx, say('INSERT COIN [C]  OR PRESS ENTER', 'TAP TO START'), W / 2, H - 34, { size: 2, color: '#ffd23a', align: 'center', shadow: '#3a1a00' });
  }
  drawText(ctx, `CREDITS ${String(info.credits).padStart(2, '0')}`, W - 12, H - 12, { color: '#ffffff', align: 'right' });
  drawText(ctx, '1 COIN 1 PLAY', 12, H - 12, { color: '#8a7ab0' });
}

export function drawPower(ctx, t) {
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  const a = 0.5 + 0.5 * Math.sin(t * 3);
  drawText(ctx, say('CLICK OR PRESS ANY KEY', 'TAP THE SCREEN'), W / 2, H / 2 - 12, { size: 2, color: '#36e6ff', align: 'center', alpha: a });
  drawText(ctx, 'TO POWER ON THE CABINET', W / 2, H / 2 + 10, { size: 1, color: '#8a7ab0', align: 'center' });
  drawText(ctx, 'BEST WITH SOUND ON', W / 2, H - 30, { color: '#4a3a6a', align: 'center' });
}

const BOOT = [
  'CRASH RATED ARCADE SYSTEM  REV 2.6',
  '',
  'ROM CHECK ................ OK',
  'RAM CHECK ................ OK',
  'SYNTH DSP ................ OK',
  'CRT CALIBRATION .......... OK',
  'BOLLARD DATABASE ......... 6 TYPES LOADED',
  'ASTM F2656 TABLES ........ OK',
  'SYNDICATE THREAT LEVEL ... SEVERE',
  '',
  'ALL SYSTEMS NOMINAL',
];

export function drawBoot(ctx, t) {
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  if (t > 2.5) {
    // colour bar test pattern
    const cols = ['#ffffff', '#ffd23a', '#36e6ff', '#7dff7a', '#ff4fa0', '#ff3048', '#3a4aff', '#000000'];
    cols.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect((i * W) / 8, 0, W / 8 + 1, H); });
    drawText(ctx, 'GET READY', W / 2, H / 2 - 10, { size: 3, color: '#000', align: 'center' });
    return;
  }
  const lines = Math.floor(t * 6);
  BOOT.slice(0, lines).forEach((l, i) => drawText(ctx, l, 60, 50 + i * 16, { color: l.includes('SEVERE') ? '#ff3048' : i === 0 ? '#36e6ff' : '#7dff7a' }));
  if (Math.floor(t * 4) % 2) ctx.fillRect(60, 50 + Math.min(lines, BOOT.length) * 16, 6, 8);
}

export function drawBrandSplash(ctx, t, dur = 5) {
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  const a = Math.min(1, t / 0.6, Math.max(0, (dur - t) / 0.6));
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = BRAND.castIron; ctx.fillRect(0, 0, W, H);
  drawBrand(ctx, 'logo', W / 2, 110, 360);
  drawText(ctx, 'PRESENTS', W / 2, 270, { size: 2, color: '#ffffff', align: 'center' });
  drawText(ctx, 'MAKING PLACES PEOPLE WANT TO BE FOR OVER 100 YEARS', W / 2, 372, { color: BRAND.mustardLight, align: 'center' });
  ctx.restore();
}

export function drawTitle(ctx, t, info) {
  drawSynthwave(ctx, t);
  const title = chromeText('CRASH RATED', 7);
  const bob = Math.round(Math.sin(t * 1.5) * 2);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5;
  const gl = glowSprite('#ff2bd6', 160);
  ctx.drawImage(gl, W / 2 - 260, -60, 520, 220);
  ctx.restore();
  center(ctx, title, 28 + bob);
  drawText(ctx, 'NIGHT OF THE DREADLIGHT', W / 2, 106, { size: 2, color: '#ff4fa0', align: 'center', glow: '#ff2bd6', glowBlur: 10 });
  drawText(ctx, `HI-SCORE ${String(info.hiscore).padStart(7, '0')}`, W / 2, 8, { color: '#ffd23a', align: 'center' });
  drawBrand(ctx, 'logo', W - 134, 12, 122, 'left');
  footer(ctx, t, info);
}

const GUIDE = [
  ['deco', 'DECORATIVE', BRAND.mustardMid, 'ORNAMENTAL CAST POSTS. SMASH RIGHT THROUGH THEM.', 'ARMOR -5%    +50 PTS'],
  ['pipe', 'REMOVABLE', BRAND.mustardBright, 'STEEL SAFETY POSTS. THEY FOLD, BUT THEY BITE.', 'ARMOR -12%   BIG SLOWDOWN'],
  ['lit', 'LIGHTED', '#7ff6ff', 'THEY LIGHT THE ROAD AT NIGHT. LEAVE THEM STANDING.', 'ARMOR -8%    -100 PTS'],
  ['retract', 'AUTOMATIC', '#ffb020', 'RISE AND FALL ON A CYCLE. AMBER RING = INCOMING.', 'SOLID WHEN RAISED'],
  ['crash', 'CRASH-RATED', BRAND.vermilionBright, 'ASTM-RATED STEEL. STOPS ANY VEHICLE. INCLUDING YOURS.', 'FULL STOP    ARMOR -40%'],
];

export function drawGuide(ctx, t, info) {
  drawSynthwave(ctx, t, { car: false });
  dim(ctx, 0.72);
  center(ctx, chromeText('KNOW YOUR BOLLARDS', 3), 14);
  GUIDE.forEach(([type, name, col, desc, eff], i) => {
    const y = 64 + i * 60;
    const appear = Math.min(1, Math.max(0, (t - i * 0.25) * 3));
    if (appear <= 0) return;
    ctx.save(); ctx.globalAlpha = appear;
    ctx.fillStyle = 'rgba(255,255,255,0.04)'; ctx.fillRect(60, y, W - 120, 52);
    ctx.fillStyle = col; ctx.fillRect(60, y, 3, 52);
    drawBollardIcon(ctx, type, 104, y + 46, t, 3);
    drawText(ctx, name, 150, y + 8, { size: 2, color: col, shadow: '#000' });
    drawText(ctx, desc, 150, y + 28, { color: '#ffffff' });
    drawText(ctx, eff, 150, y + 40, { color: '#8a7ab0' });
    ctx.restore();
  });
  if (Math.floor(t * 2) % 2) drawText(ctx, 'LURE RAIDERS INTO CRASH-RATED BOLLARDS FOR 1000 PTS x CHAIN', W / 2, 372, { color: '#36e6ff', align: 'center' });
  footer(ctx, t, info);
}

export function drawRaiders(ctx, t, info) {
  drawSynthwave(ctx, t, { car: false });
  dim(ctx, 0.72);
  center(ctx, chromeText('THE DREADLIGHT SYNDICATE', 3), 14);
  const rows = [
    [SPR.rammer, 'RAMMER', 'SWERVES INTO YOUR SIDE.', '#ff3550'],
    [SPR.tailgater, 'TAILGATER', 'RAMS FROM BEHIND. DROP A POST!', '#a04dff'],
    [SPR.dropper, 'DROPPER', 'SPILLS OIL AND CONES.', '#ff8a1e'],
    [SPR.blocker, 'BLOCKER', 'HOLDS YOUR LANE. TOO WIDE FOR GAPS.', '#ffd23a'],
  ];
  rows.forEach(([spr, name, desc, col], i) => {
    const y = 62 + i * 58;
    ctx.drawImage(spr, 60 + (24 - spr.width) / 2, y + 26 - spr.height / 2);
    drawText(ctx, name, 100, y + 12, { size: 2, color: col, shadow: '#000' });
    drawText(ctx, desc, 100, y + 32, { color: '#ffffff' });
  });
  // boss
  const by = 300;
  ctx.drawImage(SPR.boss, 56, by - 4, 36, 68);
  drawText(ctx, 'THE DREADNOUGHT', 100, by + 8, { size: 2, color: '#ff1744', shadow: '#000' });
  drawText(ctx, 'ARMORED. IGNORES SMALL POSTS.', 100, by + 28, { color: '#ffffff' });
  drawText(ctx, 'WHEN IT FLASHES RED, IT CHARGES.', 100, by + 40, { color: '#ffffff' });
  drawText(ctx, 'PUT A CRASH-RATED POST IN ITS PATH.', 100, by + 52, { color: '#ffd23a' });

  // controls
  const cx = 470;
  ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(cx - 14, 60, 290, 300);
  drawText(ctx, 'CONTROLS', cx, 72, { size: 2, color: '#36e6ff' });
  const ctl = say([
    ['ARROWS / WASD', 'STEER, GAS, BRAKE'],
    ['SPACE', 'NITRO BOOST'],
    ['X / Z', 'DROP-POST BEHIND YOU'],
    ['ENTER', 'START'],
    ['C', 'INSERT COIN'],
    ['P / ESC', 'PAUSE'],
    ['M  /  V  /  F', 'MUTE / CRT / FULLSCREEN'],
    ['GAMEPAD', 'PLUG IN AND PLAY'],
  ], [
    ['LEFT THUMB', 'SLIDE TO STEER'],
    ['GAS', 'AUTOMATIC'],
    ['BRAKE', 'HOLD TO SLOW DOWN'],
    ['NITRO', 'HOLD TO BOOST'],
    ['DROP', 'DROP-POST BEHIND YOU'],
    ['TAP', 'START'],
    ['SWIPE', 'BROWSE THESE PAGES'],
    ['GAMEPAD', 'PAIR IT AND PLAY'],
  ]);
  ctl.forEach(([k, v], i) => {
    drawText(ctx, k, cx, 100 + i * 22, { color: '#ffd23a' });
    drawText(ctx, v, cx + 6, 110 + i * 22, { color: '#ffffff' });
  });
  drawText(ctx, 'YOUR WEAPON:', cx, 290, { color: '#ff3fb4' });
  drawBollardIcon(ctx, 'drop', cx + 16, 340, t, 3);
  drawText(ctx, 'THE DROP-POST', cx + 40, 306, { color: '#ffffff' });
  drawText(ctx, 'A CRASH-RATED POST', cx + 40, 318, { color: '#8a7ab0' });
  drawText(ctx, 'FIRED OUT BEHIND YOU.', cx + 40, 330, { color: '#8a7ab0' });
  footer(ctx, t, info);
}

export function drawScores(ctx, t, info, scores, highlight = -1) {
  drawSynthwave(ctx, t, { car: false });
  dim(ctx, 0.7);
  center(ctx, chromeText('TOP DRIVERS', 4), 14);
  const rainbow = ['#ff3048', '#ff8a1e', '#ffd23a', '#7dff7a', '#36e6ff', '#b44dff', '#ff4fa0'];
  const x0 = W / 2 - 143;
  [['RANK', 0], ['SCORE', 6], ['NAME', 16], ['WORLD', 21]].forEach(([l, c]) => drawText(ctx, l, x0 + c * 12, 74, { color: '#8a7ab0' }));
  scores.slice(0, 10).forEach((s, i) => {
    const y = 92 + i * 28;
    let col = rainbow[(i + Math.floor(t * 8)) % rainbow.length];
    if (i === highlight && Math.floor(t * 6) % 2) col = '#ffffff';
    const rank = ['1ST', '2ND', '3RD'][i] || `${i + 1}TH`;
    const line = `${rank.padStart(4)}  ${String(s.score).padStart(7, '0')}   ${s.name.padEnd(3)}    ${s.world || 1}`;
    drawText(ctx, line, W / 2, y, { size: 2, color: col, align: 'center', shadow: '#000' });
  });
  footer(ctx, t, info);
}

export const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.!$ ';

export function drawInitials(ctx, t, entry) {
  drawSynthwave(ctx, t, { car: false, speed: 0.6 });
  dim(ctx, 0.66);
  center(ctx, chromeText('NEW HIGH SCORE!', 4), 30);
  drawText(ctx, String(entry.score).padStart(7, '0'), W / 2, 96, { size: 3, color: '#ffd23a', align: 'center', shadow: '#3a1a00' });
  drawText(ctx, 'ENTER YOUR INITIALS', W / 2, 150, { size: 2, color: '#36e6ff', align: 'center' });
  for (let i = 0; i < 3; i++) {
    const x = W / 2 - 90 + i * 70;
    const active = i === entry.pos;
    ctx.fillStyle = active ? 'rgba(255,63,180,0.25)' : 'rgba(255,255,255,0.06)';
    ctx.fillRect(x, 186, 50, 66);
    ctx.fillStyle = active ? '#ff3fb4' : '#4a3a6a';
    ctx.fillRect(x, 250, 50, 2);
    if (!active || Math.floor(t * 4) % 2 || entry.pos > 2) drawText(ctx, entry.chars[i], x + 25, 198, { size: 6, color: '#ffffff', align: 'center', shadow: '#5a1a8a' });
  }
  drawText(ctx, say('UP/DOWN CHANGE   ENTER OR SPACE NEXT   OR JUST TYPE', 'TYPE THREE LETTERS'), W / 2, 290, { color: '#8a7ab0', align: 'center' });
}

export function drawPaused(ctx, t) {
  ctx.fillStyle = 'rgba(6,1,18,0.6)'; ctx.fillRect(0, 0, W, H);
  const img = chromeText('PAUSED', 5);
  center(ctx, img, H / 2 - 40);
  if (Math.floor(t * 2) % 2) drawText(ctx, say('PRESS P TO RESUME', 'TAP TO RESUME'), W / 2, H / 2 + 20, { size: 2, color: '#ffd23a', align: 'center' });
}

export function drawDemoOverlay(ctx, t, info) {
  if (Math.floor(t * 1.5) % 2) {
    drawText(ctx, 'DEMO PLAY', W / 2, 54, { size: 2, color: '#ffffff', align: 'center', shadow: '#000' });
  }
  if (Math.floor(t * 2) % 2) drawText(ctx, say(info.credits > 0 ? 'PRESS ENTER' : 'INSERT COIN', 'TAP TO START'), W / 2, H - 60, { size: 2, color: '#ffd23a', align: 'center', shadow: '#000' });
}
