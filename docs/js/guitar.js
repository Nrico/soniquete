// A flamenco guitar worked out from how a plucked nylon string behaves, plus the shapes a player's left hand makes.
const TAU = Math.PI * 2, OPEN = [40, 45, 50, 55, 59, 64];
// Frets from the lowest string to the highest. x is not played. Open strings ringing against the shape are the flamenco colour.
const SHAPES = {
  E: '022100', E7: '020100', 'E7b9': '023130', Em: '022000', F: '133211', 'F+': '133200', Fmaj7: 'x33210', G: '320003', G7: '320001', C: 'x32010', C7: 'x32310', Am: 'x02210', Am7: 'x02010', A: 'x02220', A7: 'x02020', 'A7b9': 'x02323',
  Bb: 'x13331', 'Bb+': 'x13330', Dm: 'xx0231', D: 'xx0232', D7: 'xx0212', Gm: '355333', B7: 'x21202', B: 'x24442', Bm: 'x24432', 'F#t': '244300', 'G+': '320020', 'E9': '020102', Cmaj7: 'x32000', Dm7: 'xx0211', 'Bm7': 'x20202', Amaj7: 'x02120'
};
export const shape = (name, shift = 0) => { const s = SHAPES[name]; if (!s) throw Error('No shape for ' + name); return [...s].map((c, i) => c === 'x' ? null : OPEN[i] + +c + shift); };
export const hasShape = n => !!SHAPES[n];
// Which string would play this note, so a new note stops the old one on the same string.
export const stringFor = (m, shift = 0) => { for (let i = 5; i >= 0; i--) if (m - shift >= OPEN[i]) return i; return 0; };

const TOUCH = { // where the string is plucked, how sharp the nail is, how long it rings, how much body knock
  guitar: { pos: .17, sharp: 3600, nail: .1, ring: 1, thump: .3, hard: .6 },
  picado: { pos: .1, sharp: 6400, nail: .22, ring: .8, thump: .35, hard: 1.1 },
  pulgar: { pos: .21, sharp: 2700, nail: .07, ring: 1.05, thump: .55, hard: .8 },
  oud: { pos: .12, sharp: 4600, nail: .2, ring: .5, thump: .4, hard: .8, pair: 7 }
};
export const isGuitar = id => !!TOUCH[id];
function string(sr, n, f, { pos, sharp, ring }, r, cents, t60) {
  f *= 2 ** (cents / 1200); const damp = f < 190 ? .42 : .3, P = sr / f - damp, N = Math.floor(P - .3), fr = P - N, c = (1 - fr) / (1 + fr), line = new Float32Array(N), d = new Float32Array(n), g = 10 ** (-3 / (f * t60 * ring));
  // the bent string just before it is let go, as harmonics
  const top = Math.min(90, Math.floor(sr * .42 / f)); for (let h = 1; h <= top; h++) { const a = Math.sin(h * Math.PI * pos) / h ** .85 * Math.exp(-h * f / sharp) * (.9 + .2 * r()); const w = TAU * h / N, k = 2 * Math.cos(w); let y1 = -Math.sin(w), y0 = 0; for (let i = 0; i < N; i++) { line[i] += a * y0; const y = k * y0 - y1; y1 = y0; y0 = y; } }
  let last = 0, ax = 0, ay = 0, j = 0; for (let i = 0; i < n; i++) { const x = line[j]; d[i] = x; const s = g * ((1 - damp) * x + damp * last); last = x; const y = c * s + ax - c * ay; ax = s; ay = y; line[j] = y; if (++j === N) j = 0; }
  return d;
}
const BODY = [[101, 14, .55], [203, 16, .5], [262, 14, .22], [391, 12, .2], [547, 12, .12], [905, 9, .1], [1480, 7, .08]]; // air, top, and the smaller resonances of a cypress box
export function guitarNote(id, f, sr, r) {
  const T = TOUCH[id], n = sr * 2.3 | 0, t60 = 3.6 * (82 / f) ** .42, d = string(sr, n, f, T, r, -.5, t60), e = string(sr, n, f, T, r, T.pair ? T.pair : .9, t60 * .45); for (let i = 0; i < n; i++) d[i] = d[i] * .62 + e[i] * (T.pair ? .6 : .5);
  let p = 0; for (let i = 0; i < 2000; i++) p = Math.max(p, Math.abs(d[i])); for (let i = 0; i < n; i++) d[i] = Math.tanh(d[i] / p * T.hard) / T.hard; // a hard pluck rattles a little on the frets
  const nail = sr * .009 | 0; let y = 0; for (let i = 0; i < nail; i++) { const q = r() * 2 - 1; y += .35 * (q - y); d[i] += (q - y) * T.nail * Math.exp(-i / (sr * .0018)); }
  const out = new Float32Array(n); let lo = 0; const a = 1 - Math.exp(-TAU * 130 / sr); for (let i = 0; i < n; i++) { lo += a * (d[i] - lo); out[i] = (d[i] - lo * .6) * .8; }
  const kick = new Float32Array(n); for (let i = 0; i < n; i++) kick[i] = d[i] * .5; const kn = sr * .004 | 0; for (let i = 0; i < kn; i++) kick[i] += T.thump * Math.sin(Math.PI * i / kn);
  for (const [bf, q, lev] of BODY) { const w = TAU * bf / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al, b = al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < n; i++) { const x = kick[i], v = b * (x - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = v; out[i] += v * lev * 2.2; } }
  return out;
}
