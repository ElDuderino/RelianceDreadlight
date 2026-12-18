// A hand-built 5x7 arcade bitmap font. No external assets.
import { makeCanvas } from './util.js';

const FONT = {
  A: '01110 10001 10001 11111 10001 10001 10001',
  B: '11110 10001 10001 11110 10001 10001 11110',
  C: '01110 10001 10000 10000 10000 10001 01110',
  D: '11110 10001 10001 10001 10001 10001 11110',
  E: '11111 10000 10000 11110 10000 10000 11111',
  F: '11111 10000 10000 11110 10000 10000 10000',
  G: '01110 10001 10000 10111 10001 10001 01111',
  H: '10001 10001 10001 11111 10001 10001 10001',
  I: '01110 00100 00100 00100 00100 00100 01110',
  J: '00111 00010 00010 00010 00010 10010 01100',
  K: '10001 10010 10100 11000 10100 10010 10001',
  L: '10000 10000 10000 10000 10000 10000 11111',
  M: '10001 11011 10101 10101 10001 10001 10001',
  N: '10001 10001 11001 10101 10011 10001 10001',
  O: '01110 10001 10001 10001 10001 10001 01110',
  P: '11110 10001 10001 11110 10000 10000 10000',
  Q: '01110 10001 10001 10001 10101 10010 01101',
  R: '11110 10001 10001 11110 10100 10010 10001',
  S: '01111 10000 10000 01110 00001 00001 11110',
  T: '11111 00100 00100 00100 00100 00100 00100',
  U: '10001 10001 10001 10001 10001 10001 01110',
  V: '10001 10001 10001 10001 10001 01010 00100',
  W: '10001 10001 10001 10101 10101 10101 01010',
  X: '10001 10001 01010 00100 01010 10001 10001',
  Y: '10001 10001 01010 00100 00100 00100 00100',
  Z: '11111 00001 00010 00100 01000 10000 11111',
  0: '01110 10001 10011 10101 11001 10001 01110',
  1: '00100 01100 00100 00100 00100 00100 01110',
  2: '01110 10001 00001 00010 00100 01000 11111',
  3: '11111 00010 00100 00010 00001 10001 01110',
  4: '00010 00110 01010 10010 11111 00010 00010',
  5: '11111 10000 11110 00001 00001 10001 01110',
  6: '00110 01000 10000 11110 10001 10001 01110',
  7: '11111 00001 00010 00100 01000 01000 01000',
  8: '01110 10001 10001 01110 10001 10001 01110',
  9: '01110 10001 10001 01111 00001 00010 01100',
  ' ': '00000 00000 00000 00000 00000 00000 00000',
  '.': '00000 00000 00000 00000 00000 01100 01100',
  ',': '00000 00000 00000 00000 01100 00100 01000',
  '!': '00100 00100 00100 00100 00100 00000 00100',
  '?': '01110 10001 00001 00010 00100 00000 00100',
  ':': '00000 01100 01100 00000 01100 01100 00000',
  '-': '00000 00000 00000 11111 00000 00000 00000',
  '+': '00000 00100 00100 11111 00100 00100 00000',
  '/': '00000 00001 00010 00100 01000 10000 00000',
  "'": '00100 00100 01000 00000 00000 00000 00000',
  '"': '01010 01010 00000 00000 00000 00000 00000',
  '(': '00010 00100 01000 01000 01000 00100 00010',
  ')': '01000 00100 00010 00010 00010 00100 01000',
  '%': '11000 11001 00010 00100 01000 10011 00011',
  '*': '00000 10001 01010 00100 01010 10001 00000',
  '<': '00010 00100 01000 10000 01000 00100 00010',
  '>': '01000 00100 00010 00001 00010 00100 01000',
  '=': '00000 00000 11111 00000 11111 00000 00000',
  '#': '01010 01010 11111 01010 11111 01010 01010',
  '&': '01100 10010 10100 01000 10101 10010 01101',
  '@': '01110 10001 10111 10101 10111 10000 01110',
  _: '00000 00000 00000 00000 00000 00000 11111',
  '^': '00100 01110 10101 00100 00100 00100 00100',
  '~': '00100 00100 00100 00100 10101 01110 00100',
  '[': '00000 00100 01000 11111 01000 00100 00000',
  ']': '00000 00100 00010 11111 00010 00100 00000',
  '|': '00100 00100 00100 00100 00100 00100 00100',
  $: '00000 01010 11111 11111 01110 00100 00000', // heart
};

const CHARS = Object.keys(FONT);
const INDEX = {};
CHARS.forEach((c, i) => (INDEX[c] = i));

let baseAtlas = null;
const atlases = new Map();

function buildBase() {
  baseAtlas = makeCanvas(CHARS.length * 6, 7);
  const x = baseAtlas.getContext('2d');
  x.fillStyle = '#fff';
  CHARS.forEach((ch, i) => {
    const rows = FONT[ch].split(' ');
    rows.forEach((row, y) => {
      for (let c = 0; c < 5; c++) if (row[c] === '1') x.fillRect(i * 6 + c, y, 1, 1);
    });
  });
}

function atlas(color) {
  if (!baseAtlas) buildBase();
  let a = atlases.get(color);
  if (a) return a;
  a = makeCanvas(baseAtlas.width, 7);
  const x = a.getContext('2d');
  x.drawImage(baseAtlas, 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = color;
  x.fillRect(0, 0, a.width, 7);
  atlases.set(color, a);
  return a;
}

export function textWidth(str, size = 1) {
  return String(str).length * 6 * size - size;
}

function blit(ctx, str, x, y, size, color) {
  const a = atlas(color);
  let cx = x;
  for (const ch of str) {
    if (ch !== ' ') {
      const i = INDEX[ch] ?? INDEX['?'];
      ctx.drawImage(a, i * 6, 0, 5, 7, cx, y, 5 * size, 7 * size);
    }
    cx += 6 * size;
  }
}

/** Draw pixel text. opts: size, color, align, shadow, glow */
export function drawText(ctx, str, x, y, o = {}) {
  str = String(str).toUpperCase();
  const size = o.size || 1;
  const w = textWidth(str, size);
  let cx = o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x;
  cx = Math.round(cx); y = Math.round(y);
  if (o.alpha !== undefined) { ctx.save(); ctx.globalAlpha *= o.alpha; }
  if (o.shadow) blit(ctx, str, cx + size, y + size, size, o.shadow);
  if (o.glow) {
    ctx.save();
    ctx.shadowColor = o.glow;
    ctx.shadowBlur = o.glowBlur || 8;
    blit(ctx, str, cx, y, size, o.color || '#fff');
    ctx.restore();
  } else {
    blit(ctx, str, cx, y, size, o.color || '#fff');
  }
  if (o.alpha !== undefined) ctx.restore();
  return w;
}

// 80s chrome lettering for titles, cached.
const chromeCache = new Map();
export function chromeText(str, size, scheme = 'chrome') {
  const key = str + '|' + size + '|' + scheme;
  if (chromeCache.has(key)) return chromeCache.get(key);
  str = str.toUpperCase();
  const pad = size * 2;
  const w = textWidth(str, size) + pad * 2;
  const h = 7 * size + pad * 2;
  const mask = makeCanvas(w, h);
  const mx = mask.getContext('2d');
  blit(mx, str, pad, pad, size, '#fff');

  const fill = makeCanvas(w, h);
  const fx = fill.getContext('2d');
  fx.drawImage(mask, 0, 0);
  fx.globalCompositeOperation = 'source-in';
  const g = fx.createLinearGradient(0, pad, 0, pad + 7 * size);
  if (scheme === 'chrome') {
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.42, '#8fdcff');
    g.addColorStop(0.5, '#1c1658');
    g.addColorStop(0.56, '#ff5fc8');
    g.addColorStop(0.8, '#ffd27a');
    g.addColorStop(1, '#fff4c8');
  } else if (scheme === 'fire') {
    g.addColorStop(0, '#fff6a0');
    g.addColorStop(0.5, '#ff8a1e');
    g.addColorStop(1, '#ff1f5a');
  } else {
    g.addColorStop(0, '#d8fbff');
    g.addColorStop(1, '#2ee6ff');
  }
  fx.fillStyle = g;
  fx.fillRect(0, 0, w, h);
  // horizontal highlight streak
  fx.globalCompositeOperation = 'source-atop';
  fx.fillStyle = 'rgba(255,255,255,0.55)';
  fx.fillRect(0, pad + Math.round(size * 1.2), w, Math.max(1, Math.round(size / 3)));

  const out = makeCanvas(w, h);
  const ox = out.getContext('2d');
  // dark outline
  const outline = makeCanvas(w, h);
  const ol = outline.getContext('2d');
  ol.drawImage(mask, 0, 0);
  ol.globalCompositeOperation = 'source-in';
  ol.fillStyle = scheme === 'chrome' ? '#2a0640' : '#20041a';
  ol.fillRect(0, 0, w, h);
  const o = Math.max(1, Math.round(size / 2.5));
  for (let dx = -o; dx <= o; dx++) for (let dy = -o; dy <= o + 1; dy++) ox.drawImage(outline, dx, dy);
  ox.drawImage(fill, 0, 0);
  chromeCache.set(key, out);
  return out;
}
