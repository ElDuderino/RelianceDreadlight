// World-space particle system: sparks, debris, smoke, fire, confetti.
import { rand, pick, TAU, glowSprite } from '../core/util.js';

export class Particles {
  constructor() { this.list = []; }
  clear() { this.list.length = 0; }

  add(p) {
    if (this.list.length > 900) this.list.shift();
    p.age = 0;
    p.drag = p.drag ?? 2;
    this.list.push(p);
  }

  sparks(x, d, n = 10, color = '#ffd36b', speed = 160, baseVd = 0) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), s = rand(0.3, 1) * speed;
      this.add({ k: 'spark', x, d, vx: Math.cos(a) * s, vd: Math.sin(a) * s + baseVd, life: rand(0.2, 0.5), color, drag: 3 });
    }
  }

  debris(x, d, n, colors, speed = 120, baseVd = 0) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), s = rand(0.3, 1) * speed;
      this.add({
        k: 'debris', x, d, vx: Math.cos(a) * s, vd: Math.sin(a) * s + baseVd, life: rand(0.6, 1.2),
        color: pick(colors), size: rand(1, 3) | 0, rot: rand(0, TAU), vr: rand(-12, 12), drag: 3.5,
      });
    }
  }

  smoke(x, d, n = 1, dark = true, baseVd = 0) {
    for (let i = 0; i < n; i++) {
      this.add({
        k: 'smoke', x: x + rand(-3, 3), d: d + rand(-3, 3), vx: rand(-12, 12), vd: rand(10, 30) + baseVd,
        life: rand(0.8, 1.6), size: rand(3, 6), grow: rand(6, 12), color: dark ? '40,30,45' : '180,180,200', drag: 1,
      });
    }
  }

  explosion(x, d, scale = 1, baseVd = 0) {
    this.add({ k: 'flash', x, d, vx: 0, vd: baseVd, life: 0.25, size: 26 * scale });
    for (let i = 0; i < 18 * scale; i++) {
      const a = rand(0, TAU), s = rand(20, 110) * scale;
      this.add({
        k: 'fire', x, d, vx: Math.cos(a) * s, vd: Math.sin(a) * s + baseVd, life: rand(0.3, 0.8),
        size: rand(3, 7) * scale, color: pick(['#fff6a0', '#ffb020', '#ff5a1e', '#ff2a5a']), drag: 3,
      });
    }
    this.sparks(x, d, 14 * scale, '#ffe08a', 220 * scale, baseVd);
    this.smoke(x, d, 6 * scale, true, baseVd * 0.5);
  }

  confetti(x, d, n = 12) {
    for (let i = 0; i < n; i++) {
      this.add({
        k: 'confetti', x, d, vx: rand(-60, 60), vd: rand(-20, 80), life: rand(1, 2),
        color: pick(['#ff4fa0', '#36e6ff', '#ffd23a', '#7dff7a', '#ffffff']), rot: rand(0, TAU), vr: rand(-10, 10), drag: 1.5,
      });
    }
  }

  update(dt) {
    const L = this.list;
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i];
      p.age += dt;
      if (p.age >= p.life) { L.splice(i, 1); continue; }
      const f = Math.exp(-p.drag * dt);
      p.vx *= f; p.vd *= f;
      p.x += p.vx * dt; p.d += p.vd * dt;
      if (p.vr) p.rot += p.vr * dt;
      if (p.grow) p.size += p.grow * dt;
    }
  }

  draw(ctx, sy) {
    // normal-blend pass
    for (const p of this.list) {
      const y = sy(p.d);
      if (y < -30 || y > 470) continue;
      const k = 1 - p.age / p.life;
      if (p.k === 'smoke') {
        ctx.fillStyle = `rgba(${p.color},${0.45 * k})`;
        ctx.beginPath(); ctx.arc(p.x, y, p.size, 0, TAU); ctx.fill();
      } else if (p.k === 'debris' || p.k === 'confetti') {
        ctx.save(); ctx.translate(p.x, y); ctx.rotate(p.rot);
        ctx.globalAlpha = Math.min(1, k * 2);
        ctx.fillStyle = p.color;
        const s = p.k === 'confetti' ? 2 : p.size;
        ctx.fillRect(-s / 2, -s / 2, s, p.k === 'confetti' ? 1 : s);
        ctx.restore();
      }
    }
    // additive pass
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.list) {
      const y = sy(p.d);
      if (y < -40 || y > 480) continue;
      const k = 1 - p.age / p.life;
      if (p.k === 'spark') {
        ctx.strokeStyle = p.color;
        ctx.globalAlpha = k;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(p.x, y); ctx.lineTo(p.x - p.vx * 0.03, y + p.vd * 0.03); ctx.stroke();
      } else if (p.k === 'fire') {
        ctx.globalAlpha = k;
        const s = glowSprite(p.color, p.size * (0.6 + k));
        ctx.drawImage(s, p.x - s.width / 2, y - s.height / 2);
      } else if (p.k === 'flash') {
        ctx.globalAlpha = k;
        const s = glowSprite('#fff2d0', p.size * (1.5 - k * 0.5));
        ctx.drawImage(s, p.x - s.width / 2, y - s.height / 2);
      }
    }
    ctx.restore();
  }
}
