// Road shape, bollard pattern generation and roadside scenery.
import { RNG, clamp, SIDEWALK } from '../core/util.js';
import { WORLDS } from './worlds.js';
import { makeBollard } from './bollards.js';

const KEY_STEP = 520;

export class Road {
  constructor(rng, hwRange) {
    this.rng = rng;
    this.hwRange = hwRange;
    this.keys = [];
    this.c = 160;
    this.w = hwRange[1];
  }
  _gen() {
    const i = this.keys.length;
    if (i < 3) { this.keys.push({ c: 160, hw: this.hwRange[1] }); return; }
    this.c = clamp(this.c + this.rng.float(-40, 40), 128, 192);
    this.w = clamp(this.w + this.rng.float(-16, 16), this.hwRange[0], this.hwRange[1]);
    // avoid pushing the sidewalk off-screen
    const maxHw = Math.min(this.w, 160 - Math.abs(this.c - 160) - SIDEWALK - 10);
    this.keys.push({ c: this.c, hw: maxHw });
  }
  _k(i) {
    if (i < 0) i = 0;
    while (i >= this.keys.length) this._gen();
    return this.keys[i];
  }
  _t(d) {
    const f = d / KEY_STEP;
    const i = Math.floor(f);
    const t = f - i;
    return [i, (1 - Math.cos(t * Math.PI)) / 2];
  }
  center(d) { const [i, s] = this._t(d); const a = this._k(i), b = this._k(i + 1); return a.c + (b.c - a.c) * s; }
  hw(d) { const [i, s] = this._t(d); const a = this._k(i), b = this._k(i + 1); return a.hw + (b.hw - a.hw) * s; }
}

export class Level {
  constructor(game, worldIndex, lap, seed) {
    this.g = game;
    this.W = WORLDS[worldIndex];
    this.rng = new RNG(seed);
    this.road = new Road(this.rng, this.W.hw);
    this.lap = lap;
    this.D = worldIndex + 5 * (lap - 1);
    this.nextD = this.D === 0 ? 1000 : 700; // clean warm-up stretch after GO
    this.minGap = Math.max(32, 56 - this.D * 3); // wide gaps early, tight on later laps
    this.bossMode = false;
    this.blocks = [];
    this.accents = [];
    this.propNext = [-300, -300];
    this.avoid = [];
  }

  xAt(u, d) { return this.road.center(d) + u * (this.road.hw(d) - 7); }
  uOf(x, d) { return (x - this.road.center(d)) / (this.road.hw(d) - 7); }

  upgrade(type) {
    const extra = this.lap - 1;
    if (extra <= 0) return type;
    if (type === 'deco' && this.rng.chance(0.25 * extra)) return 'pipe';
    if (type === 'pipe' && this.rng.chance(0.2 * extra)) return 'crash';
    return type;
  }

  add(type, x, d) {
    const b = makeBollard(type, x, d);
    this.g.bollards.push(b);
    return b;
  }

  row(d, type, gaps, spacing = 20) {
    const c = this.road.center(d), hw = this.road.hw(d);
    const L = c - hw + 6, R = c + hw - 6;
    const out = [];
    const gx = gaps.map(([u, w]) => [this.xAt(u, d), w]);
    for (let x = L; x <= R + 0.1; x += spacing) {
      if (gx.some(([g, w]) => Math.abs(x - g) < w / 2 + 5)) continue;
      out.push(this.add(this.upgrade(type), x, d));
    }
    return out;
  }

  partial(d, type, u0, u1, spacing = 20) {
    const x0 = this.xAt(u0, d), x1 = this.xAt(u1, d);
    const out = [];
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1) + 0.1; x += spacing) out.push(this.add(this.upgrade(type), x, d));
    return out;
  }

  // lateral distance (px) the player must cover between gap centres -> forward distance needed
  sepFor(dx) { return 55 + Math.abs(dx) * 1.35; }

  generate(upto) {
    const g = this.g;
    while (this.nextD < upto) {
      const d = this.nextD;
      if (!this.bossMode && this.avoid.some((a) => Math.abs(d - a) < 110)) { this.nextD += 40; continue; }
      if (this.quiet) break;
      if (!this.bossMode && d > g.finishD - 260) break;
      let len;
      if (this.bossMode) {
        len = this.bossIslands(d);
        this.nextD = d + len + this.rng.float(120, 180);
      } else {
        // early worlds introduce the hard stuff gradually over the course of the run
        const prog = clamp(d / g.finishD, 0, 1);
        const ramp = this.D < 2 ? Math.min(1, 0.08 + prog * 1.5) : 1;
        const easy = (n, t) => (n === 'scatter' || n === 'gate') && t === 'deco';
        const pool = this.W.patterns.map(([n, t, w]) => {
          if (this.D === 0 && !easy(n, t)) return [n, t, w * ramp * ramp]; // world 1 opens with lone decorative posts
          return [n, t, t === 'crash' || t === 'retract' || n === 'perimeter' || n === 'funnel' ? w * ramp : w];
        });
        const [name, type] = this.rng.weighted(pool);
        len = this[name](d, type);
        const spread = this.D === 0 ? 2.8 - 1.7 * prog : this.D === 1 ? 1.5 - 0.4 * prog : 1;
        const gap = Math.max(95, 240 - 13 * this.D) * spread;
        this.nextD = d + len + gap * this.rng.float(1, 1.6);
      }
    }
    this.genProps(upto + 120);
  }

  // ---- patterns ----
  scatter(d, type) {
    const prog = Math.min(1, d / this.g.finishD);
    const n = this.D === 0 ? 1 + Math.floor(prog * 3) : Math.min(6, 3 + Math.floor(this.D / 2));
    for (let i = 0; i < n; i++) {
      const dd = d + i * 34 + this.rng.float(0, 14);
      this.add(this.upgrade(type), this.xAt(this.rng.float(-0.85, 0.85), dd), dd);
    }
    return n * 34;
  }

  gate(d, type) {
    const u = this.rng.float(-0.7, 0.7);
    const w = this.minGap + this.rng.float(0, 16) + (type === 'crash' ? 6 : 0);
    this.row(d, type, [[u, w]]);
    return 30;
  }

  doubleGate(d, type) {
    const u1 = this.rng.float(-0.7, 0.7);
    const shift = this.rng.float(0.4, 0.9) * (this.rng.chance(0.5) ? 1 : -1);
    const u2 = clamp(u1 + shift, -0.75, 0.75);
    const dx = this.xAt(u2, d) - this.xAt(u1, d);
    const sep = this.sepFor(dx);
    this.row(d, type, [[u1, this.minGap + 8]]);
    this.row(d + sep, type, [[u2, this.minGap + 8]]);
    return sep + 30;
  }

  slalom(d, type) {
    const n = 3 + (this.D > 3 ? 1 : 0);
    let side = this.rng.chance(0.5) ? 1 : -1;
    const dx = 1.1 * (this.road.hw(d) - 7);
    const sep = this.sepFor(dx);
    for (let i = 0; i < n; i++) {
      const dd = d + i * sep;
      if (side < 0) this.partial(dd, type, -1, 0.12); else this.partial(dd, type, -0.12, 1);
      side = -side;
    }
    return (n - 1) * sep + 30;
  }

  median(d, type) {
    const len = this.rng.float(160, 300);
    const u = this.rng.float(-0.25, 0.25);
    for (let dd = 0; dd < len; dd += 22) this.add(this.upgrade(type), this.xAt(u, d + dd), d + dd);
    return len;
  }

  lanes(d, type) {
    const len = this.rng.float(240, 420);
    for (let dd = 0; dd < len; dd += 44) {
      this.add(type, this.xAt(-0.34, d + dd), d + dd);
      this.add(type, this.xAt(0.34, d + dd), d + dd);
    }
    return len;
  }

  chicane(d, type) {
    const flip = this.rng.chance(0.5) ? 1 : -1;
    const dx = 0.9 * (this.road.hw(d) - 7);
    const sep = this.sepFor(dx);
    this.partial(d, type, -1 * flip, 0.25 * flip);
    this.partial(d + sep, type, -0.25 * flip, 1 * flip);
    return sep + 30;
  }

  islands(d, type) {
    const n = this.rng.int(2, 3);
    let dd = d;
    for (let i = 0; i < n; i++) {
      const x = this.xAt(this.rng.float(-0.65, 0.65), dd);
      const shape = this.rng.int(0, 2);
      const pts = shape === 0 ? [[0, 0], [10, 0], [-10, 0]] : shape === 1 ? [[0, 0], [10, 0], [-10, 0], [0, 10], [0, -10]] : [[0, 0], [0, 12], [0, 24]];
      for (const [ox, od] of pts) this.add(this.upgrade(type), x + ox, dd + od);
      dd += this.rng.float(80, 120);
    }
    return dd - d;
  }

  perimeter(d) {
    const u = this.rng.float(-0.6, 0.6);
    const gx = this.xAt(u, d);
    const gaps = [[u, 38]];
    if (this.rng.chance(0.4)) {
      const u2 = u > 0 ? this.rng.float(-0.85, -0.5) : this.rng.float(0.5, 0.85);
      gaps.push([u2, this.minGap + 2]);
    }
    this.row(d, 'crash', gaps);
    this.add('deco', gx - 9, d);
    this.add('deco', gx + 9, d);
    return 30;
  }

  retractRow(d) {
    const period = Math.max(2.1, 3.4 - 0.12 * this.D);
    const phase = this.rng.float(0, period);
    const gaps = this.D < 3 && this.rng.chance(0.6) ? [[this.rng.chance(0.5) ? -0.8 : 0.8, this.minGap]] : [];
    for (const b of this.row(d, 'retract', gaps)) { b.type = 'retract'; b.period = period; b.phase = phase; b.upFrac = 0.5; }
    return 30;
  }

  retractWave(d) {
    const period = Math.max(2.4, 3.6 - 0.1 * this.D);
    const bs = this.row(d, 'retract', []);
    const dir = this.rng.chance(0.5) ? 1 : -1;
    const base = this.rng.float(0, period);
    bs.forEach((b, i) => {
      b.type = 'retract';
      b.period = period;
      b.upFrac = 0.62;
      b.phase = base + dir * i * (period / bs.length) * 0.9;
    });
    return 30;
  }

  funnel(d, type) {
    const c = this.road.center(d), hw = this.road.hw(d) - 7;
    const gapU = clamp((this.minGap / 2 + 6) / hw, 0.15, 0.5);
    const off = this.rng.float(-0.3, 0.3);
    const steps = 6;
    for (let k = 0; k <= steps; k++) {
      const dd = d + k * 13;
      const t = k / steps;
      const uL = -1 + t * (1 + off - gapU);
      const uR = 1 - t * (1 - off - gapU);
      this.add(this.upgrade(type), this.xAt(uL, dd), dd);
      this.add(this.upgrade(type), this.xAt(uR, dd), dd);
    }
    void c;
    return steps * 13 + 20;
  }

  bossIslands(d) {
    const n = this.rng.int(1, 2);
    for (let i = 0; i < n; i++) {
      const u = this.rng.float(-0.75, 0.75);
      this.add('crash', this.xAt(u, d + i * 60), d + i * 60);
    }
    return n * 60;
  }

  // ---- scenery ----
  genProps(upto) {
    const W = this.W;
    const road = this.road;
    for (let side = 0; side < 2; side++) {
      while (this.propNext[side] < upto) {
        const d0 = this.propNext[side];
        const [kind] = this.rng.weighted(W.blocks);
        const len = {
          building: this.rng.float(60, 140), lot: this.rng.float(90, 150), containers: this.rng.float(50, 110),
          water: this.rng.float(80, 220), stands: this.rng.float(180, 280), marble: this.rng.float(90, 150),
          lawn: this.rng.float(110, 200), neon: this.rng.float(60, 130),
        }[kind];
        const d1 = d0 + len;
        let edge = side === 0 ? Infinity : -Infinity;
        for (let k = 0; k <= 4; k++) {
          const dd = d0 + (len * k) / 4;
          const c = road.center(dd), hw = road.hw(dd);
          if (side === 0) edge = Math.min(edge, c - hw - SIDEWALK);
          else edge = Math.max(edge, c + hw + SIDEWALK);
        }
        const verge = 12;
        const x0 = side === 0 ? -20 : edge + verge;
        const x1 = side === 0 ? edge - verge : 340;
        this.blocks.push({
          kind, side, d0, d1, x0, x1, seed: this.rng.int(1, 1e9), color: this.rng.pick(W.blockColors),
          neon: this.rng.pick(W.colors.neon),
        });
        // accents in the verge
        for (let dd = d0 + 12; dd < d1 - 8; dd += this.rng.float(46, 80)) {
          const c = road.center(dd), hw = road.hw(dd);
          const ex = side === 0 ? c - hw - SIDEWALK - verge / 2 - 1 : c + hw + SIDEWALK + verge / 2 + 1;
          this.accents.push({ kind: W.accent, x: ex, d: dd, side, seed: this.rng.int(1, 1e9) });
        }
        this.propNext[side] = d1 + this.rng.float(4, 12);
      }
    }
  }

  cull(belowD) {
    this.blocks = this.blocks.filter((b) => b.d1 > belowD);
    this.accents = this.accents.filter((a) => a.d > belowD - 40);
  }
}
