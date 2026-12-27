// The guide voice: a singer worked out from a buzzing throat and the shape of a mouth. It carries the vowels and the turns, not the consonants.
import { pitch } from './compas.js';
const TAU = Math.PI * 2;
//            five resonances of the mouth for each vowel, in hertz
const MOUTH = { a: [740, 1190, 2620, 3150, 4000], e: [490, 1820, 2560, 3200, 4000], i: [320, 2180, 2850, 3500, 4200], o: [500, 900, 2520, 3250, 4000], u: [360, 780, 2450, 3200, 4000] }, WIDE = [95, 100, 95, 105, 170];
const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const vowels = syl => { const s = plain(syl).replace(/qu/g, 'k').replace(/gu(?=[ei])/g, 'g').replace(/y$/, 'i').replace(/^y$/, 'i'), v = (s.match(/[aeiou]+/g) || ['a']).join(''); return [...v].slice(0, 2); };
export const syllables = w => w.split(/[ ·]/).filter(Boolean);
export const words = w => w.replace(/[·]/g, '').replace(/_/g, ' ');
// A written line becomes notes in counts. The turn falls on the last stressed syllable, the way it is sung.
//   w: words, · between syllables, _ where two words share one. t: a note for each syllable, + for more than one. turn: the notes of the melisma. last: the note it lands on.
export function lay(line) {
  const syl = syllables(line.w), t = line.t.split(/\s+/), n = syl.length, stress = line.stress ?? (/[áéíóú][^aeiouáéíóú]*$/.test(syl[n - 1]) || n === 1 || /[lrdzj]$/.test(plain(syl[n - 1])) || line.sharp ? n - 1 : n - 2), out = [];
  const turn = (line.turn || '').split(/\s+/).filter(Boolean), tail = stress < n - 1 ? Math.min(1.1, line.len * .12) : 0, hold = line.hold ?? line.len * .42, step = (line.len - hold - tail) / Math.max(1, stress); let at = 0;
  for (let i = 0; i < stress; i++) { const ns = (t[i] || t.at(-1)).split('+'); ns.forEach((x, k) => out.push({ at: at + k * step / ns.length, len: step / ns.length, midi: pitch(x), syl: k === 0, v: vowels(syl[i]) })); at += step; }
  const go = [...(t[stress] || t.at(-1)).split('+'), ...turn], quick = Math.min(hold * .62 / Math.max(1, go.length - 1), .62); // the first note leans in, the middle ones run, the last one is held
  go.forEach((x, k) => { const first = k === 0, end = k === go.length - 1, len = end ? hold - quick * 1.6 * (go.length > 1) - quick * Math.max(0, go.length - 2) : first ? quick * 1.6 : quick; out.push({ at, len, midi: pitch(x), syl: first, v: vowels(syl[stress]), turn: !first }); at += len; });
  if (tail) out.push({ at, len: tail, midi: pitch(line.last || go.at(-1)), syl: true, v: vowels(syl[n - 1]) });
  return out;
}
const glottis = p => { const o = .46, c = .1; return p < o ? .5 * Math.PI / o * Math.sin(Math.PI * p / o) * .5 : p < o + c ? -1.15 * Math.sin(Math.PI * (p - o) / c / 2) * Math.exp(-(p - o) / c * .6) : 0; };
// notes: [{at, len, midi, syl, v}] in seconds. Returns samples; the first note starts `lead` seconds in.
export const LEAD = .06, TRAIL = .35;
export function sing(notes, sr, r, { grit = .5, breath = .05 } = {}) {
  const end = notes.at(-1).at + notes.at(-1).len, n = (end + LEAD + TRAIL) * sr | 0, d = new Float32Array(n), B = 64; let k = 0, ph = 0, m = notes[0].midi - 1.6, amp = 0, vib = 0, drift = 0, dtarget = 0, flip = 1, tilt = 0, low = 0, warm = 0, was = 0;
  const F = [...MOUTH[notes[0].v[0]]], z = F.map(() => [0, 0]), co = F.map(() => [0, 0, 0]); let jit = 1, shim = 1;
  for (let i = 0; i < n; i += B) {
    const t = i / sr - LEAD; while (k < notes.length - 1 && t >= notes[k + 1].at - .012) k++;
    const e = notes[k], into = t - e.at, left = end - t, long = e.len, glide = e.turn ? .018 : .034, dt = B / sr;
    if (r() < dt * 4) dtarget = (r() - .5) * .16; drift += (dtarget - drift) * dt * 5;
    m += (e.midi - m) * (1 - Math.exp(-dt / glide)); // slides between notes, never steps
    const want = into > .28 && long > .5 ? Math.min(1, (into - .28) / .7) : 0; vib += (want - vib) * (1 - Math.exp(-dt / .09));
    const f0 = 440 * 2 ** ((m + drift + vib * .33 * Math.sin(TAU * 5.7 * t) - 69) / 12);
    const dip = e.syl && k > 0 && into < .07 ? .28 + .72 * Math.max(0, into) / .07 : 1, close = !e.turn && notes[k + 1]?.syl && e.at + e.len - t < .035 ? .45 : 1, goal = t < 0 || left <= 0 ? 0 : dip * close * (.78 + .22 * Math.min(1, into / .3)) * Math.min(1, left / .22) * Math.min(1, (t + .02) / .06);
    const v = e.v.length > 1 && into > long * .55 ? e.v[1] : e.v[0], M = MOUTH[v], open = Math.max(1, f0 * 1.03 / M[0]);
    F.forEach((x, q) => { F[q] += (M[q] * (q ? 1 : open) - x) * (1 - Math.exp(-dt / .032)); const R = Math.exp(-Math.PI * WIDE[q] / sr), w = TAU * F[q] / sr; co[q][1] = 2 * R * Math.cos(w); co[q][2] = -R * R; co[q][0] = 1 - co[q][1] - co[q][2]; });
    const rough = grit * Math.min(1, Math.max(.15, (m - notes[0].midi + 4) / 9)) * goal; // the voice tears a little as it climbs
    for (let j = i; j < Math.min(n, i + B); j++) {
      amp += (goal - amp) * .0022; ph += f0 * jit / sr; if (ph >= 1) { ph -= 1; flip = -flip; jit = 1 + (r() - .5) * (.006 + rough * .02); shim = 1 + (r() - .5) * (.05 + rough * .22) + flip * rough * .13; }
      const noise = r() * 2 - 1; low += .4 * (noise - low); let x = glottis(ph) * shim + (noise - low) * (breath + rough * .1) * (ph < .5 ? 1 : .3); tilt += .5 * (x - tilt); const edge = x - was; was = x; x = (tilt * .3 + x * .7 + edge * 14) * amp; // a voice thrown across a room, not hummed
      for (let q = 0; q < 5; q++) { const c = co[q], s = z[q], y = c[0] * x + c[1] * s[0] + c[2] * s[1]; s[1] = s[0]; s[0] = y; if (q === 1) warm = y; x = y; } d[j] = x + warm * .12;
    }
  }
  let a = 0; for (let i = 0; i < n; i++) { a += .012 * (d[i] - a); d[i] -= a; } let p = 1e-6; for (const v of d) p = Math.max(p, Math.abs(v)); for (let i = 0; i < n; i++) d[i] *= .85 / p; return d;
}
