// The voice sound: pulling notes toward the tune, and the warmth, space and echo around them.
import { shrink, pitchAt } from './listen.js';

export const SOUNDS = {
  Natural: { tune: 0, warmth: .1, space: 0, echo: 0, wide: 0, about: 'Just you, evened out' },
  Tablao: { tune: 0, warmth: .5, space: .2, echo: 0, wide: .08, about: 'A small wooden stage, close up' },
  Patio: { tune: 0, warmth: .4, space: .4, echo: .05, wide: .2, about: 'White walls and open sky' },
  Cave: { tune: 0, warmth: .6, space: .72, echo: .12, wide: .3, about: 'Rock on every side, like the Sacromonte' },
  Theater: { tune: 0, warmth: .4, space: .9, echo: .2, wide: .5, about: 'A big dark hall' },
  Night: { tune: 0, warmth: .55, space: .85, echo: .55, wide: .8, about: 'Echoes that keep going' }
};
export const KNOBS = [['tune', 'Tune', 'Pulls notes toward the melody'], ['warmth', 'Warmth', 'Fuller and closer'], ['space', 'Space', 'The size of the room'], ['echo', 'Echo', 'Repeats that trail off']];

const HOP = .01;
// The pitch of a take every hundredth of a second. Rests between slices so the page stays responsive.
export async function pitchTrack(d, rate) {
  const s = shrink(d, rate), out = [], n = Math.floor((d.length / rate - .06) / HOP); let t0 = performance.now();
  for (let i = 0; i < n; i++) { out.push(pitchAt(s.data, Math.round(i * HOP * s.rate), s.rate).midi); if (i % 20 === 0 && performance.now() - t0 > 25) { await new Promise(r => setTimeout(r)); t0 = performance.now(); } }
  return out.map((m, i) => { const w = [out[i - 1], m, out[i + 1]].filter(x => x != null).sort((a, b) => a - b); return w.length >= 2 ? w[w.length >> 1] : null; });
}
// Quiet the room between phrases and bring the singing to a steady, comfortable level.
export function tidy(d, rate) {
  const size = Math.floor(rate * .02), n = Math.floor(d.length / size), lv = new Float32Array(n);
  for (let i = 0; i < n; i++) { let e = 0; for (let k = i * size; k < (i + 1) * size; k++) e += d[k] * d[k]; lv[i] = Math.sqrt(e / size); }
  const sorted = [...lv].sort((a, b) => a - b), floor = sorted[Math.floor(n * .1)] || 0, top = sorted[Math.floor(n * .95)] || 0, open = Math.min(top * .12, floor * 2.5);
  const sung = [...lv].filter(v => v > top * .3), mean = Math.sqrt(sung.reduce((a, v) => a + v * v, 0) / (sung.length || 1)), gain = mean > .0004 ? Math.min(40, .11 / mean) : 1, out = new Float32Array(d.length);
  let g = 0; for (let i = 0; i < d.length; i++) { const b = Math.min(n - 1, Math.floor(i / size)), want = Math.max(lv[b] || 0, lv[b + 1] || 0) > open ? 1 : .12; g += (want - g) * (want > g ? .01 : .0004); out[i] = Math.max(-1, Math.min(1, d[i] * g * gain)); }
  return out;
}
// Shift the pitch by re-laying the voice's own cycles closer together or further apart, so it still sounds like the singer.
// goal(seconds, midi) gives the note that belongs there, or null to leave it alone.
export function retune(d, rate, track, goal, amount) {
  if (!amount || !track.length) return d;
  const move = new Float32Array(track.length); let now = 0;
  track.forEach((m, i) => { let want = 0; if (m !== null) { const g = goal(i * HOP + .02, m); if (g !== null && Math.abs(g - m) < 3) want = (g - m) * amount; } now += (want - now) * (m === null ? .5 : .1 + amount * .14); move[i] = now; });
  const at = t => Math.min(track.length - 1, Math.max(0, Math.round((t / rate - .02) / HOP))), marks = [];
  for (let p = 0; p < d.length;) {
    const m = track[at(p)], T = m === null ? rate * .008 : rate / (440 * 2 ** ((m - 69) / 12)); let best = Math.round(p);
    if (m !== null) { const r = Math.floor(T * .2); for (let i = Math.max(0, best - r); i <= Math.min(d.length - 1, best + r); i++) if (d[i] > d[best]) best = i; }
    if (marks.length && best <= marks.at(-1).x) best = marks.at(-1).x + Math.ceil(T * .8);
    marks.push({ x: best, T, sung: m !== null }); p = best + T;
  }
  const out = new Float32Array(d.length), sum = new Float32Array(d.length);
  for (let t = marks[0].x, k = 0; t < d.length;) {
    while (k < marks.length - 1 && Math.abs(marks[k + 1].x - t) <= Math.abs(marks[k].x - t)) k++;
    const g = marks[k], T = Math.round(g.T), c = Math.round(t);
    for (let i = -T; i <= T; i++) { const a = g.x + i, b = c + i; if (a < 0 || a >= d.length || b < 0 || b >= d.length) continue; const w = .5 + .5 * Math.cos(Math.PI * i / T); out[b] += d[a] * w; sum[b] += w; }
    t += g.sung ? g.T / 2 ** (move[at(t)] / 12) : g.T;
  }
  for (let i = 0; i < out.length; i++) if (sum[i] > .3) out[i] /= sum[i];
  return out;
}
// The nearest note of a key, for songs whose melody we don't know.
export function nearestInKey(key) {
  const steps = (key.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]).map(s => (s + key.tonic) % 12);
  if (key.also != null) steps.push((key.also % 12 + 12) % 12);
  return (t, m) => { let best = null; for (let n = Math.floor(m) - 2; n <= m + 3; n++) if (steps.includes((n % 12 + 12) % 12) && (best === null || Math.abs(n - m) < Math.abs(best - m))) best = n; return best; };
}
// Everything after tuning. Works the same live, on playback and when saving.
export class Channel {
  constructor(ctx, out) {
    this.ctx = ctx; const N = (k, set = {}) => { const n = ctx['create' + k](); for (const p in set) n[p] instanceof AudioParam ? n[p].value = set[p] : n[p] = set[p]; return n; };
    this.input = N('Gain'); this.out = N('Gain'); this.out.connect(out); this.lfos = [];
    const low = N('BiquadFilter', { type: 'highpass', frequency: 85 }), squash = N('DynamicsCompressor', { threshold: -24, ratio: 3, attack: .006, release: .18, knee: 12 });
    this.body = N('BiquadFilter', { type: 'peaking', frequency: 210, Q: .8 }); this.box = N('BiquadFilter', { type: 'peaking', frequency: 420, Q: 1.1 }); this.air = N('BiquadFilter', { type: 'highshelf', frequency: 6500 });
    this.input.connect(low).connect(this.body).connect(this.box).connect(this.air).connect(squash).connect(this.out);
    const room = N('Convolver'), len = Math.floor(ctx.sampleRate * 2.4), ir = ctx.createBuffer(2, len, ctx.sampleRate), pre = N('Delay', { delayTime: .018 });
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { const q = i / len; lp += (.6 - .45 * q) * (Math.random() * 2 - 1 - lp); d[i] = lp * (1 - q) ** 3.5; } }
    room.buffer = ir; this.send = N('Gain'); squash.connect(this.send).connect(pre).connect(room).connect(this.out);
    const delay = N('Delay', { delayTime: .34 }), again = N('Gain', { gain: .38 }), dull = N('BiquadFilter', { frequency: 2600 }); this.echo = N('Gain');
    squash.connect(this.echo).connect(delay).connect(dull).connect(this.out); dull.connect(again).connect(delay); dull.connect(this.send);
    this.sides = [[.016, -.75, .31], [.024, .75, .23]].map(([s, side, hz]) => { const d = N('Delay', { delayTime: s }), g = N('Gain'), p = N('StereoPanner', { pan: side }), l = N('Oscillator', { frequency: hz }), a = N('Gain', { gain: .0015 }); l.connect(a).connect(d.delayTime); l.start(); this.lfos.push(l); squash.connect(d).connect(g).connect(p).connect(this.out); return g; });
  }
  set(s, now) {
    const t = this.ctx.currentTime, to = (p, v) => now ? p.value = v : p.setTargetAtTime(v, t, .03);
    to(this.body.gain, s.warmth * 5); to(this.box.gain, -s.warmth * 3.5); to(this.air.gain, s.wide * 3 + s.warmth * 1.5);
    to(this.send.gain, s.space ** 1.4 * 1.5); to(this.echo.gain, s.echo * .75); this.sides.forEach(g => to(g.gain, s.wide * .45));
  }
  close() { this.lfos.forEach(l => l.stop()); this.input.disconnect(); this.out.disconnect(); }
}
