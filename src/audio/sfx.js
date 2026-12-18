// Synthesized sound effects. Nothing is sampled.
import { PRESETS } from './synth.js';

export class SFX {
  constructor(synth) {
    this.s = synth;
    this.last = {};
    this.engine = null;
  }

  get ctx() { return this.s.ctx; }
  ok(name, gap = 0) {
    if (!this.ctx) return false;
    const now = performance.now();
    if (gap && this.last[name] && now - this.last[name] < gap * 1000) return false;
    this.last[name] = now;
    return true;
  }

  tone(f0, f1, dur, type = 'square', vol = 0.2, delay = 0, opts = {}) {
    const ctx = this.ctx; const t = ctx.currentTime + delay;
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + (opts.attack || 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = o;
    if (opts.lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = opts.lp; o.connect(f); node = f; }
    node.connect(g); g.connect(this.s.sfxBus);
    if (opts.rev) g.connect(this.s.sfxRev);
    o.start(t); o.stop(t + dur + 0.05);
  }

  noise(dur, type, freq, vol, delay = 0, opts = {}) {
    const ctx = this.ctx; const t = ctx.currentTime + delay;
    const n = this.s.noiseSrc(t, dur);
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = opts.q || 0.8;
    if (opts.sweep) f.frequency.exponentialRampToValueAtTime(opts.sweep, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(f); f.connect(g); g.connect(this.s.sfxBus);
    if (opts.rev) g.connect(this.s.sfxRev);
  }

  notes(list, preset = PRESETS.pluck, vel = 0.8) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + 0.02;
    for (const [midi, at, len] of list) this.s.voice(t0 + at, midi, len, vel, preset, this.s.sfxBus);
  }

  powerOn() { if (!this.ok('pw')) return; this.tone(60, 900, 0.5, 'sawtooth', 0.12, 0, { lp: 1800 }); this.noise(0.4, 'highpass', 3000, 0.08); }
  coin() { if (!this.ok('coin')) return; this.tone(988, 988, 0.08, 'square', 0.18); this.tone(1319, 1319, 0.4, 'square', 0.18, 0.08); }
  start() { if (!this.ok('start')) return; this.notes([[69, 0, 0.1], [73, 0.08, 0.1], [76, 0.16, 0.1], [81, 0.24, 0.4]]); }
  beep(high) { if (!this.ok('beep' + high, 0.05)) return; this.tone(high ? 1320 : 660, high ? 1320 : 660, high ? 0.5 : 0.14, 'square', 0.16); }
  select() { if (!this.ok('sel', 0.04)) return; this.tone(1200, 1500, 0.05, 'square', 0.12); }

  smash() {
    if (!this.ok('smash', 0.04)) return;
    this.noise(0.18, 'bandpass', 2600, 0.45, 0, { q: 1.2 });
    this.tone(700, 180, 0.12, 'triangle', 0.18);
    this.tone(2400, 2300, 0.15, 'sine', 0.06, 0.03);
    this.tone(3150, 3000, 0.2, 'sine', 0.05, 0.06);
  }
  knock() {
    if (!this.ok('knock', 0.05)) return;
    this.noise(0.14, 'lowpass', 1400, 0.4);
    this.tone(320, 110, 0.14, 'square', 0.14, 0, { lp: 1200 });
  }
  glass() {
    if (!this.ok('glass', 0.05)) return;
    this.noise(0.3, 'highpass', 5000, 0.25);
    for (let i = 0; i < 4; i++) this.tone(2800 + i * 600, 2600 + i * 500, 0.12, 'sine', 0.05, i * 0.03);
  }
  clang(vol = 1) {
    for (const [f, v] of [[523, 0.12], [1347, 0.08], [2113, 0.06], [3301, 0.03]]) this.tone(f, f * 0.98, 0.7, 'sine', v * vol, 0, { rev: true });
  }
  crash() {
    if (!this.ok('crash', 0.08)) return;
    this.noise(0.45, 'lowpass', 1100, 0.7, 0, { sweep: 200 });
    this.tone(130, 38, 0.38, 'sine', 0.9);
    this.clang(1);
  }
  bump() { if (!this.ok('bump', 0.12)) return; this.noise(0.12, 'lowpass', 800, 0.4); this.tone(110, 60, 0.12, 'sine', 0.5); }
  explosion(big = false) {
    if (!this.ok('boom' + big, 0.06)) return;
    const d = big ? 1.8 : 0.9;
    this.noise(d, 'lowpass', 2200, big ? 0.9 : 0.6, 0, { sweep: 90, rev: true });
    this.tone(90, 28, d * 0.7, 'sine', big ? 0.9 : 0.6);
    if (big) this.noise(0.6, 'bandpass', 900, 0.5, 0.25, { sweep: 120 });
  }
  scrape() { if (!this.ok('scrape', 0.07)) return; this.noise(0.09, 'bandpass', 3800, 0.16, 0, { q: 3 }); }
  skid() { if (!this.ok('skid', 0.5)) return; this.noise(0.45, 'bandpass', 1300, 0.18, 0, { q: 9, sweep: 900 }); }
  dropPost() {
    if (!this.ok('drop', 0.05)) return;
    this.tone(180, 1100, 0.14, 'square', 0.12, 0, { lp: 3000 });
    this.tone(95, 45, 0.16, 'sine', 0.6, 0.12);
    this.noise(0.08, 'bandpass', 1800, 0.25, 0.12);
  }
  empty() { if (!this.ok('empty', 0.2)) return; this.tone(180, 140, 0.12, 'square', 0.1); }
  pickup() { if (!this.ok('pick', 0.05)) return; [880, 1109, 1319, 1760].forEach((f, i) => this.tone(f, f, 0.08, 'square', 0.12, i * 0.045)); }
  repair() { if (!this.ok('rep', 0.05)) return; [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, f, 0.09, 'triangle', 0.2, i * 0.05)); }
  checkpoint() {
    if (!this.ok('cp', 0.3)) return;
    this.notes([[84, 0, 0.12], [88, 0.1, 0.12], [91, 0.2, 0.12], [96, 0.3, 0.5]], PRESETS.pluck, 0.9);
  }
  stopped(chain = 1) {
    if (!this.ok('stopped', 0.05)) return;
    const b = 72 + Math.min(chain, 8) * 2;
    this.notes([[b, 0, 0.08], [b + 7, 0.07, 0.08], [b + 12, 0.14, 0.2]], PRESETS.pluck, 0.7);
  }
  horn() { if (!this.ok('horn', 0.6)) return; this.tone(196, 196, 0.6, 'sawtooth', 0.12, 0, { lp: 1400 }); this.tone(247, 247, 0.6, 'sawtooth', 0.12, 0, { lp: 1400 }); }
  siren() { if (!this.ok('siren', 2)) return; for (let i = 0; i < 4; i++) { this.tone(560, 920, 0.3, 'square', 0.1, i * 0.6, { lp: 2400 }); this.tone(920, 560, 0.3, 'square', 0.1, i * 0.6 + 0.3, { lp: 2400 }); } }
  alarm() { if (!this.ok('alarm', 0.9)) return; this.tone(1800, 1800, 0.07, 'square', 0.08); this.tone(1800, 1800, 0.07, 'square', 0.08, 0.12); }
  tally() { if (!this.ok('tally', 0.03)) return; this.tone(1760, 1760, 0.04, 'square', 0.1); }
  extraLife() { if (!this.ok('1up')) return; this.notes([[76, 0, 0.1], [79, 0.1, 0.1], [88, 0.2, 0.1], [84, 0.3, 0.1], [86, 0.4, 0.1], [91, 0.5, 0.4]]); }
  stageClear() { this.notes([[72, 0, 0.15], [76, 0.15, 0.15], [79, 0.3, 0.15], [84, 0.45, 0.3], [83, 0.75, 0.15], [84, 0.9, 0.7]], PRESETS.lead, 0.9); }
  gameOver() { this.notes([[69, 0, 0.35], [68, 0.4, 0.35], [67, 0.8, 0.35], [66, 1.2, 1.2]], PRESETS.lead, 0.9); }
  highScore() { this.notes([[72, 0, 0.12], [76, 0.12, 0.12], [79, 0.24, 0.12], [84, 0.36, 0.12], [88, 0.48, 0.12], [91, 0.6, 0.12], [96, 0.72, 0.6]]); }

  // Continuous engine drone, pitch tied to speed.
  engineUpdate(active, speedFrac, boosting) {
    const ctx = this.ctx;
    if (!ctx) return;
    if (!this.engine) {
      const o1 = ctx.createOscillator(); o1.type = 'sawtooth';
      const o2 = ctx.createOscillator(); o2.type = 'square';
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500; lp.Q.value = 4;
      const g = ctx.createGain(); g.gain.value = 0;
      const ng = ctx.createGain(); ng.gain.value = 0;
      const nsrc = ctx.createBufferSource(); nsrc.buffer = this.s.noise; nsrc.loop = true;
      const nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 2500;
      nsrc.connect(nf); nf.connect(ng); ng.connect(this.s.sfxBus);
      o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(this.s.sfxBus);
      o1.start(); o2.start(); nsrc.start();
      this.engine = { o1, o2, lp, g, ng };
    }
    const e = this.engine, t = ctx.currentTime;
    const f = 34 + speedFrac * 70 + (boosting ? 18 : 0);
    e.o1.frequency.setTargetAtTime(f, t, 0.05);
    e.o2.frequency.setTargetAtTime(f * 1.007 * 2, t, 0.05);
    e.lp.frequency.setTargetAtTime(300 + speedFrac * 900 + (boosting ? 600 : 0), t, 0.05);
    e.g.gain.setTargetAtTime(active ? 0.06 : 0, t, 0.08);
    e.ng.gain.setTargetAtTime(active && boosting ? 0.05 : 0, t, 0.08);
  }
}

// A drop-in that ignores all calls (for the attract-mode demo).
export const SILENT = new Proxy({}, { get: () => () => {} });
