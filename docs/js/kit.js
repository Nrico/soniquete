// Every sound that is struck, plucked or blown by the weather, worked out sample by sample. No recordings.
const TAU = Math.PI * 2;
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const hash = s => [...s].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0;
const lp1 = (d, f, sr) => { const a = 1 - Math.exp(-TAU * f / sr); let y = 0; for (let i = 0; i < d.length; i++) d[i] = y += a * (d[i] - y); return d; };
const hp1 = (d, f, sr) => { const a = 1 - Math.exp(-TAU * f / sr); let y = 0; for (let i = 0; i < d.length; i++) { y += a * (d[i] - y); d[i] -= y; } return d; };
function band(d, f, q, sr) { // two-pole band-pass
  const w = TAU * Math.min(f, sr * .45) / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al, b = al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < d.length; i++) { const x = d[i], y = b * (x - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; d[i] = y; } return d;
}
const noise = (n, r) => { const d = new Float32Array(n); for (let i = 0; i < n; i++) d[i] = r() * 2 - 1; return d; };
const peak = (d, to = .95) => { let p = 1e-9; for (const v of d) p = Math.max(p, Math.abs(v)); const f = Math.min(200, d.length); for (let i = 0; i < d.length; i++) d[i] *= to / p * Math.min(1, (d.length - i) / f); return d; };
const add = (a, b, g) => { for (let i = 0; i < Math.min(a.length, b.length); i++) a[i] += b[i] * g; return a; };
const fade = (d, t, sr, from = 0) => { for (let i = 0; i < d.length; i++) d[i] *= i / sr < from ? 1 : Math.exp(-(i / sr - from) / t); return d; };

function kick(sr, r, { hi = 170, lo = 48, drop = .03, ring = .18, click = .3, drive = 1.5, len = .6, dark = 0 }) {
  const n = sr * len | 0, d = new Float32Array(n); let p = 0;
  for (let i = 0; i < n; i++) { const t = i / sr; p += TAU * (lo + (hi - lo) * Math.exp(-t / drop)) / sr; d[i] = Math.tanh(drive * Math.sin(p) * Math.exp(-t / ring) * Math.min(1, t / .0015)); }
  add(d, fade(hp1(noise(n, r), 1800, sr), .004, sr), click); if (dark) lp1(d, dark, sr); return peak(d);
}
function snare(sr, r, { f = 190, body = .6, snap = .7, ring = .08, tail = .14, bright = 2200, q = .5, gate = 0, len = .5, dark = 0, crush = 0 }) {
  if (gate) len = gate + .06;
  const n = sr * len | 0, d = new Float32Array(n); let p = 0;
  for (let i = 0; i < n; i++) { const t = i / sr; p += TAU * f * (1 + .5 * Math.exp(-t / .012)) / sr; d[i] = body * (Math.sin(p) + .5 * Math.sin(p * 1.72)) * Math.exp(-t / ring); }
  add(d, fade(band(noise(n, r), bright, q, sr), tail, sr), snap * 2); add(d, fade(hp1(noise(n, r), 5000, sr), tail * .5, sr), snap * .35);
  if (gate) { const w = lp1(hp1(noise(n, r), 350, sr), 5200, sr); for (let i = 0; i < n; i++) { const t = i / sr; w[i] *= Math.min(1, t / .008) * (t < gate ? 1 - .35 * t / gate : Math.max(0, .65 * (1 - (t - gate) / .03))); } add(d, w, .5); }
  for (let i = 0; i < n; i++) d[i] = Math.tanh(d[i] * 1.4);
  if (crush) for (let i = 0; i < n; i++) d[i] = Math.round(d[i - i % 2] * 48) / 48;
  if (dark) lp1(lp1(d, dark, sr), dark * 1.4, sr); return peak(d);
}
function clap(sr, r, { f = 1250, tail = .1, len = .4, dark = 0 }) {
  const n = sr * len | 0, d = band(noise(n, r), f, 1.1, sr);
  for (let i = 0; i < n; i++) { const t = i / sr; let e = 0; for (const o of [0, .011, .021]) if (t >= o) e = Math.max(e, Math.exp(-(t - o) / .004)); if (t > .029) e = Math.max(e, .8 * Math.exp(-(t - .029) / tail)); d[i] *= e; }
  hp1(d, 500, sr); if (dark) lp1(d, dark, sr); return peak(d);
}
function hat(sr, r, { ring = .03, metal = .5, low = 7000, len = .12, dark = 0, tone = 1 }) {
  const n = sr * len | 0, d = noise(n, r), m = new Float32Array(n), fs = [205.3, 304.4, 369.6, 522.7, 540, 800].map(f => f * 1.7 * tone);
  for (let i = 0; i < n; i++) { let v = 0; for (const f of fs) v += (f * 4 * i / sr) % 1 < .5 ? 1 : -1; m[i] = v / 6; }
  for (let i = 0; i < n; i++) d[i] = d[i] * (1 - metal) + m[i] * metal;
  hp1(hp1(d, low, sr), low * .7, sr); fade(d, ring, sr); if (dark) lp1(d, dark, sr); return peak(d);
}
function skin(sr, r, { f = 200, bend = .4, drop = .03, ring = .14, slap = .15, len = .5, bright = 3000 }) {
  const n = sr * len | 0, d = new Float32Array(n); let p = 0;
  for (let i = 0; i < n; i++) { const t = i / sr; p += TAU * f * (1 + bend * Math.exp(-t / drop)) / sr; d[i] = (Math.sin(p) + .25 * Math.sin(p * 1.59) * Math.exp(-t / (ring * .4))) * Math.exp(-t / ring) * Math.min(1, t / .001); }
  return peak(add(d, fade(band(noise(n, r), bright, .8, sr), .008, sr), slap * 3));
}
function block(sr, r, { fs = [1750, 2350], ring = .02, len = .12, n: ns = .15 }) {
  const n = sr * len | 0, d = new Float32Array(n);
  for (let i = 0; i < n; i++) { const t = i / sr; for (const f of fs) d[i] += Math.sin(TAU * f * t) * Math.exp(-t / ring); }
  return peak(add(d, fade(band(noise(n, r), fs[0], 1, sr), .004, sr), ns * 3));
}
function shaker(sr, r, { up = .025, down = .035, f = 7000, len = .14 }) {
  const n = sr * len | 0, d = band(noise(n, r), f, .9, sr); for (let i = 0; i < n; i++) { const t = i / sr; d[i] *= t < up ? (t / up) ** 2 : Math.exp(-(t - up) / down); } return peak(d);
}
function jingle(sr, r, { len = .25, ring = .06 }) {
  const n = sr * len | 0, d = hp1(noise(n, r), 6000, sr); for (let k = 0; k < 7; k++) { const f = 5200 + k * 870 + r() * 300; for (let i = 0; i < n; i++) d[i] += .5 * Math.sin(TAU * f * i / sr); } return peak(fade(d, ring, sr));
}
function crash(sr, r, { len = 2.4, ring = .6 }) { const n = sr * len | 0, d = noise(n, r); for (let k = 0; k < 24; k++) { const f = 900 + r() * 9000, p = r() * 6; for (let i = 0; i < n; i++) d[i] += .12 * Math.sin(TAU * f * i / sr + p); } hp1(d, 2500, sr); return peak(fade(d, ring, sr)); }

const DRUMS = {
  // the parts of flamenco no recording covers: taps on the guitar, shoes on boards, castanets, a clay pot, a big drum
  golpe: [skin, { f: 178, bend: .25, drop: .006, ring: .028, slap: .7, len: .16, bright: 1900 }], tacon: [skin, { f: 118, bend: .5, drop: .008, ring: .06, slap: .8, len: .3, bright: 1500 }], planta: [skin, { f: 165, bend: .3, drop: .006, ring: .035, slap: .5, len: .2, bright: 2300 }], punta: [block, { fs: [980, 1530], ring: .009, n: .5 }],
  castanet: [block, { fs: [1850, 2710, 3900], ring: .011, n: .35 }], castalow: [block, { fs: [1420, 2150, 3100], ring: .013, n: .35 }], bombo: [skin, { f: 58, bend: .5, drop: .03, ring: .3, slap: .1, len: 1, bright: 500 }], udu: [skin, { f: 96, bend: -.35, drop: .07, ring: .2, slap: .03, len: .7, bright: 700 }], uduhi: [skin, { f: 285, bend: .1, ring: .07, slap: .3, len: .3 }],
  shaker: [shaker, { f: 6200 }], pandero: [jingle, { ring: .09, len: .35 }], chop: [clap, { f: 1500, tail: .012, len: .08 }],
  'soft.k': [kick, { hi: 85, lo: 42, drop: .05, ring: .3, click: .02, drive: .9, len: 1, dark: 320 }], 'soft.s': [hat, { ring: .12, low: 1800, metal: 0, len: .5, dark: 3800 }], 'soft.h': [shaker, { up: .05, down: .05, f: 5200, len: .25 }], 'soft.o': [hat, { ring: .3, low: 4200, metal: .2, len: 1, dark: 7000 }], 'soft.r': [block, { fs: [760, 1130], ring: .045, len: .3, n: .03 }], 'soft.p': [skin, { f: 98, bend: .12, ring: .3, slap: .02, len: .9 }], 'soft.q': [skin, { f: 147, bend: .1, ring: .25, slap: .02, len: .8 }],
  'deep.k': [kick, { hi: 140, lo: 46, drop: .02, ring: .34, click: .12, drive: 1.4, len: 1.1 }], 'deep.s': [snare, { f: 210, body: .5, ring: .05, tail: .09, bright: 2600 }], 'deep.c': [clap, { f: 1150, tail: .11 }], 'deep.h': [hat, { ring: .02, metal: .9, low: 7200 }], 'deep.o': [hat, { ring: .16, metal: .9, low: 6500, len: .5 }], 'deep.r': [block, { fs: [1667, 455], ring: .012 }], 'deep.p': [block, { fs: [2500], ring: .02, n: 0 }], 'deep.q': [skin, { f: 165, bend: .25, ring: .16, slap: .02 }], 'deep.b': [block, { fs: [540, 800], ring: .07, len: .4, n: 0 }],
  'club.k': [kick, { hi: 210, lo: 50, drop: .026, ring: .17, click: .4, drive: 2.4 }], 'club.s': [snare, { f: 200, ring: .06, tail: .12, bright: 2600 }], 'club.c': [clap, { f: 1300, tail: .12 }], 'club.h': [hat, { ring: .022, metal: .6, low: 8000 }], 'club.o': [hat, { ring: .12, metal: .6, low: 7200, len: .4 }], 'club.r': [block, { fs: [1750, 2350], ring: .012 }], 'club.p': [shaker, { f: 8200 }], 'club.q': [skin, { f: 230, bend: .3, ring: .1 }], 'club.t': [jingle, {}],
  'hand.k': [skin, { f: 72, bend: .35, drop: .02, ring: .15, slap: .12, bright: 900, len: .6 }], 'hand.s': [clap, { f: 1500, tail: .035, len: .2 }], 'hand.c': [clap, { f: 950, tail: .03, len: .2 }], 'hand.h': [shaker, { f: 6500 }], 'hand.o': [jingle, { ring: .05 }], 'hand.p': [skin, { f: 262, bend: .12, ring: .12, slap: .22 }], 'hand.q': [skin, { f: 186, bend: .12, ring: .17, slap: .12 }], 'hand.r': [skin, { f: 330, bend: .05, ring: .03, slap: .6, len: .2 }],
  crash: [crash, {}]
};
export function drum(id, sr) { const d = DRUMS[id]; if (!d) throw Error('No drum ' + id); return d[0](sr, rng(hash(id)), d[1]); }
export const hasDrum = id => !!DRUMS[id];

/* Struck and plucked notes: one function per instrument, frequency in, samples out. */
function partials(sr, len, list) { // list of [frequency, level, ring seconds]; a rotating pair per partial is much quicker than calling sin
  const n = sr * len | 0, d = new Float32Array(n);
  for (const [f, a, t] of list) { if (f > sr * .45 || a < 1e-5) continue; const w = TAU * f / sr, k = Math.exp(-1 / (t * sr)), c = Math.cos(w) * k, s = Math.sin(w) * k; let x = 0, y = a; for (let i = 0; i < n; i++) { d[i] += x; const nx = x * c + y * s; y = y * c - x * s; x = nx; } }
  return d;
}
const soften = (d, t, sr) => { const n = t * sr; for (let i = 0; i < n && i < d.length; i++) d[i] *= i / n; return d; };
function fm(sr, len, f, pairs) { // pairs of {r: carrier ratio, m: modulator ratio, i: depth, it: depth ring, a: level, t: ring}
  const n = sr * len | 0, d = new Float32Array(n);
  for (const { r, m, i: depth, i0 = 0, it, a, t } of pairs) for (let i = 0; i < n; i++) { const s = i / sr, w = TAU * f * s; d[i] += a * Math.exp(-s / t) * Math.sin(w * r + (i0 + depth * Math.exp(-s / it)) * Math.sin(w * m)); }
  return d;
}
function string(sr, len, f, { damp = .5, pick = .18, ring = .997, bright = .5 }, r) {
  const n = sr * len | 0, d = new Float32Array(n), P = sr / f - damp, N = Math.floor(P), fr = P - N, L = N + 2, line = new Float32Array(L), b = noise(L, r);
  lp1(b, 1200 + bright * 9000, sr); const o = Math.max(1, Math.round(L * pick)); for (let i = 0; i < L; i++) line[i] = b[i] - .85 * b[(i + L - o) % L];
  let last = 0; for (let i = 0; i < n; i++) { const a = line[(i + L - N) % L], c = line[(i + L - N - 1) % L], v = a * (1 - fr) + c * fr, y = ring * (v * (1 - damp) + last * damp); last = v; if (i >= L) line[i % L] = y; d[i] = i < L ? line[i] : y; if (i < L) last = line[i]; }
  return d;
}
const NOTES = {
  felt: { len: 3.6, f: (sr, f, r) => { const list = [], ring = 1.5 * (220 / f) ** .5; for (let n = 1; n <= 16; n++) { const fn = f * n * Math.sqrt(1 + .0005 * n * n), a = Math.exp(-n * .62) * (1 + .3 * r()); for (const dt of [-.35, .4]) list.push([fn * 2 ** (dt / 1200 * 2), a * .5, ring / (1 + n * .35)]); } const n = sr * 3.6 | 0; return add(soften(partials(sr, 3.6, list), .006, sr), fade(lp1(noise(n, r), 420, sr), .03, sr), .5); } },
  piano: { len: 2.8, f: (sr, f, r) => { const list = [], ring = 1.1 * (260 / f) ** .5; for (let n = 1; n <= 28; n++) { const fn = f * n * Math.sqrt(1 + .0004 * n * n), a = Math.abs(Math.sin(n * Math.PI / 7.3)) / n ** .75 * Math.exp(-n * .045); list.push([fn * .9996, a, ring / (1 + n * .12)], [fn * 1.0005, a * .8, ring / (1 + n * .16)]); } return add(soften(partials(sr, 2.8, list), .001, sr), fade(hp1(noise(sr * 2.8 | 0, r), 1500, sr), .006, sr), .3); } },
  rhodes: { len: 3.4, f: (sr, f) => { const k = Math.min(1, 500 / f), t = 1.6 * (260 / f) ** .4; return soften(fm(sr, 3.4, f, [{ r: 1, m: 1, i: 1.15 * k, i0: .22 * k, it: .5, a: .8, t }, { r: 1, m: 14, i: .28 * k, it: .06, a: .22, t: t * .5 }, { r: 2, m: 1, i: .2, it: .3, a: .08, t: t * .4 }]), .002, sr); } },
  dx: { len: 3.4, f: (sr, f) => { const k = Math.min(1, 700 / f), t = 1.8 * (260 / f) ** .4; return soften(fm(sr, 3.4, f, [{ r: 1, m: 14, i: .75 * k, it: .22, a: .5, t }, { r: 1, m: 1, i: .7 * k, i0: .1, it: .8, a: .6, t: t * 1.1 }, { r: 1.003, m: 1.003, i: .5 * k, it: .5, a: .35, t }]), .0015, sr); } },
  bell: { len: 5, f: (sr, f) => soften(fm(sr, 5, f, [{ r: 1, m: 3.5, i: 1.1, it: .7, a: .6, t: 1.7 }, { r: 2, m: 7.01, i: .5, it: .3, a: .22, t: 1 }, { r: 1.002, m: 1, i: .2, it: 1, a: .4, t: 2 }]), .002, sr) },
  glassbell: { len: 4, f: (sr, f) => soften(partials(sr, 4, [[f, .8, 1.4], [f * 2.003, .35, .9], [f * 3.01, .18, .5], [f * 5.4, .07, .22], [f * 8.2, .03, .1]]), .003, sr) },
  kalimba: { len: 1.6, f: (sr, f, r) => add(soften(partials(sr, 1.6, [[f, 1, .42], [f * 2.01, .12, .2], [f * 5.42, .2, .035], [f * 8.9, .08, .015]]), .001, sr), fade(band(noise(sr * 1.6 | 0, r), 900, 1, sr), .008, sr), .7) },
  marimba: { len: 1.3, f: (sr, f) => soften(partials(sr, 1.3, [[f, 1, .3], [f * 3.98, .28, .07], [f * 9.8, .1, .02]]), .001, sr) },
  nylon: { len: 2.6, f: (sr, f, r) => lp1(string(sr, 2.6, f, { damp: .5, pick: .24, ring: Math.min(.9985, .9945 + f / 200000), bright: .22 }, r), 5200, sr) },
  steel: { len: 2.6, f: (sr, f, r) => string(sr, 2.6, f, { damp: .32, pick: .12, ring: .9975, bright: .7 }, r) },
  upright: { len: 1.6, f: (sr, f, r) => { const t = .6 * (70 / f) ** .3; return add(soften(partials(sr, 1.6, [[f, 1, t], [f * 2, .55, t * .6], [f * 3, .28, t * .4], [f * 4, .12, t * .25], [f * 5, .07, t * .2]]), .004, sr), fade(band(noise(sr * 1.6 | 0, r), 700, .8, sr), .012, sr), .5); } },
  fmbass: { len: 1.2, f: (sr, f) => soften(fm(sr, 1.2, f, [{ r: 1, m: 1, i: 2.6, i0: .5, it: .12, a: .8, t: .5 }, { r: 1, m: 3, i: .9, it: .04, a: .25, t: .3 }, { r: .5, m: .5, i: 0, it: 1, a: .3, t: .5 }]), .002, sr) },
  organstab: { len: 1.2, f: (sr, f, r) => add(soften(partials(sr, 1.2, [[f, .9, .3], [f * 2, .7, .22], [f * 3, .45, .14], [f * 4, .22, .1], [f * 6, .14, .05]]), .002, sr), fade(band(noise(sr * 1.2 | 0, r), 2400, 1, sr), .004, sr), .4) },
  organbass: { len: 1, f: (sr, f) => soften(partials(sr, 1, [[f, 1, .4], [f * 2, .6, .16], [f * 3, .32, .08], [f * 4, .12, .05]]), .002, sr) }
};
export const isNote = id => !!NOTES[id];
export const level = d => peak(d, .9);
export const note = (id, f, sr) => peak(NOTES[id].f(sr, f, rng(hash(id) + Math.round(f))), .9);

/* Weather and old machines. Long stereo loops with no seam. */
const AIR = {
  rain: (n, sr, r) => { const d = band(noise(n, r), 5200, .35, sr), low = lp1(noise(n, r), 500, sr); add(d, low, .5); for (let k = 0; k < n / sr * 26; k++) { const at = r() * (n - 900) | 0, f = 1400 + r() * 3800, a = r() ** 3 * .9; for (let i = 0; i < 700; i++) d[at + i] += a * Math.sin(TAU * f * i / sr) * Math.exp(-i / 90); } return d; },
  wind: (n, sr, r) => { const a = noise(n, r); let l = 0, b = 0, p = [r() * 6, r() * 6]; const d = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i / n * TAU, g = .55 + .3 * Math.sin(t * 2 + p[0]) + .15 * Math.sin(t * 5 + p[1]), f = 220 + 420 * g, k = TAU * f / sr; l += k * b; const h = a[i] - l - .32 * b; b += k * h; d[i] = b * g; } return d; },
  waves: (n, sr, r) => { const a = noise(n, r), low = lp1(Float32Array.from(a), 700, sr), d = new Float32Array(n), ph = r() * .2; for (let i = 0; i < n; i++) { const t = (i / n * 2 + ph) % 1, g = t < .38 ? (t / .38) ** 2 : Math.exp(-(t - .38) * 4.6); d[i] = low[i] * (1.2 * g + .25) + a[i] * .22 * g * g; } return lp1(d, 5200, sr); },
  vinyl: (n, sr, r) => { const d = hp1(lp1(noise(n, r), 2600, sr), 300, sr); for (let i = 0; i < n; i++) d[i] *= .1; for (let k = 0; k < n / sr * 11; k++) { const at = r() * (n - 200) | 0, a = r() ** 4 * .9 + .04, s = r() < .5 ? -1 : 1, w = 4 + r() * 14; for (let i = 0; i < 90; i++) d[at + i] += s * a * Math.exp(-i / w) * (i % 7 < 4 ? 1 : -.6); } return d; },
  tape: (n, sr, r) => { const d = band(noise(n, r), 3800, .3, sr); for (let i = 0; i < n; i++) d[i] *= 1 + .15 * Math.sin(TAU * 3 * i / n); return d; },
  night: (n, sr, r) => { const d = lp1(noise(n, r), 380, sr); for (let i = 0; i < n; i++) d[i] *= .5; for (const [f, g, per] of [[4150, .1, 9], [4620, .07, 13], [3380, .05, 5]]) { const ph = r(); for (let i = 0; i < n; i++) { const t = (i / n * per + ph) % 1, on = t < .42 ? Math.sin(t / .42 * Math.PI) : 0; if (on) d[i] += g * on * Math.sin(TAU * f * i / sr) * Math.max(0, Math.sin(TAU * 26 * i / sr)); } } return d; },
  room: (n, sr, r) => lp1(hp1(noise(n, r), 80, sr), 900, sr)
};
export const isAir = id => !!AIR[id];
export function air(id, sr, seconds = 12) {
  const n = sr * seconds | 0, x = sr | 0;
  return [1, 2].map(c => { const d = AIR[id](n + x, sr, rng(hash(id) * c)), o = d.slice(0, n); for (let i = 0; i < x; i++) { const w = i / x * Math.PI / 2; o[i] = d[i] * Math.sin(w) + d[n + i] * Math.cos(w); } let e = 0; for (const v of o) e += v * v; const g = .16 / Math.sqrt(e / n + 1e-12); for (let i = 0; i < n; i++) o[i] = Math.max(-.95, Math.min(.95, o[i] * g)); return o; });
}
// A room made of fading noise.
export function space(sr, seconds, { bright = .6, pre = .01, dense = 3 } = {}) {
  const n = sr * seconds | 0, r = rng(seconds * 1000 | 0);
  return [0, 1].map(() => { const d = new Float32Array(n), p = pre * sr | 0; let y = 0; for (let i = p; i < n; i++) { const q = (i - p) / (n - p); y += (bright * (1 - q) ** 1.6 + .03) * (r() * 2 - 1 - y); d[i] = y * (1 - q) ** dense * Math.min(1, (i - p) / (.008 * sr)); } hp1(d, 160, sr); let e = 0; for (const v of d) e += v * v; const g = 1 / Math.sqrt(e); for (let i = 0; i < n; i++) d[i] *= g; return d; });
}
