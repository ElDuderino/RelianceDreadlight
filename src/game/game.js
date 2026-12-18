// One play session: worlds, physics, collisions, scoring and phase flow.
import { clamp, approach, rand, pick } from '../core/util.js';
import { WORLDS, BT } from './worlds.js';
import { Level } from './level.js';
import { makeBollard, isSolid, updateBollard } from './bollards.js';
import { Particles } from './particles.js';
import { makeEnemy, makeBoss, updateEnemy } from './enemies.js';
import { AIDriver } from './ai.js';

const NOCTL = { steer: 0, up: false, down: false, boost: false, drop: false };

function circleRect(cx, cy, r, rx, ry, hw, hh) {
  const nx = clamp(cx, rx - hw, rx + hw);
  const ny = clamp(cy, ry - hh, ry + hh);
  const dx = cx - nx, dy = cy - ny;
  return dx * dx + dy * dy < r * r;
}

function weighted(items) {
  let t = 0; for (const i of items) t += i[1];
  let r = Math.random() * t;
  for (const i of items) { r -= i[1]; if (r <= 0) return i[0]; }
  return items[0][0];
}

export class Game {
  constructor(o) {
    this.sfx = o.sfx;
    this.music = o.music;
    this.demo = !!o.demo;
    this.ai = this.demo || o.autopilot ? new AIDriver() : null;
    this.onEvent = o.onEvent || (() => {});
    this.score = 0;
    this.lives = 3;
    this.lap = o.lap || 1;
    this.posts = 5;
    this.maxPosts = 9;
    this.raiders = 0;
    this.chain = 0;
    this.chainT = 0;
    this.nextLife = 30000;
    this.continues = 0;
    this.particles = new Particles();
    this.t = 0;
    this.distAcc = 0;
    this.dropCD = 0;
    this.lights = [];
    this.startWorld(o.world || 0);
  }

  get D() { return this.worldIndex + 5 * (this.lap - 1); }

  startWorld(i) {
    this.worldIndex = i;
    this.W = WORLDS[i];
    this.finishD = this.W.length;
    this.checkpoints = [0.25, 0.5, 0.75].map((f) => Math.round(this.W.length * f));
    this.level = new Level(this, i, this.lap, (Math.random() * 1e9) | 0);
    this.level.avoid = this.checkpoints.slice();
    this.road = this.level.road;
    this.bollards = [];
    this.enemies = [];
    this.pickups = [];
    this.hazards = [];
    this.skids = [];
    this.texts = [];
    this.particles.clear();
    this.player = {
      x: this.road.center(0), d: 0, vx: 0, speed: 0, w: 14, h: 25, armor: 100, invuln: 0, boost: 100,
      spin: 0, hitCD: 0, angle: 0, dead: false, boosting: false,
    };
    this.time = this.W.startTime;
    this.cpIndex = 0;
    this.maxSpeed = Math.min(430, 250 + 14 * this.D);
    this.cruise = this.maxSpeed * 0.72;
    this.boostSpeed = this.maxSpeed * 1.34;
    this.aware = Math.min(0.8, 0.22 + 0.06 * this.D);
    this.dmgScale = Math.min(1, 0.6 + 0.1 * this.D); // gentler hits in the early worlds
    this.enemyT = 3;
    this.civT = 2;
    this.pickT = 6;
    this.boss = null;
    this.escortWarned = false;
    this.raidersWorld = 0;
    this.tally = null;
    this.pY = 340;
    this.shake = 0;
    this.hitStop = 0;
    this.flash = 0;
    this.redFlash = 0;
    this.countdown = null;
    this.phaseT = 0;
    if (this.demo) {
      this.phase = 'run';
      this.player.speed = this.cruise;
      this.phaseT = 3;
      this.banner = null;
    } else {
      this.phase = 'intro';
      this.banner = {
        title: `WORLD ${i + 1}` + (this.lap > 1 ? `  LAP ${this.lap}` : ''), sub: this.W.name, tag: this.W.tag, t: 3.6, color: '#36e6ff',
      };
      this.music.play(this.W.song);
      this.music.setMuffle(false);
    }
    this.level.generate(this.player.d + 720);
  }

  // ------------------------------------------------------------------ update
  update(dt, input) {
    this.t += dt;
    if (this.banner) { this.banner.t -= dt; if (this.banner.t <= 0) this.banner = null; }
    this.flash = Math.max(0, this.flash - dt * 3);
    this.redFlash = Math.max(0, this.redFlash - dt * 2.5);
    this.shake = Math.max(0, this.shake - dt * 30);
    for (const tx of this.texts) tx.t += dt;
    this.texts = this.texts.filter((x) => x.t < x.life);
    if (this.hitStop > 0) { this.hitStop -= dt; return; }

    const ctl = this.ai
      ? this.ai.control(this)
      : { steer: input.steer(), up: input.down('up'), down: input.down('down'), boost: input.down('boost'), drop: input.pressed('drop') };

    this.phaseT += dt;
    switch (this.phase) {
      case 'intro': this.updateIntro(dt); break;
      case 'run': case 'bossWarn': case 'boss': this.sim(dt, ctl); break;
      case 'wreck': this.sim(dt, NOCTL); if (this.phaseT > 2.6) this.afterWreck(); break;
      case 'continue': this.particles.update(dt); this.updateContinue(dt, input); break;
      case 'clear': this.updateClear(dt, input); break;
      default: break;
    }

    const p = this.player;
    const live = (this.phase === 'run' || this.phase === 'boss' || this.phase === 'bossWarn' || this.phase === 'clear' || this.phase === 'intro') && !p.dead;
    this.sfx.engineUpdate(live, clamp(p.speed / this.maxSpeed, 0, 1.4), p.boosting);
    if (!this.demo) {
      const active = this.enemies.some((e) => !e.wreck && e.type !== 'civ');
      this.music.setIntensity(clamp(p.speed / this.maxSpeed, 0, 1) * 0.6 + (active ? 0.4 : 0));
      this.music.setDanger(p.armor < 35 ? 1 : 0);
      if (p.armor < 25 && !p.dead && (this.phase === 'run' || this.phase === 'boss')) this.sfx.alarm();
    }
  }

  updateIntro(dt) {
    const T = this.phaseT;
    const cd = T < 0.6 ? null : T < 1.4 ? 3 : T < 2.2 ? 2 : T < 3.0 ? 1 : 0;
    if (cd !== this.countdown) {
      this.countdown = cd;
      if (cd !== null) this.sfx.beep(cd === 0);
    }
    if (T >= 3.0) { this.phase = 'run'; this.phaseT = 0; this.countdown = 'GO'; this.goT = 0.8; }
    this.sim(dt, NOCTL, true);
  }

  sim(dt, c, frozen = false) {
    const p = this.player;
    if (this.goT > 0) { this.goT -= dt; if (this.goT <= 0) this.countdown = null; }
    if (this.dropCD > 0) this.dropCD -= dt;
    this.updatePlayer(dt, c, frozen);
    this.level.generate(p.d + 720);
    if (this.phase === 'run' || this.phase === 'boss') this.spawns(dt);
    for (const b of this.bollards) updateBollard(b, dt, this.t);
    for (const e of this.enemies) if (e.alive) updateEnemy(this, e, dt);
    this.enemyBollards();
    if (!p.dead) {
      this.playerBollards();
      this.playerEnemies();
      this.playerPickups();
      this.playerHazards();
    }
    this.particles.update(dt);
    this.cull();
    this.progress(dt);
    const target = this.boss ? 248 : 320 + 40 * clamp(p.speed / this.maxSpeed, 0, 1.2);
    this.pY += (target - this.pY) * Math.min(1, dt * 2);
    if (this.chainT > 0) { this.chainT -= dt; if (this.chainT <= 0) this.chain = 0; }
    if (this.W.confetti && Math.random() < dt * 3) {
      const side = Math.random() < 0.5 ? -1 : 1;
      this.particles.confetti(this.road.center(p.d + 300) + side * (this.road.hw(p.d + 300) + 30), p.d + rand(100, 400), 4);
    }
  }

  updatePlayer(dt, c, frozen) {
    const p = this.player;
    if (p.invuln > 0) p.invuln -= dt;
    if (p.hitCD > 0) p.hitCD -= dt;
    if (p.dead) {
      p.speed = approach(p.speed, 0, 500 * dt);
      p.d += p.speed * dt;
      if (Math.random() < dt * 20) this.particles.smoke(p.x, p.d, 1, true);
      return;
    }
    if (frozen) { p.speed = 0; return; }

    let target = this.cruise;
    if (c.up) target = this.maxSpeed;
    if (c.down) target = 60;
    const boosting = c.boost && p.boost > 1;
    if (boosting) { target = this.boostSpeed; p.boost = Math.max(0, p.boost - 34 * dt); }
    else p.boost = Math.min(100, p.boost + 9 * dt);
    p.boosting = boosting && p.speed > this.maxSpeed * 0.9;
    const acc = p.speed < target ? (boosting ? 380 : c.up ? 210 : 150) : c.down ? 420 : 110;
    p.speed = approach(p.speed, target, acc * dt);

    let steer = c.steer;
    if (p.spin > 0) { p.spin -= dt; steer = steer * 0.25 + Math.sin(this.t * 17) * 0.9; }
    const latMax = 150 + Math.max(0, p.speed) * 0.32;
    p.vx += steer * 1600 * dt;
    p.vx *= Math.exp((steer ? -3 : -10) * dt);
    p.vx = clamp(p.vx, -latMax, latMax);
    p.x += p.vx * dt;
    p.d += p.speed * dt;

    const cx = this.road.center(p.d), hw = this.road.hw(p.d);
    const L = cx - hw + p.w / 2, R = cx + hw - p.w / 2;
    if (p.x < L) { p.x = L; if (p.vx < 0) p.vx = -p.vx * 0.2; this.scrape(-1, dt); }
    else if (p.x > R) { p.x = R; if (p.vx > 0) p.vx = -p.vx * 0.2; this.scrape(1, dt); }

    const ta = p.vx * 0.0018 + (p.spin > 0 ? Math.sin(this.t * 14) * 0.5 : 0);
    p.angle += (ta - p.angle) * Math.min(1, dt * 12);

    if ((Math.abs(steer) > 0.6 && p.speed > this.cruise) || (c.down && p.speed > 150) || p.spin > 0) this.addSkid();
    else this.lastSkid = null;

    if (p.boosting && Math.random() < 0.7) {
      this.particles.add({
        k: 'fire', x: p.x + rand(-4, 4), d: p.d - p.h / 2, vx: rand(-10, 10), vd: p.speed * 0.4, life: 0.28,
        size: rand(2, 4), color: pick(['#ff3fb4', '#36e6ff']), drag: 4,
      });
    }
    if (c.drop) this.dropPost();

    if (p.speed > 0) {
      this.distAcc += p.speed * dt * 0.1;
      if (this.distAcc >= 1) { const n = Math.floor(this.distAcc); this.distAcc -= n; this.addScore(n); }
    }
  }

  scrape(side, dt) {
    const p = this.player;
    p.speed *= Math.exp(-0.9 * dt);
    this.damage(5 * dt, 'scrape');
    this.particles.sparks(p.x + side * p.w / 2, p.d + rand(-9, 9), 1, '#ffd36b', 110, p.speed * 0.5);
    this.sfx.scrape();
  }

  addSkid() {
    const p = this.player;
    const pts = [[p.x - 5, p.d - 9], [p.x + 5, p.d - 9]];
    if (this.lastSkid) {
      for (let i = 0; i < 2; i++) this.skids.push({ x1: this.lastSkid[i][0], d1: this.lastSkid[i][1], x2: pts[i][0], d2: pts[i][1] });
      if (this.skids.length > 500) this.skids.splice(0, this.skids.length - 500);
    }
    this.lastSkid = pts;
    if (p.spin > 0 || p.speed > 150) this.sfx.skid();
  }

  damage(amount, kind) {
    const p = this.player;
    if (p.dead || p.invuln > 0 || this.phase === 'clear') return;
    p.armor -= amount * this.dmgScale;
    if (kind !== 'scrape') this.redFlash = Math.min(1, amount / 30 + 0.25);
    if (p.armor <= 0) { p.armor = 0; this.wreckPlayer('armor'); }
  }

  dropPost() {
    const p = this.player;
    if (this.dropCD > 0) return;
    if (this.posts <= 0) { this.sfx.empty(); this.popText(p.x, p.d + 20, 'NO POSTS', '#ff4f6a'); this.dropCD = 0.3; return; }
    this.dropCD = 0.35;
    this.posts--;
    const b = makeBollard('drop', p.x, p.d - p.h / 2 - 10);
    b.h = 0;
    this.bollards.push(b);
    this.sfx.dropPost();
    this.particles.sparks(b.x, b.d, 12, '#36e6ff', 120);
  }

  // ------------------------------------------------------------------ collisions
  playerBollards() {
    const p = this.player;
    for (const b of this.bollards) {
      if (!b.alive || b.flat || b.type === 'drop') continue;
      if (Math.abs(b.d - p.d) > 24) continue;
      if (b.type === 'retract' && b.h <= 0.45) continue;
      if (!circleRect(b.x, b.d, b.r, p.x, p.d, p.w / 2, p.h / 2)) continue;
      if (isSolid(b)) this.hitSolid(b);
      else this.smash(b, true);
    }
  }

  hitSolid(b) {
    const p = this.player;
    const dx = p.x - b.x, dd = p.d - b.d;
    const penX = p.w / 2 + b.r - Math.abs(dx);
    const penD = p.h / 2 + b.r - Math.abs(dd);
    if (penD <= penX + 3 && dd < 0) {
      const impact = p.speed;
      p.d = b.d - b.r - p.h / 2 - 0.5;
      if (impact > 50) {
        const dmg = 16 + 28 * clamp(impact / this.maxSpeed, 0, 1.35);
        this.damage(dmg, 'crash');
        p.invuln = Math.max(p.invuln, 0.8);
        this.hitStop = 0.07;
        this.shake = 9;
        p.speed = -70;
        p.vx += (dx >= 0 ? 1 : -1) * 110;
        this.particles.sparks(b.x, b.d - b.r, 22, '#ffe08a', 220);
        this.particles.debris(p.x, p.d + p.h / 2, 8, ['#2ee6ff', '#1590b8', '#ffffff', '#ff3fb4'], 90);
        this.sfx.crash();
        b.held = 0.25;
        this.popText(b.x, b.d + 14, 'CRASH-RATED!', '#FF671D', 1);
      } else if (p.speed > 0) p.speed = 0;
    } else if (penD <= penX + 3 && dd > 0) {
      p.d = b.d + b.r + p.h / 2 + 0.5;
      if (p.speed < 0) p.speed = 0;
    } else {
      const s = dx >= 0 ? 1 : -1;
      p.x = b.x + s * (b.r + p.w / 2 + 0.5);
      p.vx = s * Math.max(60, Math.abs(p.vx) * 0.4);
      p.speed *= 0.93;
      if (p.hitCD <= 0) {
        this.damage(4, 'side');
        p.hitCD = 0.3;
        this.particles.sparks(b.x + s * b.r, b.d, 8, '#ffe08a', 140, p.speed * 0.5);
        this.sfx.scrape();
      }
    }
  }

  smash(b, byPlayer) {
    const s = BT[b.type];
    const p = this.player;
    if (b.type === 'pipe') b.flat = true; else b.alive = false;
    const vd = byPlayer ? p.speed * 0.6 : 80;
    if (b.type === 'deco') { this.particles.debris(b.x, b.d, 12, ['#3a2c46', '#c9a25c', '#e8c27a', '#1a1220'], 110, vd); this.sfx.smash(); }
    else if (b.type === 'pipe') { this.particles.debris(b.x, b.d, 6, ['#ffcc2a', '#151515'], 80, vd); this.sfx.knock(); }
    else if (b.type === 'lit') {
      this.particles.debris(b.x, b.d, 10, ['#7ff6ff', '#ffffff', '#d8dbe8'], 120, vd);
      this.particles.sparks(b.x, b.d, 10, '#7ff6ff', 150, vd);
      this.sfx.glass();
    }
    if (byPlayer) {
      p.speed *= s.speedMul;
      this.damage(s.dmg, 'smash');
      this.shake = Math.max(this.shake, 3);
      this.addScore(s.score);
      this.popText(b.x, b.d, (s.score > 0 ? '+' : '') + s.score, s.score > 0 ? '#ffd23a' : '#ff4f6a');
    }
  }

  enemyBollards() {
    for (const e of this.enemies) {
      if (!e.alive || e.wreck) continue;
      for (const b of this.bollards) {
        if (!b.alive || b.flat) continue;
        if (Math.abs(b.d - e.d) > e.h / 2 + 6) continue;
        if (b.type === 'retract' && b.h <= 0.45) continue;
        if (!circleRect(b.x, b.d, b.r, e.x, e.d, e.w / 2, e.h / 2)) continue;
        if (e.type === 'boss') { this.bossHitsBollard(e, b); if (e.state === 'stagger' || e.state === 'dying') break; continue; }
        if (isSolid(b) || e.type === 'civ') { this.enemyStopped(e, b); break; }
        this.smash(b, false);
        e.speed *= 0.9;
      }
    }
  }

  enemyStopped(e, b) {
    e.wreck = true;
    e.wreckT = 0;
    if (e.d < b.d) e.d = b.d - b.r - e.h / 2;
    e.speed = 0;
    e.vx = 0;
    b.held = 0.3;
    const onScreen = Math.abs(e.d - this.player.d) < 460;
    if (e.type === 'civ') {
      this.sfx.bump();
      this.particles.sparks(b.x, b.d, 8, '#ffe08a', 120);
      return;
    }
    this.particles.explosion(e.x, e.d + e.h / 2 - 4, e.type === 'blocker' ? 1.2 : 0.85);
    if (onScreen) { this.sfx.crash(); this.sfx.explosion(false); this.shake = Math.max(this.shake, 5); }
    this.raiders++;
    this.raidersWorld++;
    this.chain = this.chainT > 0 ? Math.min(8, this.chain + 1) : 1;
    this.chainT = 5;
    const pts = 1000 * this.chain;
    this.addScore(pts);
    this.popText(e.x, e.d + 10, 'STOPPED! ' + pts, '#36e6ff', 1);
    if (this.chain > 1) this.popText(e.x, e.d - 4, 'CHAIN x' + this.chain, '#ff3fb4', 2);
    this.sfx.stopped(this.chain);
    if (Math.random() < 0.6) this.spawnPickup(this.posts < 5 ? 'post' : null);
  }

  bossHitsBollard(e, b) {
    if (e.state === 'dying') return;
    if (!isSolid(b)) { this.smash(b, false); return; }
    // only a locked-in charge (or a Drop-Post) can hurt it; otherwise it just scrapes off
    if (e.immune > 0 || (e.state !== 'charge' && b.type !== 'drop')) {
      if (e.hitCD <= 0) { this.particles.sparks(b.x, b.d, 10, '#ffe08a', 160); e.hitCD = 0.3; }
      if (e.d < b.d) e.d = b.d - b.r - e.h / 2 - 1;
      e.speed = Math.min(e.speed, this.player.speed - 120);
      return;
    }
    e.hp--;
    e.immune = 1.3;
    e.state = 'stagger';
    e.t = 0;
    if (e.d < b.d) e.d = b.d - b.r - e.h / 2 - 1;
    e.speed = this.player.speed - 200;
    e.flash = 0.35;
    b.held = 0.6;
    this.hitStop = 0.12;
    this.shake = 13;
    this.flash = 0.5;
    this.particles.explosion(b.x, b.d - 4, 1.1);
    this.particles.sparks(b.x, b.d, 30, '#ffffff', 260);
    this.sfx.crash();
    this.sfx.explosion(false);
    this.popText(b.x, b.d + 16, 'BOLLARD HELD!', '#ffffff', 2);
    this.addScore(2500);
    if (e.hp <= 0) {
      e.state = 'dying';
      e.t = 0;
      this.sfx.explosion(true);
      this.banner = { title: 'DREADNOUGHT', sub: 'STOPPED COLD', t: 2.4, color: '#ffd23a' };
    }
  }

  playerEnemies() {
    const p = this.player;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const dx = p.x - e.x, dd = p.d - e.d;
      const ox = (p.w + e.w) / 2 - Math.abs(dx);
      const od = (p.h + e.h) / 2 - Math.abs(dd);
      if (ox <= 0 || od <= 0) continue;
      this.carHit(e, dx, dd, ox, od);
    }
  }

  carHit(e, dx, dd, ox, od) {
    const p = this.player;
    const massE = e.wreck ? 50 : e.mass;
    const share = massE / (massE + 1);
    if (ox < od) {
      const s = dx >= 0 ? 1 : -1;
      p.x += s * ox * share;
      if (!e.wreck) e.x -= s * ox * (1 - share);
      p.vx = s * (70 + 150 * share);
      if (!e.wreck) e.vx = -s * (80 + 170 * (1 - share));
      if (e.type === 'rammer') e.rammed = true;
    } else if (dd > 0) {
      p.d += od * share;
      if (!e.wreck) {
        e.d -= od * (1 - share);
        p.speed = Math.max(p.speed, e.speed + 30 * share);
        e.speed = p.speed - 90;
      }
      if (e.type === 'tailgater') e.rammed = true;
    } else {
      p.d -= od * share;
      if (e.wreck) p.speed = Math.min(p.speed, -30);
      else {
        e.d += od * (1 - share);
        const es = e.speed;
        p.speed = Math.min(p.speed, es - 30);
        e.speed = es + 40 * (1 - share);
      }
    }
    if (p.hitCD <= 0 && e.hitCD <= 0) {
      p.hitCD = 0.4;
      e.hitCD = 0.4;
      let dmg = e.wreck ? 8 : e.dmgVal;
      if (e.type === 'boss' && e.state === 'charge') dmg *= 1.3;
      this.damage(dmg, 'car');
      this.sfx.bump();
      this.shake = Math.max(this.shake, e.type === 'boss' ? 11 : 4);
      this.particles.sparks((p.x + e.x) / 2, (p.d + e.d) / 2, 10, '#ffe08a', 150, p.speed * 0.5);
      if (e.type === 'civ' && !e.penalized) {
        e.penalized = true;
        this.addScore(-250);
        this.popText(e.x, e.d, 'CIVILIAN -250', '#ff4f6a');
      }
    }
  }

  playerPickups() {
    const p = this.player;
    for (const k of this.pickups) {
      if (!k.alive) continue;
      if (Math.abs(k.x - p.x) > 13 || Math.abs(k.d - p.d) > 18) continue;
      k.alive = false;
      let label = '';
      switch (k.type) {
        case 'post': this.posts = Math.min(this.maxPosts, this.posts + 2); label = '+2 DROP-POSTS'; this.sfx.pickup(); break;
        case 'wrench': p.armor = Math.min(100, p.armor + 30); label = 'ARMOR +30%'; this.sfx.repair(); break;
        case 'time':
          if (this.phase === 'run') { this.time += 5; label = '+5 SEC'; } else { this.addScore(500); label = '+500'; }
          this.sfx.pickup(); break;
        case 'nitro': p.boost = 100; label = 'NITRO FULL'; this.sfx.pickup(); break;
        case 'star': this.addScore(2000); label = '+2000'; this.sfx.pickup(); break;
      }
      this.popText(k.x, k.d, label, '#7dff7a', 1);
      this.particles.sparks(k.x, k.d, 14, '#7dff7a', 120, p.speed * 0.6);
    }
  }

  playerHazards() {
    const p = this.player;
    for (const h of this.hazards) {
      if (!h.alive) continue;
      if (h.type === 'oil') {
        if (!h.used && Math.abs(h.x - p.x) < 13 && Math.abs(h.d - p.d) < 16) {
          h.used = true;
          p.spin = 0.9;
          this.sfx.skid();
          this.popText(p.x, p.d + 16, 'OIL!', '#ffb020');
        }
      } else if (Math.abs(h.x - p.x) < 10 && Math.abs(h.d - p.d) < 15) {
        h.alive = false;
        this.damage(2, 'cone');
        this.addScore(10);
        this.particles.debris(h.x, h.d, 6, ['#ff7a1e', '#ffffff'], 90, p.speed * 0.6);
        this.sfx.knock();
      }
    }
  }

  // ------------------------------------------------------------------ spawning
  clearAt(x, d, rad = 34) {
    return !this.bollards.some((b) => b.alive && Math.abs(b.d - d) < rad && Math.abs(b.x - x) < 22);
  }

  spawns(dt) {
    const p = this.player;
    if (this.phase === 'run' && this.phaseT > (this.D === 0 ? 9 : 4)) {
      this.enemyT -= dt;
      if (this.enemyT <= 0) {
        this.enemyT = rand(0.7, 1.3) * Math.max(2.4, 8.5 - 0.8 * this.D);
        const active = this.enemies.filter((e) => !e.wreck && e.type !== 'civ').length;
        const maxE = Math.min(4, 1 + Math.floor((this.D + 1) / 2));
        if (active < maxE) this.spawnEnemy();
      }
      this.civT -= dt;
      if (this.civT <= 0) {
        this.civT = rand(2.5, 5);
        const civs = this.enemies.filter((e) => e.type === 'civ' && !e.wreck).length;
        if (civs < 3) {
          const lane = Math.floor(rand(0, this.W.lanes));
          const d = p.d + 520;
          const c = this.road.center(d), hw = this.road.hw(d);
          const x = c - hw + (hw * 2 * (lane + 0.5)) / this.W.lanes;
          if (this.clearAt(x, d, 60)) {
            const cruise = rand(110, 170);
            this.enemies.push(makeEnemy('civ', x, d, cruise, { lane, cruise }));
          }
        }
      }
    }
    this.pickT -= dt;
    if (this.pickT <= 0) {
      this.pickT = this.phase === 'boss' ? rand(3, 4.2) : rand(4.5, 7.5);
      this.spawnPickup();
    }
  }

  spawnEnemy() {
    const p = this.player;
    const type = weighted(this.W.enemies);
    const ahead = type === 'dropper' || type === 'blocker' || (type === 'rammer' && Math.random() < 0.4);
    let d = ahead ? p.d + 520 : p.d - 280;
    const c = this.road.center(d), hw = this.road.hw(d);
    let x = c + rand(-0.6, 0.6) * hw;
    for (let i = 0; i < 6 && !this.clearAt(x, d, 60); i++) d += 40;
    const speed = ahead ? p.speed * (type === 'rammer' ? 0.6 : 0.45) : p.speed + 130;
    this.enemies.push(makeEnemy(type, x, d, speed, { offD: rand(-10, 10) }));
  }

  spawnEscort() {
    const p = this.player;
    const type = Math.random() < 0.6 ? 'rammer' : 'tailgater';
    let d = p.d - 300;
    const c = this.road.center(d), hw = this.road.hw(d);
    const x = c + (Math.random() < 0.5 ? -1 : 1) * rand(0.35, 0.65) * hw;
    for (let i = 0; i < 6 && !this.clearAt(x, d, 60); i++) d -= 40;
    this.enemies.push(makeEnemy(type, x, d, p.speed + 130, { offD: rand(-10, 10) }));
    if (!this.escortWarned) {
      this.escortWarned = true;
      this.banner = { title: 'ESCORTS', sub: 'RAIDERS RIDING WITH THE DREADNOUGHT', t: 2, color: '#ff3048', warn: true };
    }
  }

  spawnPickup(force = null) {
    const p = this.player;
    let type = force;
    if (!type) {
      if (this.phase === 'boss') type = weighted([['post', 6], ['wrench', 2.5], ['nitro', 1.5]]);
      else type = weighted([['post', 5], ['wrench', p.armor < 60 ? 3.5 : 1.2], ['time', 2], ['nitro', 1.5], ['star', 1]]);
    }
    let d = p.d + 480;
    let x = this.level.xAt(rand(-0.7, 0.7), d);
    for (let i = 0; i < 8 && !this.clearAt(x, d); i++) d += 30;
    this.pickups.push({ type, x, d, alive: true, t: rand(0, 6) });
  }

  addHazard(type, x, d) {
    this.hazards.push({ type, x, d, alive: true, used: false, rot: rand(0, 6) });
  }

  // ------------------------------------------------------------------ flow
  progress(dt) {
    const p = this.player;
    if (this.phase === 'run') {
      this.time -= dt;
      const sec = Math.ceil(this.time);
      if (this.time <= 10 && sec !== this.lastBeep && this.time > 0) { this.lastBeep = sec; this.sfx.beep(false); }
      if (this.time <= 0) { this.time = 0; this.wreckPlayer('time'); return; }
      if (this.cpIndex < this.checkpoints.length && p.d >= this.checkpoints[this.cpIndex]) {
        this.cpIndex++;
        const add = Math.max(14, this.W.cpTime - (this.lap - 1) * 3);
        this.time += add;
        this.addScore(1000);
        this.banner = { title: 'CHECKPOINT', sub: `+${add} SEC`, t: 2, color: '#7dff7a' };
        this.sfx.checkpoint();
        const cd = this.checkpoints[this.cpIndex - 1];
        for (let i = 0; i < 6; i++) this.particles.confetti(this.road.center(cd) + rand(-60, 60), cd, 6);
      }
      if (p.d >= this.finishD) {
        this.phase = 'bossWarn';
        this.phaseT = 0;
        this.timeAtFinish = this.time;
        this.banner = { title: 'WARNING', sub: 'DREADNOUGHT APPROACHING', t: 3, color: '#ff3048', warn: true };
        this.sfx.siren();
        if (!this.demo) this.music.play('boss');
        for (const e of this.enemies) if (!e.wreck && e.type !== 'civ') e.state = e.type === 'tailgater' ? 'leaveBack' : 'leave';
        this.level.bossMode = true;
        this.level.nextD = Math.max(this.level.nextD, p.d + 450);
      }
    } else if (this.phase === 'bossWarn' && this.phaseT > 2.8) {
      this.phase = 'boss';
      this.phaseT = 0;
      this.boss = makeBoss(this, this.W.bossHp + (this.lap - 1) * 2);
      this.enemies.push(this.boss);
      this.pickT = 1.2;
      this.escortT = 5; // World 5+: raiders ride in with the Dreadnought
    } else if (this.phase === 'boss' && this.D >= 4 && this.boss) {
      this.escortT -= dt;
      if (this.escortT <= 0) {
        this.escortT = rand(6, 9);
        const escorts = this.enemies.filter((e) => !e.wreck && e.type !== 'civ' && e.type !== 'boss').length;
        if (escorts < 2) this.spawnEscort();
      }
    }
  }

  wreckPlayer(reason) {
    const p = this.player;
    if (p.dead) return;
    p.dead = true;
    this.phaseBefore = this.phase;
    this.phase = 'wreck';
    this.phaseT = 0;
    this.lives--;
    this.chain = 0;
    if (reason !== 'time') {
      this.particles.explosion(p.x, p.d, 1.6, p.speed * 0.3);
      this.sfx.explosion(true);
      this.shake = 14;
      this.flash = 1;
    }
    if (!this.demo) this.music.setMuffle(true);
    const left = this.lives > 0 ? `${this.lives} ${this.lives === 1 ? 'CAR' : 'CARS'} LEFT` : 'LAST CAR LOST';
    this.banner = { title: reason === 'time' ? 'TIME UP' : 'WRECKED!', sub: left, t: 2.4, color: '#ff3048' };
  }

  afterWreck() {
    if (this.lives > 0) this.respawn();
    else if (this.demo) { this.phase = 'over'; this.onEvent('demoEnd'); }
    else { this.phase = 'continue'; this.phaseT = 0; this.contT = 9.99; this.lastContSec = null; }
  }

  respawn() {
    const p = this.player;
    p.dead = false;
    p.armor = 100;
    p.invuln = 2.5;
    p.speed = 0;
    p.vx = 0;
    p.spin = 0;
    p.boost = 100;
    p.x = this.road.center(p.d);
    this.bollards = this.bollards.filter((b) => b.d < p.d - 40 || b.d > p.d + 260);
    this.enemies = this.enemies.filter((e) => e.type === 'boss' || Math.abs(e.d - p.d) > 320);
    if (this.boss) { this.boss.d = p.d - 320; this.boss.state = 'enter'; this.boss.speed = 0; }
    this.hazards = this.hazards.filter((h) => Math.abs(h.d - p.d) > 300);
    if (this.time <= 0) this.time = 30;
    this.phase = this.phaseBefore === 'run' || !this.phaseBefore ? 'run' : this.phaseBefore;
    this.phaseT = this.phase === 'run' ? 2 : this.phase === 'bossWarn' ? 0 : 1;
    if (!this.demo) this.music.setMuffle(false);
    this.banner = { title: 'GET READY', t: 1.6, color: '#36e6ff' };
  }

  updateContinue(dt, input) {
    this.contT -= dt;
    const sec = Math.ceil(this.contT);
    if (sec !== this.lastContSec) { this.lastContSec = sec; if (sec > 0) this.sfx.beep(false); }
    if (input.pressed('coin') || input.pressed('start')) {
      this.sfx.coin();
      this.continues++;
      this.lives = 3;
      this.respawn();
      this.onEvent('continue');
    } else if (this.contT <= 0) {
      this.phase = 'over';
      this.sfx.gameOver();
      this.music.stop();
      this.onEvent('gameover', { score: this.score, world: this.worldIndex + 1, lap: this.lap });
    }
  }

  bossDestroyed(e) {
    const p = this.player;
    this.particles.explosion(e.x, e.d, 2.4);
    this.shake = 16;
    this.flash = 1;
    this.sfx.explosion(true);
    this.boss = null;
    this.phase = 'clear';
    this.phaseT = 0;
    p.invuln = 99;
    this.level.quiet = true;
    this.bollards = this.bollards.filter((b) => b.d < p.d + 40);
    for (const x of this.enemies) if (!x.wreck && x.type !== 'civ') x.state = 'leave';
    this.tally = {
      rows: [
        ['DREADNOUGHT STOPPED', 10000 * (this.worldIndex + 1) * this.lap],
        ['TIME BONUS', Math.round(this.timeAtFinish || 0) * 100],
        ['ARMOR BONUS', Math.round(p.armor) * 50],
        ['RAIDERS STOPPED x' + this.raidersWorld, this.raidersWorld * 500],
      ],
      shown: 0,
    };
    if (!this.demo) { this.music.stop(); this.sfx.stageClear(); }
  }

  updateClear(dt, input) {
    const p = this.player;
    const steer = clamp((this.road.center(p.d + 40) - p.x) / 30, -1, 1);
    this.sim(dt, { steer, up: false, down: false, boost: false, drop: false });
    const T = this.tally;
    const want = this.phaseT > 1.2 ? Math.min(T.rows.length, Math.floor((this.phaseT - 1.2) / 0.8) + 1) : 0;
    while (T.shown < want) {
      this.addScore(T.rows[T.shown][1]);
      T.shown++;
      this.sfx.tally();
      this.sfx.select();
    }
    const done = T.shown >= T.rows.length;
    if ((done && this.phaseT > 1.2 + T.rows.length * 0.8 + 2.8) || (done && input && input.pressed('start'))) {
      let i = this.worldIndex + 1;
      if (i >= WORLDS.length) { i = 0; this.lap++; }
      const keep = { posts: this.posts };
      this.startWorld(i);
      this.posts = Math.max(keep.posts, 5);
    }
  }

  // ------------------------------------------------------------------ misc
  addScore(n) {
    this.score = Math.max(0, this.score + n);
    if (!this.demo && this.score >= this.nextLife) {
      this.nextLife += 75000;
      this.lives++;
      this.sfx.extraLife();
      this.popText(this.player.x, this.player.d + 30, '1UP!', '#7dff7a', 2);
    }
  }

  popText(x, d, text, color = '#fff', size = 1) {
    this.texts.push({ x, d, text, color, size, t: 0, life: 1.2 });
  }

  cull() {
    const p = this.player;
    const lo = p.d - 330;
    this.bollards = this.bollards.filter((b) => b.alive && b.d > lo);
    this.enemies = this.enemies.filter((e) => e.alive && (e.type === 'boss' || (e.d > p.d - 440 && e.d < p.d + 900)));
    this.hazards = this.hazards.filter((h) => h.alive && h.d > lo);
    this.pickups = this.pickups.filter((k) => k.alive && k.d > lo);
    if (this.skids.length && this.skids[0].d2 < lo) this.skids = this.skids.filter((s) => s.d2 > lo);
    this.level.cull(lo - 60);
  }
}
