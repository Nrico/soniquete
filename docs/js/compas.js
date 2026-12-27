// How the rhythms are written down. Each group of letters is one count, split into equal parts:
// "X" is one hit, "x.x." is four parts, "xxx" is a triplet, "b1111" is a five-note tremolo. "-" holds, "." is empty, "|" is only for reading.
import { mod } from './theory.js';
export const VEL = { X: 1, x: .78, o: .54, g: .32 };
const cache = new Map(), memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
const groups = s => s.replace(/\|/g, ' ').trim().split(/\s+/);
// Events in time order, sorted into sixteenths so the clock can find them quickly.
function sort(ev, len) { const by = new Map(); for (const e of ev) { const n = Math.floor(e.at * 4 + 1e-6); e.off = Math.max(0, e.at * 4 - n); if (!by.has(n)) by.set(n, []); by.get(n).push(e); } return { ev, len, by }; }
export const hits = s => memo('h' + s, () => { const ev = [], g = groups(s); g.forEach((w, i) => [...w].forEach((c, k) => { const at = i + k / w.length, long = 1 / w.length; if (c === '-') { if (ev.length) ev.at(-1).len += long; } else if (c !== '.') ev.push({ at, c, len: long }); })); return sort(ev, g.length); });
const STEP = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
export const pitch = s => { const m = /^([a-g])([#b]?)(\d)$/.exec(s); if (!m) throw Error('Bad note ' + s); return 12 * (+m[3] + 1) + STEP[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };
// Melodies: "e4,f4,g4 a4 -" is a triplet, then a note held for two counts. "a2+c4" sounds together, "!" is loud, "~" is soft.
export const tune = s => memo('t' + s, () => { const ev = [], g = groups(s); g.forEach((w, i) => { const p = w.split(','); p.forEach((c, k) => { const at = i + k / p.length, long = 1 / p.length; if (c === '-') { if (ev.length) ev.at(-1).len += long; } else if (c !== '.') ev.push({ at, notes: c.replace(/[!~]/g, '').split('+').map(pitch), vel: c.includes('!') ? 1 : c.includes('~') ? .5 : .76, len: long }); }); }); return sort(ev, g.length); });
// What a part does in this sixteenth. pos is in sixteenths from where the part began.
export function due(part, pos) { const L = part.len * 4, round = Math.floor(pos / L), p = mod(pos, L); return (part.by.get(p) || []).map(e => ({ ...e, round })); }
export const chordsOf = s => groups(s).map(w => { const [n, b] = w.split(':'); return [n, +b]; });
