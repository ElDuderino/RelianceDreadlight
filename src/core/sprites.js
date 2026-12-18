// Pixel-art vehicle sprites, generated at startup from maps and draw routines.
import { makeCanvas } from './util.js';

// Left half of a top-down sedan (front at top). Mirrored to 16px wide.
// k outline, t tire, c body, C body shade, s sheen, m stripe, g glass, G glass glint, y headlight, r taillight, w white
const SEDAN = [
  '...kkkkk',
  '..kyyccm',
  '.kcyyccm',
  'tksccccm',
  'tksccccm',
  'tksccccm',
  'tkCccccm',
  '.kCCCCCm',
  '.kCggggg',
  '.kgGgggg',
  '.kgGgggg',
  '.kCggggg',
  '.kCccccm',
  '.kcwcccm',
  '.kcwcccm',
  '.kCccccm',
  '.kCggggg',
  '.kCGgggg',
  '.kCCCCCm',
  'tksccccm',
  'tksccccm',
  'tksccccm',
  'tksccccm',
  '.kccccCm',
  '.krrcCCm',
  '..krrkkk',
  '...kkkkk',
];

const BASE = { k: '#0a0816', t: '#050508', g: '#151a3e', G: '#7fd6ff', y: '#fff7b0', r: '#ff2340', w: '#ffffff' };

function mirrorMap(rows, pal) {
  const hw = rows[0].length, w = hw * 2, h = rows.length;
  const c = makeCanvas(w, h), x = c.getContext('2d');
  for (let y = 0; y < h; y++) {
    for (let i = 0; i < hw; i++) {
      const col = pal[rows[y][i]];
      if (!col) continue;
      x.fillStyle = col;
      x.fillRect(i, y, 1, 1);
      x.fillRect(w - 1 - i, y, 1, 1);
    }
  }
  return c;
}

const sedan = (c, C, s, m) => mirrorMap(SEDAN, { ...BASE, c, C, s, m });

function van() {
  const c = makeCanvas(18, 28), x = c.getContext('2d');
  const R = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
  R('#050508', 0, 4, 2, 5); R('#050508', 16, 4, 2, 5); R('#050508', 0, 19, 2, 5); R('#050508', 16, 19, 2, 5);
  R('#0a0816', 1, 0, 16, 28);
  R('#ff8a1e', 2, 1, 14, 26);
  R('#b85400', 2, 1, 1, 26); R('#b85400', 15, 1, 1, 26);
  R('#fff7b0', 3, 1, 3, 1); R('#fff7b0', 12, 1, 3, 1);
  R('#151a3e', 3, 3, 12, 4); R('#7fd6ff', 4, 4, 3, 1);
  R('#ffd9a8', 3, 8, 12, 16);
  R('#ffcf00', 3, 14, 12, 4);
  for (let i = 0; i < 6; i++) R('#151515', 3 + i * 2 + (i % 2), 14, 1, 4);
  R('#7a3a00', 3, 24, 12, 1);
  R('#ff2340', 3, 26, 3, 1); R('#ff2340', 12, 26, 3, 1);
  return c;
}

function truck() {
  const c = makeCanvas(22, 46), x = c.getContext('2d');
  const R = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
  for (const ty of [3, 28, 37]) { R('#050508', 0, ty, 2, 6); R('#050508', 20, ty, 2, 6); }
  R('#0a0816', 1, 0, 20, 12);
  R('#ffd23a', 2, 1, 18, 10);
  R('#fff7b0', 3, 1, 3, 1); R('#fff7b0', 16, 1, 3, 1);
  R('#151a3e', 3, 3, 16, 3); R('#7fd6ff', 4, 3, 4, 1);
  R('#d9a810', 3, 7, 16, 3);
  R('#222', 9, 11, 4, 3);
  R('#0a0816', 1, 13, 20, 33);
  R('#9aa0b4', 2, 14, 18, 31);
  for (let y = 16; y < 44; y += 4) R('#6d7388', 2, y, 18, 1);
  R('#c8cde0', 2, 14, 1, 31); R('#5a6070', 19, 14, 1, 31);
  for (let i = 0; i < 9; i++) R(i % 2 ? '#111' : '#ffcc00', 2 + i * 2, 43, 2, 2);
  R('#ff2340', 2, 45, 4, 1); R('#ff2340', 16, 45, 4, 1);
  return c;
}

function boss() {
  const c = makeCanvas(36, 68), x = c.getContext('2d');
  const R = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
  for (const ty of [10, 40, 53]) {
    R('#050508', 0, ty, 3, 9); R('#050508', 33, ty, 3, 9);
    for (let i = 0; i < 9; i += 2) { R('#2a2a33', 0, ty + i, 3, 1); R('#2a2a33', 33, ty + i, 3, 1); }
  }
  R('#0a0816', 2, 0, 32, 68);
  // ram plow
  R('#3a3d4a', 0, 2, 36, 7);
  for (let i = 0; i < 9; i++) R(i % 2 ? '#ffcc00' : '#151515', i * 4, 3, 4, 5);
  for (let i = 0; i < 8; i++) R('#d8dce8', 2 + i * 4, 0, 2, 2);
  // cab
  R('#15131c', 3, 9, 30, 14);
  R('#ff1030', 6, 11, 24, 4);
  R('#ff8090', 7, 11, 6, 1);
  R('#888', 4, 19, 2, 3); R('#888', 30, 19, 2, 3);
  // armored body
  R('#1e1c26', 3, 23, 30, 43);
  for (const y of [25, 36, 47, 57]) {
    R('#2c2a36', 5, y, 26, 9);
    R('#3d3a4a', 5, y, 26, 1);
    for (const rx of [6, 29]) for (const ry of [y + 1, y + 7]) R('#6a6878', rx, ry, 1, 1);
  }
  R('#ff1744', 3, 24, 1, 41); R('#ff1744', 32, 24, 1, 41);
  // emblem
  R('#ff1744', 14, 39, 8, 7);
  R('#1e1c26', 15, 41, 2, 2); R('#1e1c26', 19, 41, 2, 2); R('#1e1c26', 16, 44, 4, 1);
  R('#ff2340', 4, 65, 7, 2); R('#ff2340', 25, 65, 7, 2);
  return c;
}

function darken(src, a = 0.72) {
  const c = makeCanvas(src.width, src.height), x = c.getContext('2d');
  x.drawImage(src, 0, 0);
  x.globalCompositeOperation = 'source-atop';
  x.fillStyle = `rgba(28,14,18,${a})`;
  x.fillRect(0, 0, c.width, c.height);
  // scorch marks
  x.fillStyle = 'rgba(0,0,0,0.6)';
  for (let i = 0; i < 6; i++) x.fillRect((i * 7) % c.width, (i * 11) % c.height, 3, 2);
  return c;
}

function whiteFlash(src) {
  const c = makeCanvas(src.width, src.height), x = c.getContext('2d');
  x.drawImage(src, 0, 0);
  x.globalCompositeOperation = 'source-atop';
  x.fillStyle = '#ffffff';
  x.fillRect(0, 0, c.width, c.height);
  return c;
}

export const CIV_COLORS = [
  ['#f4f0e8', '#a8a49c'], ['#6bd16b', '#2f7a2f'], ['#4a7dff', '#2440a0'],
  ['#ffb347', '#b06a10'], ['#c0c6d0', '#70767f'], ['#e35d9b', '#8a2457'], ['#40e0d0', '#1f7f78'],
];

export const SPR = {};

export function buildSprites() {
  SPR.player = sedan('#2ee6ff', '#1590b8', '#d8fbff', '#ff3fb4');
  SPR.rammer = sedan('#ff3550', '#a01530', '#ffc0c8', '#ffd23a');
  SPR.tailgater = sedan('#a04dff', '#5a1fb0', '#e0c8ff', '#24ffd0');
  SPR.civ = CIV_COLORS.map(([c, C]) => sedan(c, C, '#ffffff', c));
  SPR.dropper = van();
  SPR.blocker = truck();
  SPR.boss = boss();
  SPR.wreck = {};
  for (const k of ['player', 'rammer', 'tailgater', 'dropper', 'blocker', 'boss']) SPR.wreck[k] = darken(SPR[k]);
  SPR.wreck.civ = SPR.civ.map((s) => darken(s, 0.5));
  SPR.flash = { boss: whiteFlash(SPR.boss), player: whiteFlash(SPR.player) };
}
