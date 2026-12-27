// Keys, chords, and the help that keeps your playing in tune with the stack.
export const NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
export const mod = (a, n) => ((a % n) + n) % n;
export const hz = m => 440 * 2 ** ((m - 69) / 12);

const LETTERS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const QUALITY = {
  '': [0, 4, 7], m: [0, 3, 7], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], m7b5: [0, 3, 6, 10],
  9: [0, 4, 7, 10, 14], maj9: [0, 4, 7, 11, 14], m9: [0, 3, 7, 10, 14], m11: [0, 3, 7, 10, 17], 13: [0, 4, 10, 14, 21], add9: [0, 4, 7, 14], madd9: [0, 3, 7, 14],
  sus: [0, 5, 7], sus2: [0, 2, 7], '7sus': [0, 5, 7, 10], '9sus': [0, 5, 7, 10, 14], '13sus': [0, 5, 10, 14, 21], '7b9': [0, 4, 7, 10, 13], '7#5': [0, 4, 8, 10], 'maj7#11': [0, 4, 7, 11, 18]
};
export function parseChord(name) {
  const m = /^([A-G])([b#]?)([^/]*)(?:\/([A-G])([b#]?))?$/.exec(name);
  if (!m || !QUALITY[m[3]]) throw Error('Unknown chord ' + name);
  const pc = (l, a) => mod(LETTERS[l] + (a === 'b' ? -1 : a === '#' ? 1 : 0), 12), root = pc(m[1], m[2]);
  return { root, bass: m[4] ? pc(m[4], m[5]) : root, steps: QUALITY[m[3]], quality: m[3] };
}
export const chordName = (c, shift = 0) => NAMES[mod(c.root + shift, 12)] + c.quality + (c.bass !== c.root ? '/' + NAMES[mod(c.bass + shift, 12)] : '');

// Each mode is the same seven notes as some major scale, starting from a different one.
export const MODES = { major: 0, dorian: 2, lydian: 5, mixolydian: 7, minor: 9, phrygian: 4 };
export const parent = (tonic, mode) => mod(tonic - MODES[mode], 12);
export const tonicFor = (par, mode) => mod(par + MODES[mode], 12);
export const scale = (tonic, mode) => [0, 2, 4, 5, 7, 9, 11].map(s => mod(parent(tonic, mode) + s, 12)).sort((a, b) => mod(a - tonic, 12) - mod(b - tonic, 12));

// The major third of the home chord comes and goes in flamenco singing, so it counts as one of the notes.
export const palette = (tonic, mode) => mode === 'phrygian' ? [...scale(tonic, mode), mod(tonic + 4, 12)] : scale(tonic, mode);

// The nearest note that belongs. A note of the chord that's sounding always belongs.
export function snap(midi, tonic, mode, chordPcs = []) {
  const ok = new Set([...palette(tonic, mode), ...chordPcs]);
  for (const d of [0, -1, 1, -2, 2]) if (ok.has(mod(midi + d, 12))) return midi + d;
  return midi;
}
// One key becomes a four-note chord built from the key you're in.
export function easyChord(midi, tonic, mode) {
  const s = scale(tonic, mode), root = snap(midi, tonic, mode), at = s.indexOf(mod(root, 12));
  const up = [2, 4, 6].map(k => mod(s[(at + k) % 7] - s[at], 12)); if (mode === 'phrygian' && at === 0) up[0] = 4; // home is a major chord in flamenco
  const low = 45 + mod(root - 45, 12);
  return [low, ...up.map(u => { let n = low + u; while (n < 55) n += 12; while (n > 71) n -= 12; return n; })].sort((a, b) => a - b);
}
// Give each chord a comfortable shape that moves as little as possible from the last one.
export function voicings(chords, center = 62) {
  let prev = null;
  const one = c => {
    const pcs = [...new Set(c.steps.map(s => mod(c.root + s, 12)))], use = pcs.length > 4 ? pcs.slice(1) : pcs;
    let best = null;
    for (let i = 0; i < use.length; i++) for (let o = 36; o <= 72; o += 12) {
      const v = []; let last = -1;
      const order = [...use].sort((a, b) => a - b); const rot = [...order.slice(i), ...order.slice(0, i)];
      for (const p of rot) { let n = o + p; while (n <= last) n += 12; v.push(n); last = n; }
      const mid = v.reduce((a, b) => a + b, 0) / v.length;
      let cost = Math.abs(mid - center) * 1.1;
      if (v[0] < 50) cost += (50 - v[0]) * 2;
      for (let k = 1; k < v.length; k++) if (v[k] - v[k - 1] === 1) cost += k === v.length - 1 ? 6 : 2; // no crushed notes on top
      if (prev) cost += v.reduce((a, n) => a + Math.min(...prev.map(q => Math.abs(q - n))), 0) * .8;
      if (!best || cost < best.cost) best = { v, cost };
    }
    return prev = best.v;
  };
  chords.forEach(one); // once round, so the last chord leads back into the first
  return chords.map(one);
}
