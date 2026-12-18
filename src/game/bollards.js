// Bollard behaviour and drawing (3/4 view so they read as posts from a top-down camera).
import { BT } from './worlds.js';
import { ellipse } from '../core/util.js';

let uid = 0;

export function makeBollard(type, x, d) {
  return { id: ++uid, type, x, d, r: BT[type].r, alive: true, flat: false, h: 1, phase: 0, period: 3, upFrac: 0.5, warn: false, held: 0 };
}

export function isSolid(b) {
  if (!b.alive || b.flat) return false;
  if (b.type === 'crash' || b.type === 'drop') return b.h > 0.3;
  if (b.type === 'retract') return b.h > 0.45;
  return false;
}

export function updateBollard(b, dt, t) {
  if (b.type === 'retract') {
    const ph = (((t + b.phase) % b.period) + b.period) % b.period / b.period;
    const up = ph < b.upFrac;
    b.warn = !up && ph > 1 - 0.22;
    b.h += ((up ? 1 : 0) - b.h) * Math.min(1, dt * 14);
  } else if (b.type === 'drop') {
    b.h = Math.min(1, b.h + dt * 7);
  }
  if (b.held > 0) b.held -= dt;
}

/** Draw a bollard with its base at (x, y). */
export function drawBollard(ctx, b, x, y, t) {
  const s = BT[b.type];
  const r = s.r;
  x = Math.round(x); y = Math.round(y);

  if (b.flat) {
    // knocked-over removable bollard lying on the road
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(x - 5, y - 2, 13, 5);
    ctx.fillStyle = s.body; ctx.fillRect(x - 6, y - 4, 12, 6);
    ctx.fillStyle = s.light; ctx.fillRect(x - 6, y - 4, 12, 1);
    ctx.fillStyle = s.accent; ctx.fillRect(x - 3, y - 4, 2, 6); ctx.fillRect(x + 2, y - 4, 2, 6);
    ctx.fillStyle = s.dark; ctx.fillRect(x - 7, y - 4, 1, 6);
    return;
  }

  const hf = b.type === 'retract' || b.type === 'drop' ? b.h : 1;
  const hh = Math.round(s.h * hf);

  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ellipse(ctx, x + 2, y + 1, r + 2, r * 0.6);

  if (b.type === 'retract') {
    // in-ground sleeve with warning ring
    const blink = b.warn && Math.floor(t * 10) % 2 === 0;
    ctx.fillStyle = blink ? '#ffb020' : '#2a2d38';
    ellipse(ctx, x, y, r + 1.5, (r + 1.5) * 0.5);
    ctx.fillStyle = '#0c0c14';
    ellipse(ctx, x, y, r - 0.5, (r - 0.5) * 0.5);
  }

  if (hh <= 0) return;

  // body
  ctx.fillStyle = s.body;
  ctx.fillRect(x - r, y - hh, r * 2, hh);
  ellipse(ctx, x, y, r, r * 0.5);
  ctx.fillStyle = s.light;
  ctx.fillRect(x - r + 1, y - hh, 1, hh);
  ctx.fillStyle = s.dark;
  ctx.fillRect(x + r - 2, y - hh, 2, hh);

  switch (b.type) {
    case 'deco':
      ctx.fillStyle = s.dark; ctx.fillRect(x - r - 1, y - 3, r * 2 + 2, 3);
      ctx.fillStyle = s.accent; ctx.fillRect(x - r, y - hh + 3, r * 2, 1); ctx.fillRect(x - r - 1, y - 3, r * 2 + 2, 1);
      break;
    case 'pipe':
      ctx.fillStyle = s.accent; ctx.fillRect(x - r, y - hh + 2, r * 2, 2); ctx.fillRect(x - r, y - 5, r * 2, 2);
      break;
    case 'lit':
      ctx.fillStyle = s.accent; ctx.fillRect(x - r, y - hh + 1, r * 2, 3);
      break;
    case 'crash':
      ctx.fillStyle = s.accent; ctx.fillRect(x - r, y - hh + 2, r * 2, 2);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x - r, y - hh + 5, r * 2, 1);
      ctx.fillStyle = s.accent; ctx.fillRect(x - r, y - hh + 7, r * 2, 2);
      break;
    case 'retract':
      ctx.fillStyle = s.accent; ctx.fillRect(x - r, y - hh + 1, r * 2, 2);
      break;
    case 'drop':
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x - r, y - hh + 3, r * 2, 1);
      break;
  }

  // cap
  ctx.fillStyle = s.cap;
  ellipse(ctx, x, y - hh, r, r * 0.5);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillRect(x - r + 1, y - hh - 1, 2, 1);
  if (b.type === 'deco') {
    ctx.fillStyle = s.accent;
    ellipse(ctx, x, y - hh - 2, 2.2, 2.2);
    ctx.fillStyle = '#fff2c8'; ctx.fillRect(x - 1, y - hh - 3, 1, 1);
  }
  if (b.held > 0) {
    ctx.fillStyle = `rgba(255,255,255,${Math.min(1, b.held * 2)})`;
    ctx.fillRect(x - r, y - hh, r * 2, hh);
  }
}

/** Bollard icon for HUD/guide, drawn at a scale into the target context. */
export function drawBollardIcon(ctx, type, x, y, t = 0, scale = 1) {
  const b = makeBollard(type, 0, 0);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  drawBollard(ctx, b, 0, 0, t);
  ctx.restore();
}
