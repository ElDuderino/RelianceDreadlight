// Original compositions for CRASH RATED. All notes written for this game.
// Melody tokens: note:len (len in 16th steps), r:len = rest.
// Bass chars: x root, o octave, 5 fifth, - hold, . rest.
// Drums: x hit, o open hat.

const INTRO = (layers) => ({ bars: 4, layers });

export const SONGS = {
  title: {
    bpm: 108,
    chords: ['Am', 'F', 'G', 'Em', 'Am', 'F', 'G', 'E'],
    bass: 'x---x---x---x-o-',
    arp: { rate: 1, mode: 'updown' },
    drums: { kick: 'x.......x.......', snare: '....x.......x...', hat: '..x...x...x...x.', hat16: 'x.x.x.x.x.x.x.xo' },
    melody:
      'a4:4 c5:4 e5:4 a5:4 g5:6 f5:2 e5:4 c5:4 d5:4 g5:4 b5:4 d6:4 b5:12 g5:4 ' +
      'a5:4 e5:4 c6:4 b5:4 a5:6 g5:2 f5:4 a5:4 g5:4 b5:4 d6:4 b5:4 e6:8 b5:4 g#5:4',
    sections: [
      { bars: 4, layers: ['pad', 'arp'] },
      { bars: 8, layers: ['pad', 'arp', 'lead', 'kick'] },
      { bars: 8, layers: ['pad', 'arp', 'lead', 'drums', 'bass'] },
      { bars: 8, layers: ['pad', 'arp', 'drums', 'bass'] },
    ],
    loopFrom: 1,
  },

  dusk: {
    bpm: 114,
    chords: ['Am', 'F', 'C', 'G'],
    bass: 'x-xox-xox-xox-xo',
    arp: { rate: 1, mode: 'up' },
    drums: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.', hat16: 'xxoxxxoxxxoxxxox' },
    melody:
      'e5:4 a5:4 g5:2 e5:2 d5:4 c5:6 d5:2 e5:4 c5:4 g5:4 e5:4 c5:4 d5:2 e5:2 d5:8 b4:4 d5:4 ' +
      'e5:4 a5:4 b5:2 c6:2 b5:4 a5:6 g5:2 f5:4 e5:4 g5:4 e5:2 g5:2 c6:4 b5:4 d5:4 g5:4 b5:8',
    sections: [
      INTRO(['pad', 'arp', 'kick']),
      { bars: 8, layers: ['pad', 'arp', 'drums', 'bass'] },
      { bars: 8, layers: ['pad', 'arp', 'drums', 'bass', 'lead'] },
      { bars: 8, layers: ['arp', 'drums', 'bass', 'lead'] },
    ],
    loopFrom: 1,
  },

  harbor: {
    bpm: 100,
    chords: ['Dm', 'Bb', 'Gm', 'A'],
    bass: 'x---x---x-5-x---',
    arp: { rate: 1, mode: 'up' },
    drums: { kick: 'x.......x.x.....', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', hat16: 'xxxxxxxxxxxxxxxx' },
    melody:
      'a4:8 d5:4 f5:4 f5:6 e5:2 d5:8 g5:4 f5:4 d5:4 bb4:4 a4:12 c#5:4 ' +
      'd5:4 f5:4 a5:8 bb5:6 a5:2 f5:8 g5:4 bb5:4 a5:4 g5:4 e5:8 c#5:4 a4:4',
    sections: [
      INTRO(['pad', 'arp']),
      { bars: 8, layers: ['pad', 'arp', 'drums', 'bass'] },
      { bars: 8, layers: ['pad', 'arp', 'drums', 'bass', 'lead'] },
      { bars: 8, layers: ['pad', 'drums', 'bass', 'lead'] },
    ],
    loopFrom: 1,
  },

  stadium: {
    bpm: 124,
    chords: ['Em', 'C', 'G', 'D'],
    bass: 'x.xox.xox.xox.xo',
    arp: { rate: 1, mode: 'updown' },
    drums: { kick: 'x...x...x...x...', snare: '....x.......x.x.', hat: '..o...o...o...o.', hat16: 'xxoxxxoxxxoxxxox' },
    melody:
      'e5:2 e5:2 g5:2 e5:2 b5:4 a5:4 g5:2 g5:2 e5:2 g5:2 c6:4 b5:4 d6:4 b5:2 g5:2 d5:4 g5:4 f#5:2 a5:2 d6:4 c6:2 b5:2 a5:4 ' +
      'e5:2 e5:2 g5:2 e5:2 b5:4 e6:4 d6:2 c6:2 b5:2 g5:2 e5:4 g5:4 b5:4 a5:2 g5:2 d5:4 b5:4 a5:8 f#5:4 d5:4',
    sections: [
      INTRO(['arp', 'kick', 'bass']),
      { bars: 8, layers: ['pad', 'arp', 'drums', 'bass'] },
      { bars: 8, layers: ['pad', 'arp', 'drums', 'bass', 'lead'] },
      { bars: 8, layers: ['arp', 'drums', 'bass', 'lead'] },
    ],
    loopFrom: 1,
  },

  capitol: {
    bpm: 116,
    chords: ['Cm', 'Ab', 'Fm', 'G', 'Cm', 'Ab', 'Bb', 'G'],
    bass: 'x.x.x.xxx.x.x.xx',
    arp: { rate: 2, mode: 'up' },
    drums: { kick: 'x.....x.x.......', snare: '....x.......x..x', hat: 'x.x.x.x.x.x.x.x.', hat16: 'xxxxxxxxxxxxxxxx' },
    melody:
      'c5:3 c5:1 eb5:4 g5:4 c6:4 bb5:4 ab5:4 g5:4 eb5:4 f5:3 f5:1 ab5:4 c6:4 f5:4 g5:8 d5:4 b4:4 ' +
      'c5:3 c5:1 eb5:4 g5:4 c6:4 eb6:4 d6:4 c6:4 ab5:4 bb5:4 d6:4 f6:4 d6:4 b5:8 g5:4 d5:4',
    sections: [
      INTRO(['pad', 'kick']),
      { bars: 8, layers: ['pad', 'arp', 'drums', 'bass'] },
      { bars: 8, layers: ['pad', 'arp', 'drums', 'bass', 'lead'] },
      { bars: 8, layers: ['arp', 'drums', 'bass', 'lead'] },
    ],
    loopFrom: 1,
  },

  express: {
    bpm: 128,
    chords: ['F#m', 'D', 'A', 'E'],
    bass: 'xoxoxoxoxoxoxoxo',
    arp: { rate: 1, mode: 'up' },
    drums: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.', hat16: 'xxoxxxoxxxoxxxox' },
    melody:
      'c#6:4 b5:2 a5:2 f#5:4 a5:4 d6:4 c#6:2 b5:2 a5:4 f#5:4 e6:4 c#6:2 a5:2 e5:4 a5:4 g#5:4 b5:4 e6:6 d6:2 ' +
      'f#6:4 e6:2 c#6:2 a5:4 c#6:4 d6:4 f#6:4 e6:4 d6:4 c#6:4 e6:4 a6:4 e6:4 g#6:8 e6:4 b5:4',
    sections: [
      INTRO(['arp', 'kick', 'pad']),
      { bars: 8, layers: ['pad', 'arp', 'drums', 'bass'] },
      { bars: 8, layers: ['pad', 'arp', 'drums', 'bass', 'lead'] },
      { bars: 8, layers: ['arp', 'drums', 'bass', 'lead'] },
    ],
    loopFrom: 1,
  },

  boss: {
    bpm: 134,
    chords: ['Bm', 'G', 'Bm', 'F#', 'Bm', 'G', 'A', 'F#'],
    bass: 'xx.xxx.xxx.xxx5x',
    arp: { rate: 1, mode: 'down' },
    drums: { kick: 'x..xx...x..xx...', snare: '....x.......x...', hat: 'x.xxx.xxx.xxx.xx', hat16: 'xxxxxxxxxxxxxxxx' },
    melody:
      'b4:2 b4:2 d5:2 b4:2 f#5:4 e5:4 g5:4 f#5:4 e5:4 d5:4 b4:2 b4:2 d5:2 b4:2 f#5:4 a5:4 a#5:8 f#5:8 ' +
      'b5:2 b5:2 a5:2 b5:2 d6:4 b5:4 g5:4 b5:4 d6:4 g6:4 a5:2 a5:2 c#6:2 a5:2 e6:4 c#6:4 f#6:8 a#5:8',
    sections: [
      { bars: 2, layers: ['drums', 'bass'] },
      { bars: 8, layers: ['pad', 'arp', 'drums', 'bass', 'lead'] },
      { bars: 8, layers: ['arp', 'drums', 'bass', 'lead'] },
    ],
    loopFrom: 1,
  },
};

export const WORLD_SONGS = ['dusk', 'harbor', 'stadium', 'capitol', 'express'];
