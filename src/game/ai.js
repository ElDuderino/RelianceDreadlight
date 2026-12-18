// Autopilot for the attract-mode demo.
import { clamp } from '../core/util.js';
import { isSolid } from './bollards.js';

export class AIDriver {
  constructor() { this.tx = null; this.think = 0; this.dropCD = 2; }

  control(g) {
    const p = g.player;
    this.think -= 1 / 60;
    this.dropCD -= 1 / 60;
    const look = 240;
    const cost = (x) => {
      let c = 0;
      for (const b of g.bollards) {
        const dd = b.d - p.d;
        if (dd < 8 || dd > look || !b.alive || b.flat || b.type === 'drop') continue;
        if (Math.abs(x - b.x) < 7 + b.r + 5) {
          const solid = isSolid(b) || b.type === 'retract';
          c += (solid ? 10 : b.type === 'lit' ? 4 : 1.5) * (1.3 - dd / look);
        }
      }
      for (const e of g.enemies) {
        const dd = e.d - p.d;
        if (dd < -10 || dd > look) continue;
        if (Math.abs(x - e.x) < 7 + e.w / 2 + 4) c += 5 * (1.3 - Math.max(0, dd) / look);
      }
      for (const h of g.hazards) {
        const dd = h.d - p.d;
        if (dd < 0 || dd > look || !h.alive) continue;
        if (Math.abs(x - h.x) < 14) c += 3;
      }
      for (const k of g.pickups) {
        const dd = k.d - p.d;
        if (dd > 0 && dd < look && Math.abs(x - k.x) < 10) c -= 1.5;
      }
      c += Math.abs(x - p.x) * 0.004;
      return c;
    };

    if (this.think <= 0 || this.tx === null) {
      this.think = 0.08;
      const d = p.d + 60;
      const c = g.road.center(d), hw = g.road.hw(d);
      let best = p.x, bc = Infinity;
      for (let i = 0; i <= 14; i++) {
        const x = c - hw + 9 + ((hw * 2 - 18) * i) / 14;
        const v = cost(x);
        if (v < bc) { bc = v; best = x; }
      }
      this.tx = best;
      this.bestCost = bc;
      this.hereCost = cost(p.x);
    }

    const steer = clamp((this.tx - p.x) / 14, -1, 1);
    let drop = false;
    if (g.posts > 0 && this.dropCD <= 0) {
      for (const e of g.enemies) {
        if (e.wreck || e.type === 'civ') continue;
        const dd = p.d - e.d;
        if (dd > 20 && dd < 160 && Math.abs(e.x - p.x) < 14 && (e.type !== 'boss' || e.state === 'telegraph' || e.state === 'charge')) {
          drop = true; this.dropCD = 1.5; break;
        }
      }
    }
    return {
      steer,
      up: this.hereCost < 2,
      down: this.hereCost > 6,
      boost: this.bestCost < 0.2 && p.boost > 60 && !g.boss,
      drop,
    };
  }
}
