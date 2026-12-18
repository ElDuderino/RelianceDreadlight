// Dreadlight Syndicate vehicles, civilians and the Dreadnought boss.
import { clamp, approach, rand, randi } from '../core/util.js';
import { SPR, CIV_COLORS } from '../core/sprites.js';
import { isSolid } from './bollards.js';

const SPECS = {
  rammer: { w: 14, h: 25, mass: 1, latMax: 190, dmg: 8, light: '#ff3550' },
  tailgater: { w: 14, h: 25, mass: 1, latMax: 150, dmg: 9, light: '#a04dff' },
  dropper: { w: 16, h: 26, mass: 1.4, latMax: 90, dmg: 6, light: '#ff8a1e' },
  blocker: { w: 20, h: 44, mass: 3, latMax: 70, dmg: 10, light: '#ffd23a' },
  civ: { w: 14, h: 25, mass: 0.9, latMax: 80, dmg: 5, light: '#ffffff' },
  boss: { w: 34, h: 64, mass: 8, latMax: 110, dmg: 24, light: '#ff1744' },
};

export function makeEnemy(type, x, d, speed, extra = {}) {
  const s = SPECS[type];
  const e = {
    type, x, d, speed, vx: 0, w: s.w, h: s.h, mass: s.mass, latMax: s.latMax, dmgVal: s.dmg,
    state: 'approach', t: 0, age: 0, desiredX: x, wreck: false, wreckT: 0, alive: true, side: Math.random() < 0.5 ? -1 : 1,
    dodgeMemo: new Map(), hitCD: 0, flash: 0, light: s.light,
    ...extra,
  };
  if (type === 'civ') {
    e.civIdx = randi(0, CIV_COLORS.length - 1);
    e.sprite = SPR.civ[e.civIdx];
    e.wreckSprite = SPR.wreck.civ[e.civIdx];
  } else {
    e.sprite = SPR[type];
    e.wreckSprite = SPR.wreck[type];
  }
  return e;
}

/** Look ahead for blocking bollards and decide (once per bollard) whether to dodge. */
function avoid(g, e, look, aware) {
  let best = null;
  const front = e.d + e.h / 2;
  for (const b of g.bollards) {
    if (b.d < front || b.d > front + look) continue;
    const blocking = e.type === 'civ' ? b.alive && !b.flat && (b.type !== 'retract' || b.h > 0.3) : isSolid(b) || b.type === 'retract';
    if (!blocking) continue;
    if (Math.abs(b.x - e.x) > e.w / 2 + b.r + 3) continue;
    if (!best || b.d < best.d) best = b;
  }
  if (!best) return null;
  let dodge = e.dodgeMemo.get(best.id);
  if (dodge === undefined) { dodge = Math.random() < aware; e.dodgeMemo.set(best.id, dodge); }
  if (!dodge) return null;
  const c = g.road.center(best.d), hw = g.road.hw(best.d);
  const left = best.x - (e.w / 2 + best.r + 6);
  const right = best.x + (e.w / 2 + best.r + 6);
  const lOk = left > c - hw + e.w / 2, rOk = right < c + hw - e.w / 2;
  if (lOk && (!rOk || Math.abs(left - e.x) < Math.abs(right - e.x))) return left;
  if (rOk) return right;
  return null;
}

export function updateEnemy(g, e, dt) {
  const p = g.player;
  e.age += dt; e.t += dt;
  if (e.hitCD > 0) e.hitCD -= dt;
  if (e.flash > 0) e.flash -= dt;

  if (e.wreck) {
    e.wreckT += dt;
    e.speed = approach(e.speed, 0, 500 * dt);
    e.d += e.speed * dt;
    e.vx *= Math.exp(-6 * dt);
    e.x += e.vx * dt;
    if (Math.random() < dt * 12) g.particles.smoke(e.x + rand(-4, 4), e.d + rand(-6, 6), 1, true);
    return;
  }

  const ps = Math.max(p.speed, 60);
  const aware = g.aware;
  let target = e.speed;

  switch (e.type) {
    case 'rammer': {
      if (e.state === 'approach') {
        target = ps + clamp((p.d + e.offD - e.d) * 2.2, -160, 170);
        e.desiredX = p.x + e.side * 34;
        if (Math.abs(e.d - p.d) < 34 && e.age > 1.2) { e.state = 'ram'; e.t = 0; g.sfx.horn(); }
      } else if (e.state === 'ram') {
        target = ps + clamp((p.d - e.d) * 2.5, -80, 80);
        e.desiredX = p.x;
        e.latMax = 210;
        if (e.t > 1.0 || e.rammed) { e.state = 'recover'; e.t = 0; e.rammed = false; e.side = e.x < p.x ? -1 : 1; }
      } else if (e.state === 'recover') {
        target = ps - 30;
        e.desiredX = p.x + e.side * 60;
        e.latMax = 160;
        if (e.t > 1.3) { e.state = 'approach'; e.t = 0; e.offD = rand(-10, 10); }
      }
      if (e.age > 18 && e.state !== 'leave') e.state = 'leave';
      if (e.state === 'leave') { target = ps + 180; }
      break;
    }
    case 'tailgater': {
      if (e.state === 'approach') {
        target = ps + clamp((p.d - 52 - e.d) * 2.4, -150, 190);
        e.desiredX = p.x;
        if (p.d - e.d < 70 && p.d - e.d > 30 && Math.abs(p.x - e.x) < 14 && e.t > 0.8) { e.state = 'lunge'; e.t = 0; g.sfx.horn(); }
      } else if (e.state === 'lunge') {
        target = ps + 170;
        if (e.t > 0.7 || e.rammed) { e.state = 'back'; e.t = 0; e.rammed = false; }
      } else if (e.state === 'back') {
        target = ps - 90;
        e.desiredX = p.x;
        if (e.t > 1.0) { e.state = 'approach'; e.t = 0; }
      }
      if (e.age > 20) e.state = 'leaveBack';
      if (e.state === 'leaveBack') target = ps - 160;
      break;
    }
    case 'dropper': {
      if (e.state !== 'leave') {
        target = ps + clamp((p.d + 185 - e.d) * 1.5, -170, 150);
        const c = g.road.center(e.d), hw = g.road.hw(e.d);
        e.desiredX = c + Math.sin(e.age * 0.9 + e.side) * hw * 0.6;
        e.dropT = (e.dropT ?? 1.2) - dt;
        if (e.dropT <= 0 && e.d > p.d + 70 && e.d < p.d + 330) {
          e.dropT = rand(1.3, 2.2);
          g.addHazard(Math.random() < 0.6 ? 'oil' : 'cone', e.x, e.d - e.h / 2 - 6);
        }
        if (e.age > 16) e.state = 'leave';
      } else target = ps + 160;
      break;
    }
    case 'blocker': {
      if (e.state !== 'leave') {
        target = ps + clamp((p.d + 110 - e.d) * 1.4, -140, 120);
        e.desiredX = p.x;
        if (e.age > 14) e.state = 'leave';
      } else target = ps + 140;
      break;
    }
    case 'civ': {
      target = e.cruise;
      const c = g.road.center(e.d), hw = g.road.hw(e.d);
      const lanes = g.W.lanes;
      const laneX = (i) => c - hw + (hw * 2 * (i + 0.5)) / lanes;
      e.desiredX = laneX(e.lane);
      // look for blocked lane
      e.think = (e.think ?? 0) - dt;
      if (e.think <= 0) {
        e.think = 0.25;
        const blocked = (i) => g.bollards.some((b) => b.alive && !b.flat && b.d > e.d && b.d < e.d + 130 && Math.abs(b.x - laneX(i)) < 12 + b.r);
        if (blocked(e.lane)) {
          const opts = [];
          for (let i = 0; i < lanes; i++) if (!blocked(i)) opts.push(i);
          if (opts.length) e.lane = opts.sort((a, b) => Math.abs(a - e.lane) - Math.abs(b - e.lane))[0];
          else e.braking = true;
        } else e.braking = false;
      }
      if (e.braking) target = 40;
      break;
    }
    case 'boss':
      return updateBoss(g, e, dt);
  }

  // obstacle avoidance overrides desire
  if (e.type !== 'civ') {
    const ax = avoid(g, e, 60 + Math.max(0, e.speed - p.speed) * 0.5 + 30, aware);
    if (ax !== null) e.desiredX = ax;
  } else {
    const ax = avoid(g, e, 70, 0.9);
    if (ax !== null) e.desiredX = ax;
  }

  e.speed = approach(e.speed, target, 340 * dt);
  steer(g, e, dt);
}

function steer(g, e, dt) {
  const want = clamp((e.desiredX - e.x) * 3.2, -e.latMax, e.latMax);
  e.vx = approach(e.vx, want, 900 * dt);
  e.x += e.vx * dt;
  e.d += e.speed * dt;
  const c = g.road.center(e.d), hw = g.road.hw(e.d);
  const L = c - hw + e.w / 2, R = c + hw - e.w / 2;
  if (e.x < L) { e.x = L; e.vx = Math.abs(e.vx) * 0.3; }
  if (e.x > R) { e.x = R; e.vx = -Math.abs(e.vx) * 0.3; }
}

// ---------------- boss ----------------
export function makeBoss(g, hp) {
  const p = g.player;
  const e = makeEnemy('boss', p.x, p.d - 330, p.speed + 80, { hp, maxHp: hp, state: 'enter' });
  return e;
}

function updateBoss(g, e, dt) {
  const p = g.player;
  const ps = Math.max(p.speed, 80);
  let target = e.speed;
  e.immune = Math.max(0, (e.immune || 0) - dt);

  switch (e.state) {
    case 'enter':
      target = ps + 90;
      e.desiredX = p.x;
      if (e.d > p.d - 140) { e.state = 'follow'; e.t = 0; e.nextCharge = rand(2.2, 3.4); }
      break;
    case 'follow':
      target = ps + (p.d - 112 - e.d) * 2.4;
      e.desiredX = p.x;
      e.latMax = 75;
      if (e.t > e.nextCharge && e.d > p.d - 150) {
        e.state = 'telegraph'; e.t = 0; g.sfx.horn();
      }
      break;
    case 'telegraph':
      target = ps + (p.d - 118 - e.d) * 2.4;
      // a follow-up charge (World 4+) gives a shorter warning
      if (e.t < (e.quick ? 0.35 : 0.55)) e.desiredX = p.x; // tracks, then locks
      else if (e.lockX === undefined) e.lockX = p.x;
      if (e.lockX !== undefined) e.desiredX = e.lockX;
      e.latMax = 120;
      if (e.t > (e.quick ? 0.7 : 1.0)) { e.state = 'charge'; e.t = 0; e.lockX = e.lockX ?? p.x; g.sfx.siren(); }
      break;
    case 'charge':
      target = ps + 300;
      e.desiredX = e.lockX;
      e.latMax = 30;
      if (e.d > p.d + 90 || e.t > 1.8) { e.state = 'recover'; e.t = 0; e.lockX = undefined; }
      break;
    case 'recover':
      target = ps - 150;
      e.desiredX = p.x + (e.x < p.x ? -50 : 50);
      e.latMax = 110;
      if (e.d < p.d - 105) {
        e.t = 0;
        // From World 4 the Dreadnought may come straight back for a second, faster charge.
        const doubleChance = g.D < 3 ? 0 : g.D === 3 ? 0.5 : 0.75;
        if (!e.quick && Math.random() < doubleChance) {
          e.quick = true; e.state = 'telegraph'; g.sfx.horn();
          g.popText(e.x, e.d + 40, 'DOUBLE CHARGE!', '#ff3048', 1.2);
        } else { e.quick = false; e.state = 'follow'; e.nextCharge = rand(Math.max(1.4, 3 - g.D * 0.2), 3.6); }
      }
      break;
    case 'stagger':
      target = ps - 150;
      e.desiredX = e.x;
      if (e.t > 0.8 && e.d < p.d - 100) { e.state = 'follow'; e.t = 0; e.quick = false; e.nextCharge = rand(1.6, 3); }
      break;
    case 'dying':
      target = approach(e.speed, 0, 200 * dt);
      if (Math.random() < dt * 14) {
        g.particles.explosion(e.x + rand(-16, 16), e.d + rand(-28, 28), 0.7);
        g.sfx.explosion(false);
      }
      if (e.t > 2.2) { e.alive = false; g.bossDestroyed(e); }
      break;
  }
  // Outside a charge the Dreadnought is a careful driver: it steers around anything crash-rated.
  if (e.state !== 'charge' && e.state !== 'dying') {
    const ax = avoid(g, e, 130, 1);
    if (ax !== null) { e.desiredX = ax; e.latMax = 130; }
  }
  e.speed = approach(e.speed, target, (e.state === 'charge' ? 700 : 360) * dt);
  steer(g, e, dt);
}
