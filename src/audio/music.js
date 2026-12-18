// Lookahead step sequencer with adaptive layers.
import { SONGS } from './songs.js';
import { PRESETS } from './synth.js';

const PC = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };

function parseNote(s) {
  const m = /^([a-g])(#|b)?(-?\d)$/.exec(s);
  if (!m) throw new Error('bad note ' + s);
  let n = PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  return 12 * (parseInt(m[3], 10) + 1) + n;
}

function parseChord(s) {
  const m = /^([A-G])(#|b)?(m)?$/.exec(s);
  const pc = (PC[m[1].toLowerCase()] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12) % 12;
  return { pc, minor: !!m[3], ivs: [0, m[3] ? 3 : 4, 7] };
}

function compile(src) {
  const song = { ...src };
  song.chordList = src.chords.map(parseChord);
  // melody
  const events = {};
  let step = 0;
  for (const tok of src.melody.trim().split(/\s+/)) {
    const [n, l] = tok.split(':');
    const len = parseInt(l, 10);
    if (n !== 'r') events[step] = { midi: parseNote(n), len };
    step += len;
  }
  song.melodyEvents = events;
  song.melodyLen = step;
  // timeline
  song.barSection = [];
  song.sectionStart = [];
  src.sections.forEach((sec, i) => {
    song.sectionStart[i] = song.barSection.length;
    for (let b = 0; b < sec.bars; b++) song.barSection.push(i);
  });
  song.loopStartBar = song.sectionStart[src.loopFrom || 0];
  song.layerSets = src.sections.map((s) => new Set(s.layers));
  return song;
}

export class Music {
  constructor(synth) {
    this.s = synth;
    this.song = null;
    this.name = null;
    this.timer = null;
    this.intensity = 0.4;
    this.danger = 0;
  }

  play(name, restart = false) {
    if (this.name === name && this.timer && !restart) return;
    this.stop();
    this.name = name;
    if (!this.s.ctx) return;
    this.song = compile(SONGS[name]);
    this.step = 0;
    this.nextTime = this.s.ctx.currentTime + 0.08;
    this.s.delay.delayTime.setValueAtTime((60 / this.song.bpm) * 0.75, this.s.ctx.currentTime);
    this.timer = setInterval(() => this.tick(), 25);
    this.setIntensity(this.intensity);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.name = null;
    this.song = null;
  }

  setIntensity(v) {
    this.intensity = Math.max(0, Math.min(1, v));
    if (!this.s.ctx) return;
    const L = this.s.layers.arp;
    L.g.gain.setTargetAtTime(L.base * (0.35 + 0.65 * this.intensity), this.s.ctx.currentTime, 0.3);
  }

  setDanger(v) { this.danger = Math.max(0, Math.min(1, v)); }

  setMuffle(on) {
    if (!this.s.ctx) return;
    this.s.musicFilter.frequency.setTargetAtTime(on ? 520 : 20000, this.s.ctx.currentTime, 0.12);
  }

  tick() {
    const ctx = this.s.ctx;
    if (!ctx || !this.song) return;
    const sd = 60 / this.song.bpm / 4;
    if (this.nextTime < ctx.currentTime - 0.2) this.nextTime = ctx.currentTime + 0.05;
    while (this.nextTime < ctx.currentTime + 0.14) {
      this.schedule(this.step, this.nextTime, sd);
      this.step++;
      this.nextTime += sd;
    }
  }

  schedule(step, t, sd) {
    const song = this.song;
    const s = this.s;
    const bar = Math.floor(step / 16);
    const s16 = step % 16;
    const total = song.barSection.length;
    const eb = bar < total ? bar : song.loopStartBar + ((bar - total) % (total - song.loopStartBar));
    const secIdx = song.barSection[eb];
    const layers = song.layerSets[secIdx];
    const chord = song.chordList[eb % song.chordList.length];
    const L = s.layers;

    // drums
    const dr = song.drums;
    if (layers.has('drums') || layers.has('kick')) {
      if (dr.kick[s16] === 'x') s.kick(t, 0.95, L.drums.g);
    }
    if (layers.has('drums')) {
      if (dr.snare[s16] === 'x') s.snare(t, 0.8, L.drums.g);
      const hp = this.intensity > 0.6 ? dr.hat16 : dr.hat;
      const h = hp[s16];
      if (h === 'x') s.hat(t, s16 % 4 === 0 ? 0.9 : 0.6, L.drums.g, false);
      else if (h === 'o') s.hat(t, 0.7, L.drums.g, true);
      if (s16 === 0 && song.sectionStart[secIdx] === eb) s.cymbal(t, 0.9, L.drums.g);
      // fill at the end of every 8th bar
      if ((eb + 1) % 8 === 0 && s16 >= 12) s.tom(t, 0.8, L.drums.g, 220 - (s16 - 12) * 35);
    }

    // bass
    if (layers.has('bass')) {
      const ch = song.bass[s16];
      if (ch === 'x' || ch === 'o' || ch === '5') {
        let len = 1;
        while (song.bass[s16 + len] === '-') len++;
        let root = 36 + chord.pc; if (root < 40) root += 12;
        const midi = root + (ch === 'o' ? 12 : ch === '5' ? 7 : 0);
        s.voice(t, midi, len * sd * 0.9, 0.9, PRESETS.bass, L.bass.g, { cutMul: 1 + this.danger * 2.2 });
      }
    }

    // pad
    if (layers.has('pad') && s16 === 0) {
      for (const iv of chord.ivs) {
        const n = 55 + ((chord.pc + iv - 7 + 48) % 12);
        s.voice(t, n, 16 * sd, 0.8, PRESETS.pad, L.pad.g);
      }
      s.voice(t, 48 + chord.pc, 16 * sd, 0.6, PRESETS.pad, L.pad.g);
    }

    // arpeggio
    if (layers.has('arp') && s16 % song.arp.rate === 0) {
      const base = 64 + ((chord.pc - 4 + 12) % 12);
      const tones = [];
      for (let o = 0; o < 2; o++) for (const iv of chord.ivs) tones.push(base + iv + 12 * o);
      let seq = tones;
      if (song.arp.mode === 'updown') seq = tones.concat(tones.slice(1, -1).reverse());
      if (song.arp.mode === 'down') seq = tones.slice().reverse();
      const i = (s16 / song.arp.rate) % seq.length;
      s.voice(t, seq[i], sd * song.arp.rate * 0.85, 0.75, PRESETS.arp, L.arp.g);
    }

    // lead melody (anchored to section start)
    if (layers.has('lead')) {
      const ms = ((eb - song.sectionStart[secIdx]) * 16 + s16) % song.melodyLen;
      const ev = song.melodyEvents[ms];
      if (ev) s.voice(t, ev.midi, ev.len * sd * 0.94, 0.85, PRESETS.lead, L.lead.g);
    }
  }
}
