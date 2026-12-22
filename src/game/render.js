// Playfield renderer: road, scenery, entities, lighting and overlays.
import { PF_W, PF_H, SIDEWALK, makeCanvas, glowSprite, ellipse, TAU, RNG, clamp } from '../core/util.js';
import { SPR } from '../core/sprites.js';
import { drawBollard, makeBollard } from './bollards.js';
import { drawText, chromeText } from '../core/font.js';
import { say } from '../core/platform.js';

const lightCanvas = makeCanvas(PF_W, PF_H);
const lctx = lightCanvas.getContext('2d');
const patCache = new Map();
const DECO = makeBollard('deco', 0, 0);
const BITT = makeBollard('crash', 0, 0);

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const f = (c) => clamp(Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt), 0, 255);
  r = f(r); g = f(g); b = f(b);
  return `rgb(${r},${g},${b})`;
}

function patterns(ctx, W) {
  if (patCache.has(W.name)) return patCache.get(W.name);
  const C = W.colors;
  const rng = new RNG(7);
  // background tile 64x64
  const bg = makeCanvas(64, 64), bx = bg.getContext('2d');
  bx.fillStyle = C.bg; bx.fillRect(0, 0, 64, 64);
  if (W.water) {
    bx.strokeStyle = C.bgDot; bx.lineWidth = 1;
    for (let y = 4; y < 64; y += 8) {
      bx.beginPath();
      for (let x = 0; x <= 64; x += 4) bx.lineTo(x, y + Math.sin((x / 64) * TAU * 2 + y) * 1.5);
      bx.stroke();
    }
    bx.fillStyle = 'rgba(120,200,255,0.12)';
    for (let i = 0; i < 10; i++) bx.fillRect(rng.int(0, 60), rng.int(0, 62), rng.int(2, 5), 1);
  } else if (W.grid) {
    bx.strokeStyle = 'rgba(180,60,255,0.35)'; bx.lineWidth = 1;
    bx.strokeRect(0.5, 0.5, 32, 32); bx.strokeRect(32.5, 32.5, 32, 32);
    bx.beginPath(); bx.moveTo(0, 32.5); bx.lineTo(64, 32.5); bx.moveTo(32.5, 0); bx.lineTo(32.5, 64); bx.stroke();
  } else {
    bx.fillStyle = C.bgDot;
    for (let i = 0; i < 70; i++) bx.fillRect(rng.int(0, 63), rng.int(0, 63), 1 + rng.int(0, 1), 1);
    if (W.confetti) { bx.fillStyle = 'rgba(255,255,255,0.04)'; for (let y = 0; y < 64; y += 16) bx.fillRect(0, y, 64, 8); }
  }
  const speck = makeCanvas(64, 64), sx = speck.getContext('2d');
  sx.fillStyle = C.speck;
  for (let i = 0; i < 90; i++) sx.fillRect(rng.int(0, 63), rng.int(0, 63), 1, 1);
  sx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let i = 0; i < 60; i++) sx.fillRect(rng.int(0, 63), rng.int(0, 63), 1 + rng.int(0, 1), 1);
  sx.fillStyle = 'rgba(0,0,0,0.18)';
  sx.fillRect(rng.int(0, 50), rng.int(0, 60), 9, 2); // patched cracks
  const walk = makeCanvas(64, 64), wx = walk.getContext('2d');
  wx.fillStyle = C.walkLine;
  for (let y = 0; y < 64; y += 8) wx.fillRect(0, y, 64, 1);
  const P = {
    bg: ctx.createPattern(bg, 'repeat'),
    speck: ctx.createPattern(speck, 'repeat'),
    walk: ctx.createPattern(walk, 'repeat'),
  };
  patCache.set(W.name, P);
  return P;
}

function polyFill(ctx, pts, fl, fr) {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) { const [y, c, hw] = pts[i]; const x = fl(c, hw); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
  for (let i = pts.length - 1; i >= 0; i--) { const [y, c, hw] = pts[i]; ctx.lineTo(fr(c, hw), y); }
  ctx.closePath();
  ctx.fill();
}

function polyLine(ctx, pts, fx) {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) { const [y, c, hw] = pts[i]; const x = fx(c, hw); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
  ctx.stroke();
}

const mod = (a, n) => ((a % n) + n) % n;

// ---------------------------------------------------------------- scenery blocks
function blockCache(b, w, h, W) {
  if (b.cache && b.cache.width === w && b.cache.height === h) return b.cache;
  const c = makeCanvas(Math.max(1, w), Math.max(1, h));
  const x = c.getContext('2d');
  const r = new RNG(b.seed);
  const R = (col, a, bb, ww, hh) => { x.fillStyle = col; x.fillRect(a, bb, ww, hh); };
  switch (b.kind) {
    case 'building': {
      R(b.color, 0, 0, w, h);
      R('rgba(255,255,255,0.14)', 0, 0, w, 2); R('rgba(255,255,255,0.14)', 0, 0, 2, h);
      R('rgba(0,0,0,0.32)', 0, h - 2, w, 2); R('rgba(0,0,0,0.32)', w - 2, 0, 2, h);
      R('rgba(0,0,0,0.12)', 4, 4, w - 8, h - 8);
      const n = r.int(1, 4);
      for (let i = 0; i < n; i++) {
        const ax = 6 + r.float(0, Math.max(0, w - 22)), ay = 6 + r.float(0, Math.max(0, h - 20));
        R('#9a96aa', ax, ay, 9, 7); R('#5c5870', ax + 1, ay + 6, 8, 1);
        x.fillStyle = '#2a2838'; ellipse(x, ax + 4.5, ay + 3.5, 2.5, 2.5);
      }
      if (r.chance(0.5) && w > 26) {
        const sx = 8 + r.float(0, w - 26), sy = 8 + r.float(0, Math.max(0, h - 30));
        R('#1d2a55', sx, sy, 12, 18); R('#7fd6ff', sx + 1, sy + 1, 1, 16);
      }
      if (r.chance(0.35) && w > 30) { // helipad
        const cx = w / 2, cy = h / 2;
        x.strokeStyle = 'rgba(255,255,255,0.35)'; x.lineWidth = 1;
        x.beginPath(); x.arc(cx, cy, 9, 0, TAU); x.stroke();
        R('rgba(255,255,255,0.4)', cx - 3, cy - 4, 1, 8); R('rgba(255,255,255,0.4)', cx + 2, cy - 4, 1, 8); R('rgba(255,255,255,0.4)', cx - 3, cy, 6, 1);
      }
      break;
    }
    case 'lot': {
      R('#24222e', 0, 0, w, h);
      R('rgba(255,255,255,0.08)', 0, 0, w, 1);
      for (let y = 3; y < h - 16; y += 18) {
        R('rgba(255,255,255,0.28)', 4, y, w - 8, 1);
        if (r.chance(0.6) && w > 30) {
          const cx = 6 + r.float(0, w - 36);
          x.save(); x.translate(cx + 13, y + 9); x.rotate(Math.PI / 2);
          x.drawImage(r.pick(SPR.civ), -8, -13); x.restore();
        }
      }
      break;
    }
    case 'containers': {
      for (let y = 0; y < h - 10; y += 15) {
        for (let cx = 0; cx < w - 6; cx += 30) {
          if (r.chance(0.12)) continue;
          const col = r.pick(W.blockColors);
          const cw = Math.min(28, w - cx - 2);
          R(shade(col, -0.45), cx + 2, y + 2, cw, 13);
          R(col, cx, y, cw, 13);
          for (let k = 2; k < cw - 1; k += 3) R(shade(col, -0.25), cx + k, y + 1, 1, 11);
          R(shade(col, 0.3), cx, y, cw, 1);
        }
      }
      break;
    }
    case 'stands': {
      R('#1b1a2c', 0, 0, w, h);
      for (let y = 2; y < h - 2; y += 4) R(r.chance(0.5) ? b.color : shade(b.color, -0.3), 2, y, w - 4, 3);
      const cols = ['#ff4fa0', '#36e6ff', '#ffd23a', '#ffffff', '#ff7a2a', '#7dff7a'];
      for (let i = 0; i < (w * h) / 22; i++) R(r.pick(cols), r.int(2, w - 3), r.int(2, h - 3), 1, 1);
      R('#0c0b16', b.side === 0 ? w - 4 : 0, 0, 4, h);
      break;
    }
    case 'lawn': {
      R('#1d4a2a', 0, 0, w, h);
      for (let y = 0; y < h; y += 16) R('#21542f', 0, y, w, 8);
      const hedges = r.int(1, 3);
      for (let i = 0; i < hedges; i++) {
        const hy = r.float(4, Math.max(5, h - 16)), hx = r.float(2, Math.max(3, w - 30));
        R('#0f2a17', hx + 1, hy + 2, Math.min(26, w - hx), 9);
        R('#2f7a3f', hx, hy, Math.min(26, w - hx - 1), 8);
        R('#4aa05a', hx, hy, Math.min(26, w - hx - 1), 1);
      }
      R('#c8c0d8', b.side === 0 ? w - 6 : 2, 0, 4, h); // path
      break;
    }
    case 'marble': {
      R('#8a84a0', 2, 2, w, h);
      R(b.color, 0, 0, w - 2, h - 2);
      R('rgba(255,255,255,0.5)', 0, 0, w - 2, 1);
      R('rgba(0,0,0,0.1)', 4, 4, w - 10, h - 10);
      const ex = b.side === 0 ? w - 7 : 3;
      for (let y = 6; y < h - 6; y += 9) { R('#f8f4ff', ex, y, 3, 3); R('#9a92b0', ex + 1, y + 3, 2, 1); }
      if (r.chance(0.5) && w > 40 && h > 40) {
        const cx = w / 2, cy = h / 2;
        x.fillStyle = '#9a92b0'; ellipse(x, cx + 2, cy + 2, 14, 14);
        const gr = x.createRadialGradient(cx - 5, cy - 5, 2, cx, cy, 14);
        gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#a8a0c8');
        x.fillStyle = gr; ellipse(x, cx, cy, 13, 13);
        R('#ffe9a8', cx - 1, cy - 1, 2, 2);
      }
      break;
    }
    case 'neon': {
      R(b.color, 0, 0, w, h);
      R('rgba(255,255,255,0.06)', 3, 3, w - 6, h - 6);
      for (let y = 6; y < h - 6; y += 6) for (let cx = 6; cx < w - 6; cx += 6) if (r.chance(0.35)) R(r.chance(0.7) ? 'rgba(255,60,200,0.5)' : 'rgba(60,230,255,0.5)', cx, y, 2, 2);
      break;
    }
    default: break;
  }
  b.cache = c;
  return c;
}

function drawBlock(ctx, b, y0, y1, t, lights, glows, W) {
  if (b.kind === 'water') return;
  const x0 = Math.round(b.x0), x1 = Math.round(b.x1);
  const w = x1 - x0, h = Math.round(y1 - y0);
  if (w < 8 || h < 4) return;
  ctx.drawImage(blockCache(b, w, h, W), x0, Math.round(y0));
  const edge = b.side === 0 ? x1 - 2 : x0;
  if (b.kind === 'building' || b.kind === 'neon') {
    ctx.fillStyle = b.neon;
    ctx.fillRect(edge, y0 + 4, 2, h - 8);
    for (let yy = y0 + 10; yy < y1 - 6; yy += 26) glows.push({ x: edge + 1, y: yy, r: 12, color: b.neon, a: 0.7 });
    lights.push({ x: edge + 1, y: (y0 + y1) / 2, r: Math.min(70, h / 2 + 24), a: 0.45 });
    if (b.kind === 'neon') {
      ctx.strokeStyle = b.neon; ctx.lineWidth = 1;
      ctx.strokeRect(x0 + 2.5, y0 + 2.5, w - 5, h - 5);
      glows.push({ x: (x0 + x1) / 2, y: y0 + 3, r: 16, color: b.neon, a: 0.5 });
    }
  } else if (b.kind === 'stands') {
    // camera flashes
    const r = new RNG(b.seed + Math.floor(t * 6));
    for (let i = 0; i < 3; i++) if (r.chance(0.5)) glows.push({ x: x0 + r.float(4, w - 4), y: y0 + r.float(4, h - 4), r: 6, color: '#ffffff', a: 1 });
  }
}

const palmCache = [];
function palmSprite(i) {
  if (palmCache[i]) return palmCache[i];
  const c = makeCanvas(30, 30), x = c.getContext('2d');
  const r = new RNG(i * 31 + 5);
  x.translate(15, 15);
  x.rotate(r.float(0, TAU));
  for (let k = 0; k < 7; k++) {
    x.save(); x.rotate((k / 7) * TAU);
    x.fillStyle = k % 2 ? '#1f7a4a' : '#2fa05a';
    ellipse(x, 7, 0, 7, 2.4);
    x.fillStyle = '#5ec07a'; x.fillRect(2, -0.5, 9, 1);
    x.restore();
  }
  x.fillStyle = '#6a4a2a'; ellipse(x, 0, 0, 2.5, 2.5);
  palmCache[i] = c;
  return c;
}

function drawAccent(ctx, a, y, t, lights, glows) {
  const x = Math.round(a.x);
  switch (a.kind) {
    case 'palm': {
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ellipse(ctx, x + 5, y + 5, 11, 9);
      const s = palmSprite(a.seed % 4);
      ctx.drawImage(s, x - 15, y - 15);
      break;
    }
    case 'bitt': {
      drawBollard(ctx, BITT, x, y + 3, t);
      if (a.seed % 3 === 0) { lights.push({ x, y, r: 44, a: 0.7 }); glows.push({ x, y: y - 10, r: 10, color: '#ffb020', a: 0.9 }); }
      break;
    }
    case 'flood': {
      if (a.seed % 2) break;
      ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(x - 2, y - 2, 9, 9);
      ctx.fillStyle = '#8a8ea0'; ctx.fillRect(x - 4, y - 4, 8, 8);
      ctx.fillStyle = '#fffbe0'; ctx.fillRect(x - 3, y - 3, 6, 2);
      lights.push({ x, y, r: 95, a: 0.85 });
      glows.push({ x, y: y - 3, r: 22, color: '#fff6d0', a: 0.9 });
      break;
    }
    case 'flag': {
      if (a.seed % 2) {
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; ellipse(ctx, x + 4, y + 4, 9, 8);
        ctx.fillStyle = '#1f6a30'; ellipse(ctx, x, y, 9, 8);
        ctx.fillStyle = '#2f8a44'; ellipse(ctx, x - 2, y - 2, 5, 4);
        break;
      }
      ctx.fillStyle = '#ddd'; ctx.fillRect(x - 1, y - 1, 2, 2);
      for (let i = 0; i < 10; i++) {
        const wy = Math.sin(t * 6 + i * 0.7 + a.seed) * 1.5;
        ctx.fillStyle = i < 4 ? '#36e6ff' : i % 2 ? '#ff4f6a' : '#ffffff';
        ctx.fillRect(x + (a.side === 0 ? -1 - i : 1 + i), y - 2 + wy, 1, 5);
      }
      break;
    }
    case 'pole': {
      ctx.fillStyle = '#3a2a5a'; ctx.fillRect(x - 1, y - 1, 3, 3);
      const dir = a.side === 0 ? 1 : -1;
      ctx.fillRect(x, y, dir * 10, 1);
      lights.push({ x: x + dir * 10, y, r: 52, a: 0.65 });
      glows.push({ x: x + dir * 10, y, r: 12, color: a.seed % 2 ? '#36e6ff' : '#ff2bd6', a: 1 });
      break;
    }
  }
}

function drawCar(ctx, spr, x, y, angle, alpha = 1) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.save(); ctx.rotate(angle); ctx.fillRect(-spr.width / 2 + 3, -spr.height / 2 + 4, spr.width, spr.height); ctx.restore();
  ctx.rotate(angle);
  if (alpha < 1) ctx.globalAlpha = alpha;
  ctx.drawImage(spr, -spr.width / 2, -spr.height / 2);
  ctx.restore();
}

function drawPickup(ctx, k, x, y, t, glows) {
  const bob = Math.sin(t * 5 + k.t) * 2;
  y += bob;
  const col = { post: '#ff3fb4', wrench: '#7dff7a', time: '#ffd23a', nitro: '#36e6ff', star: '#ffffff' }[k.type];
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ellipse(ctx, x + 2, y + 9 - bob, 7, 3);
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4 + Math.sin(t * 2 + k.t) * 0.2);
  ctx.fillStyle = '#120826'; ctx.fillRect(-6, -6, 12, 12);
  ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.strokeRect(-6, -6, 12, 12);
  ctx.restore();
  if (k.type === 'post') { ctx.save(); ctx.translate(x, y + 4); drawBollard(ctx, { ...DECO, type: 'drop', r: 3, h: 0.7, held: 0 }, 0, 0, t); ctx.restore(); }
  else drawText(ctx, { wrench: '+', time: 'T', nitro: 'N', star: '$' }[k.type], x + 0.5, y - 3, { color: col, align: 'center' });
  glows.push({ x, y, r: 16, color: col, a: 0.6 + Math.sin(t * 8) * 0.2 });
}

function drawArch(ctx, g, d, y, label, col, t, glows) {
  const c = g.road.center(d), hw = g.road.hw(d);
  const lx = c - hw - SIDEWALK + 4, rx = c + hw + SIDEWALK - 4;
  const lift = 22;
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(lx + 4, y - 2, rx - lx, 6);
  ctx.fillStyle = '#2a2838'; ctx.fillRect(lx - 3, y - lift, 6, lift + 2); ctx.fillRect(rx - 3, y - lift, 6, lift + 2);
  ctx.fillStyle = '#120826'; ctx.fillRect(lx - 3, y - lift - 9, rx - lx + 6, 11);
  ctx.fillStyle = col; ctx.fillRect(lx - 3, y - lift - 9, rx - lx + 6, 1); ctx.fillRect(lx - 3, y - lift + 1, rx - lx + 6, 1);
  const blink = Math.floor(t * 4) % 2;
  drawText(ctx, label, c, y - lift - 6, { color: blink ? col : '#ffffff', align: 'center' });
  for (let x = lx; x <= rx; x += 24) glows.push({ x, y: y - lift - 4, r: 14, color: col, a: 0.7 });
}

// ---------------------------------------------------------------- main
export function renderPlayfield(g, ctx, t) {
  const p = g.player, W = g.W, C = W.colors, road = g.road;
  const pY = Math.round(g.pY);
  const sy = (d) => pY - (d - p.d);
  const dLo = p.d - (PF_H - pY) - 30, dHi = p.d + pY + 40;
  const lights = [], glows = [];
  const P = patterns(ctx, W);
  const off = mod(p.d, 64);

  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, PF_W, PF_H);
  P.bg.setTransform(new DOMMatrix([1, 0, 0, 1, W.water ? Math.sin(t * 0.7) * 5 : 0, off]));
  ctx.fillStyle = P.bg; ctx.fillRect(0, 0, PF_W, PF_H);

  // road samples (bottom -> top)
  const pts = [];
  for (let y = PF_H + 8; y >= -16; y -= 8) { const d = p.d + (pY - y); pts.push([y, road.center(d), road.hw(d)]); }

  if (W.water) {
    ctx.fillStyle = '#28303c';
    polyFill(ctx, pts, (c, hw) => c - hw - SIDEWALK - 12, (c, hw) => c + hw + SIDEWALK + 12);
    ctx.fillStyle = '#ffd23a';
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1; ctx.strokeStyle = '#ffd23a';
    polyLine(ctx, pts, (c, hw) => c - hw - SIDEWALK - 11);
    polyLine(ctx, pts, (c, hw) => c + hw + SIDEWALK + 11);
    ctx.globalAlpha = 1;
  }

  for (const b of g.level.blocks) {
    const y0 = sy(b.d1), y1 = sy(b.d0);
    if (y1 < -10 || y0 > PF_H + 10) continue;
    drawBlock(ctx, b, y0, y1, t, lights, glows, W);
  }
  for (const a of g.level.accents) {
    const y = sy(a.d);
    if (y < -30 || y > PF_H + 30) continue;
    drawAccent(ctx, a, y, t, lights, glows);
  }

  // sidewalks
  ctx.fillStyle = C.walk;
  polyFill(ctx, pts, (c, hw) => c - hw - SIDEWALK, (c, hw) => c + hw + SIDEWALK);
  P.walk.setTransform(new DOMMatrix([1, 0, 0, 1, 0, off]));
  ctx.fillStyle = P.walk;
  polyFill(ctx, pts, (c, hw) => c - hw - SIDEWALK, (c, hw) => c + hw + SIDEWALK);
  // road
  ctx.fillStyle = C.road;
  polyFill(ctx, pts, (c, hw) => c - hw, (c, hw) => c + hw);
  P.speck.setTransform(new DOMMatrix([1, 0, 0, 1, 0, off]));
  ctx.fillStyle = P.speck;
  polyFill(ctx, pts, (c, hw) => c - hw, (c, hw) => c + hw);

  const dBottom = p.d + (pY - (PF_H + 8));
  // outer sidewalk edge
  ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  polyLine(ctx, pts, (c, hw) => c - hw - SIDEWALK + 0.5);
  polyLine(ctx, pts, (c, hw) => c + hw + SIDEWALK - 0.5);
  // curbs
  ctx.lineWidth = 3;
  ctx.strokeStyle = C.curbB;
  polyLine(ctx, pts, (c, hw) => c - hw - 1.5);
  polyLine(ctx, pts, (c, hw) => c + hw + 1.5);
  ctx.setLineDash([8, 8]);
  ctx.lineDashOffset = mod(dBottom, 16);
  ctx.strokeStyle = C.curbA;
  polyLine(ctx, pts, (c, hw) => c - hw - 1.5);
  polyLine(ctx, pts, (c, hw) => c + hw + 1.5);
  // lane markings
  ctx.lineWidth = 2;
  ctx.setLineDash([14, 18]);
  ctx.lineDashOffset = mod(dBottom, 32);
  ctx.strokeStyle = C.lane;
  ctx.globalAlpha = 0.8;
  for (let k = 1; k < W.lanes; k++) {
    const u = -1 + (2 * k) / W.lanes;
    polyLine(ctx, pts, (c, hw) => c + u * hw);
  }
  ctx.globalAlpha = 1;
  ctx.setLineDash([]);
  if (W.grid) {
    ctx.save(); ctx.shadowColor = C.curbA; ctx.shadowBlur = 8; ctx.lineWidth = 1; ctx.strokeStyle = C.curbA;
    polyLine(ctx, pts, (c, hw) => c - hw + 0.5); polyLine(ctx, pts, (c, hw) => c + hw - 0.5);
    ctx.restore();
  }

  // checkpoint / danger lines painted on the road
  const marks = g.checkpoints.map((d, i) => [d, i < g.cpIndex ? 'done' : 'cp']);
  marks.push([g.finishD, 'finish']);
  for (const [d, kind] of marks) {
    const y = sy(d);
    if (y < -40 || y > PF_H + 20) continue;
    const c = road.center(d), hw = road.hw(d);
    for (let x = c - hw, i = 0; x < c + hw; x += 6, i++) {
      ctx.fillStyle = kind === 'finish' ? (i % 2 ? '#ff3048' : '#ffffff') : i % 2 ? '#111' : '#f0f0f0';
      ctx.fillRect(x, y - 3, Math.min(6, c + hw - x), 3);
      ctx.fillStyle = kind === 'finish' ? (i % 2 ? '#ffffff' : '#ff3048') : i % 2 ? '#f0f0f0' : '#111';
      ctx.fillRect(x, y, Math.min(6, c + hw - x), 3);
    }
  }

  // sidewalk furniture: decorative bollards and street lamps
  for (let d = Math.ceil(dLo / 48) * 48; d < dHi; d += 48) {
    const c = road.center(d), hw = road.hw(d), y = sy(d);
    drawBollard(ctx, DECO, c - hw - SIDEWALK + 4, y, t);
    drawBollard(ctx, DECO, c + hw + SIDEWALK - 4, y, t);
  }
  for (let d = Math.ceil(dLo / 240) * 240; d < dHi; d += 120) {
    const side = mod(d / 120, 2) < 1 ? -1 : 1;
    const c = road.center(d), hw = road.hw(d), y = sy(d);
    const bx = c + side * (hw + SIDEWALK - 9);
    const hx = c + side * (hw + 2);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(Math.min(bx, hx) + 2, y + 2, Math.abs(bx - hx), 2);
    ctx.fillStyle = '#4a4660'; ctx.fillRect(Math.min(bx, hx), y - 1, Math.abs(bx - hx), 2);
    ctx.fillStyle = '#6a6680'; ctx.fillRect(bx - 2, y - 2, 4, 4);
    ctx.fillStyle = '#fff3c0'; ctx.fillRect(hx - 2, y - 1, 4, 3);
    lights.push({ x: hx, y, r: 62, a: 0.8 });
    glows.push({ x: hx, y, r: 14, color: '#ffe9a8', a: 0.8, reflect: true });
  }

  // skid marks
  ctx.strokeStyle = 'rgba(0,0,0,0.38)'; ctx.lineWidth = 2;
  ctx.beginPath();
  for (const s of g.skids) {
    const y1 = sy(s.d1), y2 = sy(s.d2);
    if (y1 < -10 || y2 > PF_H + 10) continue;
    ctx.moveTo(s.x1, y1); ctx.lineTo(s.x2, y2);
  }
  ctx.stroke();

  // hazards
  for (const h of g.hazards) {
    const y = sy(h.d);
    if (y < -20 || y > PF_H + 20) continue;
    if (h.type === 'oil') {
      ctx.fillStyle = 'rgba(8,6,12,0.85)'; ellipse(ctx, h.x, y, 11, 7);
      ctx.fillStyle = 'rgba(255,80,200,0.35)'; ellipse(ctx, h.x - 3, y - 2, 4, 2);
      ctx.fillStyle = 'rgba(60,230,255,0.35)'; ellipse(ctx, h.x + 3, y + 1, 4, 2);
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ellipse(ctx, h.x + 2, y + 1, 5, 3);
      ctx.fillStyle = '#ff7a1e'; ctx.fillRect(h.x - 4, y - 2, 8, 3);
      ctx.beginPath(); ctx.moveTo(h.x - 3, y - 1); ctx.lineTo(h.x, y - 10); ctx.lineTo(h.x + 3, y - 1); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(h.x - 2, y - 6, 4, 1);
    }
  }

  // boss charge telegraph
  const boss = g.boss;
  if (boss && boss.state === 'telegraph' && boss.lockX !== undefined) {
    const by = sy(boss.d);
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.35 * Math.sin(t * 30);
    ctx.fillStyle = '#ff1744';
    ctx.fillRect(boss.lockX - boss.w / 2, 0, boss.w, by - boss.h / 2);
    ctx.restore();
  }

  // sortable entities
  const ents = [];
  for (const b of g.bollards) { const y = sy(b.d); if (y > -20 && y < PF_H + 24) ents.push([b.d, 0, b, y]); }
  for (const e of g.enemies) { const y = sy(e.d); if (y > -60 && y < PF_H + 60) ents.push([e.d, 1, e, y]); }
  for (const k of g.pickups) { const y = sy(k.d); if (y > -20 && y < PF_H + 20) ents.push([k.d, 2, k, y]); }
  ents.push([p.d, 3, p, sy(p.d)]);
  ents.sort((a, b) => b[0] - a[0]);

  for (const [, kind, o, y] of ents) {
    if (kind === 0) {
      drawBollard(ctx, o, o.x, y, t);
      if (o.type === 'lit' && !o.flat) {
        lights.push({ x: o.x, y: y - 11, r: 48, a: 0.95 });
        glows.push({ x: o.x, y: y - 11, r: 12, color: '#36e6ff', a: 1, reflect: true });
      } else if (o.type === 'drop') {
        glows.push({ x: o.x, y: y - 12 * o.h, r: 10, color: '#ff3fb4', a: 0.9 });
      } else if (o.type === 'retract' && o.warn) {
        glows.push({ x: o.x, y, r: 9, color: '#ffb020', a: 0.8 });
      } else if (o.type === 'crash' && W.dark > 0.4) {
        glows.push({ x: o.x, y: y - 13, r: 6, color: '#FF671D', a: 0.6 });
      }
    } else if (kind === 1) {
      const e = o;
      let spr = e.wreck ? e.wreckSprite : e.sprite;
      if (e.type === 'boss' && e.flash > 0 && Math.floor(t * 30) % 2 === 0) spr = SPR.flash.boss;
      const ang = clamp(e.vx * 0.002, -0.3, 0.3);
      drawCar(ctx, spr, e.x, y, e.wreck ? 0.25 * (e.side || 1) : ang);
      if (!e.wreck) {
        const front = y - e.h / 2;
        lights.push({ cone: true, x: e.x, y: front, len: e.type === 'boss' ? 110 : 70, a: 0.7 });
        glows.push({ x: e.x - e.w / 2 + 3, y: front + 1, r: 6, color: '#fff6c0', a: 0.9 });
        glows.push({ x: e.x + e.w / 2 - 3, y: front + 1, r: 6, color: '#fff6c0', a: 0.9 });
        glows.push({ x: e.x, y: y + e.h / 2, r: 10, color: '#ff2340', a: 0.5 });
        if (e.type === 'boss') {
          const hot = e.state === 'telegraph' || e.state === 'charge';
          glows.push({ x: e.x, y: front + 12, r: hot ? 30 : 16, color: '#ff1744', a: hot ? 0.6 + 0.4 * Math.sin(t * 40) : 0.5 });
          glows.push({ x: e.x - 15, y: y, r: 8, color: '#ff1744', a: 0.6 });
          glows.push({ x: e.x + 15, y: y, r: 8, color: '#ff1744', a: 0.6 });
        } else if (e.type !== 'civ') {
          // syndicate light bar
          const on = Math.floor(t * 8 + e.x) % 2;
          glows.push({ x: e.x, y: y - 2, r: 7, color: on ? e.light : '#ffffff', a: 0.8 });
        }
      } else if (e.type !== 'civ') {
        glows.push({ x: e.x, y, r: 10, color: '#ff7a1e', a: 0.3 + Math.random() * 0.3 });
      } else {
        const on = Math.floor(t * 3) % 2;
        if (on) { glows.push({ x: e.x - 5, y: y + 11, r: 5, color: '#ffb020', a: 1 }); glows.push({ x: e.x + 5, y: y + 11, r: 5, color: '#ffb020', a: 1 }); }
      }
    } else if (kind === 2) {
      drawPickup(ctx, o, o.x, y, t, glows);
    } else {
      if (p.dead) {
        drawCar(ctx, SPR.wreck.player, p.x, y, p.angle);
      } else {
        const blink = p.invuln > 0 && g.phase !== 'clear' && Math.floor(t * 16) % 2 === 0;
        drawCar(ctx, SPR.player, p.x, y, p.angle, blink ? 0.35 : 1);
        const front = y - p.h / 2;
        lights.push({ cone: true, x: p.x, y: front, len: 120, a: 1 });
        glows.push({ x: p.x - 4, y: front + 2, r: 7, color: '#fff6c0', a: 1 });
        glows.push({ x: p.x + 4, y: front + 2, r: 7, color: '#fff6c0', a: 1 });
        const brake = p.speed < g.cruise * 0.6;
        glows.push({ x: p.x - 4, y: y + p.h / 2 - 1, r: brake ? 9 : 5, color: '#ff2340', a: brake ? 1 : 0.6 });
        glows.push({ x: p.x + 4, y: y + p.h / 2 - 1, r: brake ? 9 : 5, color: '#ff2340', a: brake ? 1 : 0.6 });
        if (p.boosting) glows.push({ x: p.x, y: y + p.h / 2 + 4, r: 16, color: '#ff3fb4', a: 0.9 });
      }
    }
  }

  // overhead arches
  for (let i = 0; i < g.checkpoints.length; i++) {
    const d = g.checkpoints[i], y = sy(d);
    if (y < -10 || y > PF_H + 40) continue;
    drawArch(ctx, g, d, y, i < g.cpIndex ? 'GO GO GO' : 'CHECKPOINT', '#7dff7a', t, glows);
  }
  { const y = sy(g.finishD); if (y > -10 && y < PF_H + 40) drawArch(ctx, g, g.finishD, y, 'DANGER ZONE', '#ff3048', t, glows); }

  // ---- lighting
  if (W.dark > 0) {
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, PF_W, PF_H);
    lctx.fillStyle = `rgba(${W.darkColor},${W.dark})`;
    lctx.fillRect(0, 0, PF_W, PF_H);
    lctx.globalCompositeOperation = 'destination-out';
    for (const L of lights) {
      if (L.cone) {
        lctx.save();
        lctx.translate(L.x, L.y - L.len * 0.5);
        lctx.scale(0.42, 1);
        const gr = lctx.createRadialGradient(0, L.len * 0.35, 0, 0, 0, L.len * 0.62);
        gr.addColorStop(0, `rgba(0,0,0,${L.a})`);
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        lctx.fillStyle = gr;
        lctx.beginPath(); lctx.arc(0, 0, L.len * 0.62, 0, TAU); lctx.fill();
        lctx.restore();
      } else {
        const gr = lctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, L.r);
        gr.addColorStop(0, `rgba(0,0,0,${L.a})`);
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        lctx.fillStyle = gr;
        lctx.beginPath(); lctx.arc(L.x, L.y, L.r, 0, TAU); lctx.fill();
      }
    }
    ctx.drawImage(lightCanvas, 0, 0);
  }
  if (W.tint) {
    const gr = ctx.createLinearGradient(0, 0, 0, PF_H);
    gr.addColorStop(0, W.tint[0]); gr.addColorStop(1, W.tint[1]);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, PF_W, PF_H);
  }
  if (W.fog) {
    ctx.save();
    for (let i = 0; i < 5; i++) {
      const fx = mod(i * 97 + t * (8 + i * 3), PF_W + 200) - 100;
      const fy = mod(i * 151 + p.d * 0.6, PF_H + 200) - 100;
      ctx.globalAlpha = 0.1;
      const s = glowSprite('#9fb4d0', 110);
      ctx.drawImage(s, fx - 110, fy - 110);
    }
    ctx.restore();
  }

  // particles above lighting (emissive)
  g.particles.draw(ctx, sy);

  // glows
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const G of glows) {
    if (G.y < -30 || G.y > PF_H + 30) continue;
    ctx.globalAlpha = clamp(G.a, 0, 1);
    const s = glowSprite(G.color, G.r);
    ctx.drawImage(s, G.x - G.r, G.y - G.r);
    if (W.wet && G.reflect) {
      ctx.globalAlpha = clamp(G.a, 0, 1) * 0.35;
      ctx.drawImage(s, G.x - G.r * 0.4, G.y, G.r * 0.8, G.r * 3.2);
    }
  }
  ctx.restore();

  // floating texts
  for (const tx of g.texts) {
    const y = sy(tx.d) - tx.t * 34 - 10;
    const a = clamp((tx.life - tx.t) * 3, 0, 1);
    drawText(ctx, tx.text, tx.x, y, { size: tx.size, color: tx.color, align: 'center', shadow: '#000', alpha: a });
  }
}

// ---------------------------------------------------------------- overlays (unlit)
export function renderOverlay(g, ctx, t) {
  const p = g.player;
  // damage + flash
  if (g.redFlash > 0) {
    const gr = ctx.createRadialGradient(PF_W / 2, PF_H / 2, 80, PF_W / 2, PF_H / 2, 260);
    gr.addColorStop(0, 'rgba(255,0,40,0)');
    gr.addColorStop(1, `rgba(255,0,40,${0.55 * g.redFlash})`);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, PF_W, PF_H);
  }
  if (g.flash > 0) { ctx.fillStyle = `rgba(255,250,235,${g.flash * 0.6})`; ctx.fillRect(0, 0, PF_W, PF_H); }

  // timer
  if (g.phase === 'run' || g.phase === 'intro' || (g.phase === 'wreck' && g.phaseBefore === 'run')) {
    const low = g.time < 10;
    const show = !low || Math.floor(t * 4) % 2 === 0;
    drawText(ctx, 'TIME', PF_W / 2, 6, { color: '#ffd23a', align: 'center', shadow: '#000' });
    if (show) drawText(ctx, String(Math.ceil(g.time)).padStart(2, '0'), PF_W / 2, 16, { size: 3, color: low ? '#ff3048' : '#ffffff', align: 'center', shadow: '#2a0640' });
  }

  // boss health
  if (g.boss && g.boss.state !== 'dying') {
    const b = g.boss;
    drawText(ctx, 'DREADNOUGHT', PF_W / 2, 8, { color: '#ff3048', align: 'center', shadow: '#000' });
    const w = 150, x0 = PF_W / 2 - w / 2;
    ctx.fillStyle = '#120826'; ctx.fillRect(x0 - 2, 18, w + 4, 10);
    const seg = w / b.maxHp;
    for (let i = 0; i < b.maxHp; i++) {
      ctx.fillStyle = i < b.hp ? (b.flash > 0 ? '#ffffff' : '#ff1744') : '#3a1020';
      ctx.fillRect(x0 + i * seg + 1, 20, seg - 2, 6);
    }
    const sy = g.pY - (b.d - p.d);
    if (sy > PF_H - 6 && Math.floor(t * 6) % 2) {
      drawText(ctx, '~ BEHIND YOU ~', PF_W / 2, PF_H - 14, { color: '#ff3048', align: 'center', shadow: '#000' });
    }
    if (b.state === 'telegraph') drawText(ctx, 'DROP A POST!', PF_W / 2, 34, { color: Math.floor(t * 10) % 2 ? '#ff3fb4' : '#ffffff', align: 'center', shadow: '#000' });
  }

  // banner
  if (g.banner) {
    const B = g.banner;
    const a = clamp(B.t * 3, 0, 1);
    const blink = B.warn ? Math.floor(t * 6) % 2 === 0 : true;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(10,2,24,0.6)';
    ctx.fillRect(0, 120, PF_W, B.tag ? 80 : 62);
    ctx.fillStyle = B.color; ctx.fillRect(0, 120, PF_W, 1); ctx.fillRect(0, (B.tag ? 199 : 181), PF_W, 1);
    if (blink) {
      const img = chromeText(B.title, 3, B.color === '#ff3048' ? 'fire' : 'chrome');
      ctx.drawImage(img, Math.round(PF_W / 2 - img.width / 2), 128);
    }
    if (B.sub) drawText(ctx, B.sub, PF_W / 2, 162, { size: B.tag ? 2 : 1, color: B.color, align: 'center', shadow: '#000' });
    if (B.tag) drawText(ctx, B.tag, PF_W / 2, 184, { color: '#ffffff', align: 'center', alpha: 0.8 });
    ctx.restore();
  }

  // countdown
  if (g.countdown !== null && g.countdown !== undefined) {
    const label = g.countdown === 'GO' || g.countdown === 0 ? 'GO!' : String(g.countdown);
    const img = chromeText(label, 8, label === 'GO!' ? 'fire' : 'chrome');
    ctx.drawImage(img, Math.round(PF_W / 2 - img.width / 2), 230);
  }

  // low armor warning
  if (!p.dead && p.armor < 25 && (g.phase === 'run' || g.phase === 'boss') && Math.floor(t * 3) % 2) {
    drawText(ctx, 'ARMOR CRITICAL', PF_W / 2, PF_H - 26, { color: '#ff3048', align: 'center', shadow: '#000' });
  }

  // continue
  if (g.phase === 'continue') {
    ctx.fillStyle = 'rgba(8,0,20,0.72)'; ctx.fillRect(0, 0, PF_W, PF_H);
    const img = chromeText('CONTINUE?', 3);
    ctx.drawImage(img, Math.round(PF_W / 2 - img.width / 2), 120);
    const n = Math.max(0, Math.ceil(g.contT));
    const num = chromeText(String(n), 9, 'fire');
    ctx.drawImage(num, Math.round(PF_W / 2 - num.width / 2), 170);
    if (Math.floor(t * 2) % 2) drawText(ctx, say('PRESS ENTER OR INSERT COIN', 'TAP TO CONTINUE'), PF_W / 2, 270, { color: '#ffd23a', align: 'center' });
    drawText(ctx, 'SCORE IS KEPT', PF_W / 2, 290, { color: '#8a7ab0', align: 'center' });
  }

  // world clear tally
  if (g.phase === 'clear' && g.tally) {
    const T = g.tally;
    ctx.fillStyle = 'rgba(8,0,20,0.6)'; ctx.fillRect(0, 70, PF_W, 230);
    ctx.fillStyle = '#7dff7a'; ctx.fillRect(0, 70, PF_W, 1); ctx.fillRect(0, 299, PF_W, 1);
    const img = chromeText('WORLD CLEAR!', 3);
    ctx.drawImage(img, Math.round(PF_W / 2 - img.width / 2), 82);
    for (let i = 0; i < T.shown; i++) {
      const [label, val] = T.rows[i];
      const y = 136 + i * 30;
      drawText(ctx, label, 16, y + 4, { color: '#36e6ff', shadow: '#000' });
      drawText(ctx, String(val), PF_W - 16, y, { size: 2, color: '#ffffff', align: 'right', shadow: '#2a0640' });
    }
    if (T.shown >= T.rows.length && Math.floor(t * 2) % 2) drawText(ctx, 'NEXT: ' + nextName(g), PF_W / 2, 282, { color: '#ffd23a', align: 'center' });
  }
}

import { WORLDS } from './worlds.js';
function nextName(g) {
  const i = g.worldIndex + 1;
  return i >= WORLDS.length ? 'LAP ' + (g.lap + 1) + ' - ' + WORLDS[0].name : WORLDS[i].name;
}
