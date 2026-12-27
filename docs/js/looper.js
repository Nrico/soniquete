// Catching what you play and sing, and making it go round.
import { mod, parent, snap, hz } from './theory.js';
let worker, asked = 0; const waiting = new Map();
const listen = m => new Promise((ok, no) => { if (!worker) { worker = new Worker(new URL('hum-worker.js', import.meta.url), { type: 'module' }); worker.onmessage = ({ data }) => { const w = waiting.get(data.id); waiting.delete(data.id); data.error ? w.no(Error(data.error)) : w.ok(data.out); }; } waiting.set(++asked, { ok, no }); worker.postMessage({ id: asked, ...m }); });
const PRE = .12, POST = .15;
let count = 0;

export class Looper {
  constructor(engine) { this.e = engine; this.keyLog = []; this.fix = 0; this.rec = null; this.say = () => {}; this.changed = () => {}; }
  get voiceDelay() { return this.e.outDelay + (this.mic?.delay || 0) + this.fix / 1000; }

  /* ---- keys */
  keyDown(notes, vel, at, sound) { const on = notes.map(midi => ({ midi, vel, on: at, off: null, sound })); this.keyLog.push(...on); while (this.keyLog.length && this.keyLog[0].on < at - 90) this.keyLog.shift(); return on; }
  keyUp(list, at) { for (const n of list) n.off = at; }

  /* ---- record from the next bar, or keep the bars that just went by */
  record(kind, bars) {
    const e = this.e; if (this.rec) { this.cancel(); return; } if (this.full()) return;
    if (!e.playing) e.start(); const now = e.ctx.currentTime, soon = now + Math.max(.6, e.sd * 7); let n0 = Math.ceil(e.stepAt(soon) / e.bar) * e.bar;
    this.rec = { kind, n0, n1: n0 + bars * e.bar, bars }; this.onduck?.(kind === 'voice'); this.changed();
  }
  full() { if (this.e.loops.length < 5) return false; this.say('That’s five loops, which is plenty. Remove one to make room.'); return true; }
  cancel() { this.rec = null; this.onduck?.(false); this.changed(); this.say('Recording stopped. Nothing was added.'); }
  keep(kind, bars) {
    const e = this.e; if (this.rec || this.full()) return false; if (!e.playing) { this.say('Press Play first. Then play or sing, and keep what you like.'); return false; }
    const pos = e.stepAt(e.ctx.currentTime), B = e.bar, late = mod(pos, B) < Math.min(12, B / 2), n1 = (Math.floor(pos / B) + (late ? 0 : 1)) * B, first = Math.ceil(e.anchorN / B) * B;
    while (bars > 1 && n1 - bars * B < first) bars /= 2; const n0 = n1 - bars * B;
    if (n0 < first) { this.say('Play for at least one compás first, then keep it.'); return false; }
    const a = e.timeOf(n0), b = Math.min(e.timeOf(n1), e.ctx.currentTime);
    if (kind === 'keys' ? !this.keyLog.some(k => k.on > a && k.on < b + e.outDelay) : !this.loudEnough(this.mic.grab(a + this.voiceDelay, b))) { this.say(kind === 'keys' ? 'Nothing to keep yet. Play a few notes first.' : 'Nothing to keep yet. Hum or sing something first.'); return false; }
    this.rec = { kind, n0, n1, bars, kept: true }; if (late) this.finish(); else { this.changed(); this.say('Got it. It comes round on the next compás.'); } return true;
  }
  loudEnough(d) { let e = 0; for (const v of d) e += v * v; return Math.sqrt(e / d.length) > .002; }
  // Called just before each look ahead, so a finished take is ready the moment its first bar comes round again.
  tick() { const r = this.rec, e = this.e; if (!r) return; if (!e.playing) { this.rec = null; this.onduck?.(false); this.changed(); return; } if (e.ctx.currentTime > e.timeOf(r.n1) - e.ahead - .07) this.finish(); }
  finish() {
    const r = this.rec, e = this.e; this.rec = null; const base = { id: 'l' + Date.now().toString(36) + count++, kind: r.kind, beats: r.bars * e.bar / 4, phase: mod(r.n0 / 4, r.bars * e.bar / 4), grid: e.stack.triplets ? 3 : 4, phrygian: e.mode === 'phrygian', from: Math.max(r.n1, e.step), level: 1, mute: false, par: parent(e.key, e.mode), bpm: e.bpm, fresh: true, sound: this.sound };
    const L = r.kind === 'keys' ? this.keysTake(base, r) : this.voiceTake(base, r);
    const t1 = e.timeOf(r.n1); setTimeout(() => this.onduck?.(false), Math.max(0, (t1 - e.ctx.currentTime + this.voiceDelay) * 1000));
    if (!L) { this.changed(); return; } e.loops.push(L); this.changed(L);
  }
  keysTake(L, r) {
    const e = this.e, t0 = e.timeOf(r.n0), out = e.outDelay, half = e.sd / 2, build = () => {
      const notes = [], end = t0 + L.beats * 4 * e.sd * 1; const now = e.ctx.currentTime;
      for (const k of this.keyLog) { const at = k.on - out; if (at < t0 - half || at >= end - half * .5) continue; const beat = Math.max(0, (at - t0) / (e.sd * 4)); notes.push({ at: beat, len: Math.min(L.beats, ((k.off ?? now) - k.on) / (e.sd * 4)), midi: k.midi, vel: k.vel }); L.sound = k.sound; }
      return notes;
    };
    L.notes = build(); L.tidy = true; if (!L.notes.length) { this.say('No notes in that one, so nothing was added.'); return null; }
    setTimeout(() => { L.notes = build(); this.changed(L, true); }, Math.max(0, (e.timeOf(r.n1) - e.ctx.currentTime) * 1000) + 60); return L;
  }
  voiceTake(L, r) {
    const e = this.e, mic = this.mic, t0 = e.timeOf(r.n0) + this.voiceDelay, secs = L.beats * 4 * e.sd, sr = e.ctx.sampleRate; if (!mic) return null;
    const make = done => { const d = mic.grab(t0 - PRE, t0 + secs + POST); L.clean = clean(d, sr, L.clean, mic.headphones ? .1 : .16); const b = e.ctx.createBuffer(1, d.length, sr); b.copyToChannel(d, 0); L.buf = b; L.env = envelope(d, sr, PRE, secs); if (done) this.changed(L, true); };
    if (!this.loudEnough(mic.grab(t0, t0 + secs))) { this.say('I couldn’t hear you in that one, so nothing was added. Check the microphone level.'); return null; }
    L.pre = PRE; L.look = this.look || 'Natural'; L.mode = 'voice'; make(false);
    // The last breath of the take is still on its way from the microphone when the loop starts again. Fill it in once it lands.
    const wait = Math.max(0, t0 + secs + POST - e.ctx.currentTime) * 1000 + 90; setTimeout(() => make(true), wait); return L;
  }

  /* ---- what a voice loop can turn into */
  async setMode(L, mode) {
    const e = this.e, sr = L.buf.sampleRate, d = L.buf.getChannelData(0);
    if (mode === 'tuned' && !L.tunedBuf) { L.busy = true; this.changed(L); const out = await listen({ job: 'tuned', d, sr, par: L.par, also: L.phrygian ? L.par + 8 : null }), b = e.ctx.createBuffer(1, d.length, sr); b.copyToChannel(out, 0); L.tunedBuf = b; L.busy = false; }
    if (mode === 'notes' && !L.sung) {
      L.busy = true; this.changed(L); const spb = 60 / L.bpm;
      L.sung = (await listen({ job: 'notes', d, sr })).map(n => ({ at: (n.start - L.pre) / spb, len: Math.max(.2, (n.end - n.start) / spb), midi: snap(Math.round(n.midi), L.par, 'major'), vel: .8 })).filter(n => n.at > -.25 && n.at < L.beats - .1).map(n => ({ ...n, at: Math.max(0, n.at) })); L.busy = false;
      if (!L.sung.length) { L.sung = null; this.say('I couldn’t find clear notes in that one. A steady hum works best.'); this.changed(L); return; }
      L.sound = this.sound;
    }
    L.hush?.(e.ctx.currentTime); L.mode = mode; e.dropGain(L); this.changed(L, true);
  }
}
// Take out rumble, quiet the room between phrases, and bring the singing to a steady level. The numbers from the first pass are reused so nothing jumps.
export function clean(d, sr, s, floorTo) {
  let y = 0; const a = 1 - Math.exp(-2 * Math.PI * 75 / sr); for (let i = 0; i < d.length; i++) { y += a * (d[i] - y); d[i] -= y; }
  const size = sr * .02 | 0, n = Math.ceil(d.length / size), lv = new Float32Array(n); for (let i = 0; i < n; i++) { let e = 0, c = 0; for (let k = i * size; k < Math.min(d.length, (i + 1) * size); k++, c++) e += d[k] * d[k]; lv[i] = Math.sqrt(e / (c || 1)); }
  if (!s) { const q = [...lv].filter(v => v > 0).sort((x, z) => x - z), floor = q[q.length * .1 | 0] || 0, top = q[q.length * .95 | 0] || 0, sung = q.filter(v => v > top * .3), mean = Math.sqrt(sung.reduce((x, v) => x + v * v, 0) / (sung.length || 1)); let pk = 0; for (const v of d) pk = Math.max(pk, Math.abs(v)); s = { gain: Math.min(24, .13 / (mean || 1), .85 / (pk || 1)), open: Math.min(top * .12, floor * 2.5) }; }
  let g = 1; for (let i = 0; i < d.length; i++) { const b = i / size | 0, want = Math.max(lv[b] || 0, lv[b + 1] || 0) > s.open ? 1 : floorTo; g += (want - g) * (want > g ? .01 : .0004); d[i] = Math.max(-1, Math.min(1, d[i] * g * s.gain)); }
  return s;
}
export function envelope(d, sr, pre, secs, n = 160) { const out = [], a = pre * sr, w = secs * sr / n; for (let i = 0; i < n; i++) { let e = 0; for (let k = a + i * w | 0; k < a + (i + 1) * w; k += 4) e += d[k] * d[k] || 0; out.push(Math.min(1, Math.sqrt(e / (w / 4)) * 4)); } return out; }

// Plays six clicks through the speakers and listens for them, to learn how late sound comes back.
export async function measureDelay(e, mic) {
  const ctx = e.ctx, sr = ctx.sampleRate, t0 = ctx.currentTime + .35, n = sr * .03 | 0, chirp = new Float32Array(n), got = []; for (let i = 0; i < n; i++) chirp[i] = Math.sin(2 * Math.PI * (900 * i / sr + 40000 * (i / sr) ** 2)) * Math.sin(Math.PI * i / n);
  const b = ctx.createBuffer(1, n, sr); b.copyToChannel(chirp, 0); for (let k = 0; k < 6; k++) { const s = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = .6; s.buffer = b; s.connect(g).connect(e.tap || ctx.destination); s.start(t0 + k * .5); }
  await new Promise(k => setTimeout(k, 3900)); let en = 0; for (const v of chirp) en += v * v;
  for (let k = 0; k < 6; k++) { const at = t0 + k * .5, d = mic.grab(at, at + .45), step = 2; let best = 0, where = 0; for (let lag = 0; lag + n < d.length; lag += step) { let c = 0, p = 1e-9; for (let i = 0; i < n; i += 2) { c += d[lag + i] * chirp[i]; p += d[lag + i] ** 2; } const q = Math.abs(c) / Math.sqrt(p * en / 2); if (q > best) { best = q; where = lag; } } if (best > .5) got.push(where / sr); }
  got.sort((a, b) => a - b); if (got.length < 4 || got[got.length - 2] - got[1] > .012) return null; return got[got.length >> 1];
}
