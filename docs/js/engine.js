// The band. One clock schedules everything a moment ahead on the audio clock, so layers and loops can't drift apart.
// The same engine plays live and renders the audio file.
import { parseChord, voicings, chordName, mod, parent } from './theory.js';
import { hits, tune, due, chordsOf, VEL } from './compas.js';
import { shape, stringFor, isGuitar } from './guitar.js';
import { lay, sing, words, LEAD } from './cante.js';
import { HANDS } from './hands.js';
import { drum, isNote, space, rng } from './kit.js';
import { play, noteBuffer } from './instruments.js';
import { Channel, SOUNDS } from './voice.js';

export const LAYERS = ['palmas', 'cajon', 'guitar', 'bass', 'cante'];
const AHEAD = .18, FAR = .45, FADE = .014;
// Where the weight falls, and what each count is called. Bulerías and their cousins are counted from 12; a seguiriya is five uneven beats.
export const COMPAS = {
  solea: { beats: 12, names: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'], strong: [2, 5, 7, 9, 11] },
  buleria: { beats: 12, names: ['12', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'], strong: [0, 3, 6, 8, 10] },
  seguiriya: { beats: 12, names: ['1', '', '2', '', '3', '', '', '4', '', '', '5', ''], strong: [0, 2, 4, 7, 10] },
  nana: { beats: 12, names: ['1', '2', '3', '1', '2', '3', '1', '2', '3', '1', '2', '3'], strong: [0, 3, 6, 9] },
  tangos: { beats: 4, names: ['1', '2', '3', '4'], strong: [1, 2, 3] }, rumba: { beats: 4, names: ['1', '2', '3', '4'], strong: [0, 3] }
};
export const barOf = stack => COMPAS[stack.compas].beats * 4;

const curve = (() => { const n = 4097, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1) * 2 - 1) * 4, a = Math.abs(x); c[i] = Math.sign(x) * (a < .7 ? a : .7 + .26 * Math.tanh((a - .7) / .26)); } return c; })();
const buffers = new Map(); // drums, weather and rooms, shared between the live band and the file renderer
function made(ctx, key, fn) { key += '@' + ctx.sampleRate; if (!buffers.has(key)) { let d = fn(ctx.sampleRate); if (!Array.isArray(d)) d = [d]; const b = new AudioBuffer({ numberOfChannels: d.length, length: d[0].length, sampleRate: ctx.sampleRate }); d.forEach((x, i) => b.copyToChannel(x, i)); buffers.set(key, b); } return buffers.get(key); }
const ROOMS = { tablao: [.7, { bright: .55, pre: .004, dense: 4 }], patio: [1.2, { bright: .75, pre: .012 }], cueva: [2.4, { bright: .4, pre: .016 }], teatro: [3.6, { bright: .5, pre: .03 }], sky: [7, { bright: .38, pre: .04, dense: 2.4 }] };
const TURNS = 34, sung = new Map(), asked = new Set(); let helper; // the guide voice's lines, kept while they are in use
const keepLine = (key, d, sr) => { const b = new AudioBuffer({ length: d.length, sampleRate: sr, numberOfChannels: 1 }); b.copyToChannel(d, 0); sung.set(key, b); if (sung.size > TURNS) sung.delete(sung.keys().next().value); return b; };

export function chordList(stack, prog, key) {
  const shift = mod(key - stack.home + 3, 12) - 3; let at = 0; // the capo goes up to eight frets, or the strings come down up to three
  const list = chordsOf(stack.progs[prog]).map(([name, beats]) => { const c = parseChord(name.replace('+', '').replace('F#t', 'F#7').replace('E9', 'E7')), o = { ...c, at, len: beats * 4, name: chordName(c, shift), strings: shape(name, shift), shift }; at += beats * 4; return o; });
  const shapes = voicings(list, 62); list.forEach((c, k) => { c.shape = shapes[k].map(n => n + shift); c.pcs = [...new Set([...c.steps.map(x => mod(c.root + x + shift, 12)), ...c.strings.filter(x => x != null).map(x => mod(x, 12))])]; });
  return { list, total: at, shift };
}

export class Engine {
  constructor(ctx, levels = {}) {
    this.ctx = ctx; this.levels = levels; this.playing = false; this.step = 0; this.loops = []; this.heard = []; this.log = null; this.pending = []; this.fresh = new Set(LAYERS); this.from = 0; this.jaleo = true;
    const G = (v = 1) => { const g = ctx.createGain(); g.gain.value = v; return g; };
    this.master = G(.9); this.sum = G(1); this.stackOut = G(.75); this.trim = G(1); this.stackOut.connect(this.sum);
    const glue = ctx.createDynamicsCompressor(); glue.threshold.value = -16; glue.knee.value = 10; glue.ratio.value = 2.2; glue.attack.value = .012; glue.release.value = .16;
    const limit = ctx.createDynamicsCompressor(); limit.threshold.value = -5; limit.knee.value = 2; limit.ratio.value = 20; limit.attack.value = .002; limit.release.value = .12;
    const pre = G(.25), edge = ctx.createWaveShaper(); edge.curve = curve; // the last stop: nothing louder than .96 gets out
    this.sum.connect(glue).connect(limit).connect(this.master).connect(pre).connect(edge); this.out = edge; edge.connect(ctx.destination); this.pre = pre;
    // rooms, echo and a chorus that everyone shares
    this.room = ctx.createConvolver(); this.room.normalize = false; this.roomIn = G(1); this.roomIn.connect(this.room).connect(this.sum);
    this.echoIn = G(1); this.echoTime = ctx.createDelay(3); const again = G(.42), dull = ctx.createBiquadFilter(), thin = ctx.createBiquadFilter(); dull.frequency.value = 2800; thin.type = 'highpass'; thin.frequency.value = 260;
    this.echoAgain = again; this.echoIn.connect(this.echoTime).connect(dull).connect(thin); thin.connect(again).connect(this.echoTime); const eo = G(.8); thin.connect(eo).connect(this.sum); const er = G(.25); thin.connect(er).connect(this.roomIn);
    this.chorusIn = G(1); [[.013, .55, -.8, .6], [.019, .43, .8, .5]].forEach(([d, r, p, a]) => { const dl = ctx.createDelay(.1), o = ctx.createOscillator(), dg = G(.0028), pan = ctx.createStereoPanner(), g = G(a); dl.delayTime.value = d; o.frequency.value = r; pan.pan.value = p; o.connect(dg).connect(dl.delayTime); o.start(); this.chorusIn.connect(dl).connect(g).connect(pan).connect(this.sum); });
    // old-tape wobble, pitch strip
    this.wow = G(0); const w1 = ctx.createOscillator(), w2 = ctx.createOscillator(), w2g = G(.4); w1.frequency.value = .55; w2.frequency.value = 5.3; w1.connect(this.wow); w2.connect(w2g).connect(this.wow); w1.start(); w2.start();
    this.bend = ctx.createConstantSource(); this.bend.offset.value = 0; this.bend.start();
    this.tone = ctx.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = 20000; this.tone.Q.value = .4; this.tone.connect(this.trim).connect(this.stackOut);
    this.layer = {}; for (const l of LAYERS) { const vol = G(1), on = G(1), duck = G(1), room = G(0), echo = G(0), chorus = G(0); if (l === 'guitar') { const nails = ctx.createBiquadFilter(); nails.type = 'peaking'; nails.frequency.value = 2900; nails.Q.value = .6; nails.gain.value = 6; vol.connect(nails).connect(on); } else vol.connect(on); on.connect(duck).connect(this.tone); duck.connect(room).connect(this.roomIn); duck.connect(echo).connect(this.echoIn); duck.connect(chorus).connect(this.chorusIn); this.layer[l] = { in: vol, vol, on, duck, room, echo, chorus, bus: null }; }
    this.shout = G(1); this.shout.connect(this.sum); const sr = G(.35); this.shout.connect(sr).connect(this.roomIn); this.keys = this.strip(G); this.loopKeys = this.strip(G); this.voices = {}; this.live = []; this.keyLevels = {}; this.voiceVol = G(1); this.voiceVol.connect(this.sum);
    this.on = {}; this.opt = {}; this.vol = {}; for (const l of LAYERS) { this.on[l] = true; this.opt[l] = 0; this.vol[l] = 1; }
  }
  strip(G) { const s = { in: G(1), vol: G(1), room: G(.25), echo: G(.12), chorus: G(.2) }; s.in.connect(s.vol).connect(this.sum); s.vol.connect(s.room).connect(this.roomIn); s.vol.connect(s.echo).connect(this.echoIn); s.vol.connect(s.chorus).connect(this.chorusIn); return s; }

  /* ---- where we are */
  get sd() { return 60 / this.bpm / 4; }
  timeOf(n) { return this.anchorT + (n - this.anchorN) * this.sd; }
  stepAt(t) { return this.anchorN + (t - this.anchorT) / this.sd; }
  beatAt(t) { return this.stepAt(t) / 4; }
  get bar() { return barOf(this.stack); } // sixteenths in one compás
  get cycle() { return this.prog.total; } // sixteenths in the chord cycle
  chordAt(n) { const p = mod(n - this.from, this.cycle); return this.prog.list.find(c => p >= c.at && p < c.at + c.len); }
  // When the listener hears something compared with when it was asked for.
  get outDelay() { const c = this.ctx; return (c.outputLatency || 0) + (c.baseLatency || 0); }

  /* ---- choosing a stack */
  // how: 'now' starts it fresh; 'keep' slides it under the loops already playing, at their speed and key.
  setStack(stack, { bpm = stack.bpm, key = stack.key, prog = 0, opt = {}, on = {}, vol = {}, how = 'now' } = {}) {
    const go = (t, n = 0) => {
      this.stack = stack; this.from = n; this.key = key; this.mode = stack.mode; this.setProg(prog);
      for (const l of LAYERS) { this.opt[l] = opt[l] ?? 0; this.on[l] = on[l] ?? !(stack.off || []).includes(l); this.vol[l] = vol[l] ?? 1; const L = this.layer[l]; this.fresh.add(l); L.on.gain.cancelScheduledValues(t); L.on.gain.setValueAtTime(this.on[l] ? 1 : 0, t); L.vol.gain.cancelScheduledValues(t); L.vol.gain.setValueAtTime(this.vol[l], t); L.duck.gain.cancelScheduledValues(t); L.duck.gain.setValueAtTime(1, t); }
      this.room.buffer = made(this.ctx, 'room-' + stack.room, sr => space(sr, ...ROOMS[stack.room]));
      this.tone.frequency.setValueAtTime(stack.tone || 20000, t); this.trim.gain.setValueAtTime(this.levels[stack.id]?.trim ?? 1, t);
      this.keySound = stack.keys; this.warm();
    };
    if (how === 'keep' && this.playing) { this.pending = this.pending.filter(p => p.kind !== 'stack'); this.pending.push({ kind: 'stack', every: Math.max(this.bar, barOf(stack)), go }); return; }
    const now = this.ctx.currentTime, was = this.playing; this.pending = [];
    if (this.stack) this.silence(now, .06);
    this.bpm = bpm; go(now + .05); this.setEcho(now); if (was) this.start();
  }
  setEcho(t) { this.echoTime.delayTime.cancelScheduledValues(t); this.echoTime.delayTime.setTargetAtTime(Math.min(2.9, (this.stack.echo || 8) * this.sd), t, .02); }
  setProg(i) { this.progIndex = i; this.prog = chordList(this.stack, i, this.key); }
  // Work the sounds out before they're needed, resting often enough that whatever is playing never stumbles.
  jobs(stack = this.stack, key = this.key, prog = this.progIndex) {
    const c = this.ctx, out = [() => made(c, 'room-' + stack.room, sr => space(sr, ...ROOMS[stack.room]))], have = new Set(), P = chordList(stack, prog, key);
    for (const v of Object.values(stack.kit)) if (!v.rec) out.push(() => made(c, 'd-' + v.id, sr => drum(v.id, sr)));
    const want = (i, m) => { const k = i + (isGuitar(i) ? m : Math.round(m / 3) * 3); if ((isNote(i) || isGuitar(i)) && !have.has(k)) { have.add(k); out.push(() => noteBuffer(c, i, m)); } };
    for (const o of stack.guitar) { if (o.g) for (const x of P.list) x.strings.forEach(m => m != null && want(o.i || 'guitar', m)); if (o.f) for (const e of tune(o.f).ev) for (const m of e.notes) want(o.fi || 'picado', m + P.shift + (o.up || 0)); if (o.pad) for (const x of P.list) x.shape.forEach(m => want(o.pad, m)); }
    for (const o of stack.bass) for (let m = 28; m <= 52; m += 3) want(o.i, m); return out;
  }
  warm() { for (const j of this.jobs()) j(); }
  async prepare(stack, key, prog = 0) { let t = performance.now(); for (const j of this.jobs(stack, key, prog)) { j(); if (performance.now() - t > 14) { await new Promise(k => setTimeout(k)); t = performance.now(); } } }

  /* ---- play and stop */
  start(at = this.ctx.currentTime + .07) { this.anchorT = at; this.anchorN = 0; this.step = 0; this.from = 0; this.strings = []; this.playing = true; this.woke = undefined; this.ahead = AHEAD; for (const l of LAYERS) this.fresh.add(l); this.tick(); }
  stop() { if (!this.playing) return; this.playing = false; const now = this.ctx.currentTime; this.silence(now, .18); const waiting = this.pending; this.pending = []; for (const p of waiting) p.go(now + .2, 0); }
  silence(t, fade) { for (const l of LAYERS) this.endBus(l, t, fade); for (const L of this.loops) L.hush?.(t); for (const v of this.loopVoices || []) v.release(Math.max(t, this.ctx.currentTime)); this.loopVoices = []; this.heard = this.heard.filter(h => h.t < t); }
  endBus(l, t, fade) { const b = this.layer[l].bus; if (!b) return; this.layer[l].bus = null; b.g.gain.cancelScheduledValues(t); b.g.gain.setValueAtTime(1, t); b.g.gain.linearRampToValueAtTime(0, t + fade); b.air?.forEach(s => { try { s.stop(t + fade + .05); } catch { /* over */ } }); if (this.ctx.startRendering) return; setTimeout(() => b.g.disconnect(), (t - this.ctx.currentTime + fade + .3) * 1000); }
  setBpm(bpm) { if (this.playing) { this.anchorT = this.timeOf(this.step); this.anchorN = this.step; } this.bpm = bpm; this.setEcho(this.ctx.currentTime); }
  async setKey(key) { const s = this.stack; if (this.playing) await this.prepare(s, key, this.progIndex); if (s === this.stack) this.later('key', () => { this.key = key; this.setProg(this.progIndex); this.fresh.add('cante'); }); }
  async pickProg(i) { const s = this.stack; if (this.playing) await this.prepare(s, this.key, i); if (s === this.stack) this.later('prog', (t, n) => { this.setProg(i); this.from = n; this.fresh.add('cante'); }); }
  pickOption(l, i) { this.want = { ...this.want, [l]: i }; this.later('opt-' + l, () => { this.opt[l] = i; delete this.want[l]; this.fresh.add(l); }); }
  later(kind, go) { if (!this.playing) { go(); return; } this.pending = this.pending.filter(p => p.kind !== kind); this.pending.push({ kind, every: kind === 'prog' || kind === 'key' ? this.bar : [this.bar, this.bar / 2, this.bar / 4].find(b => b * this.sd <= 2.6 && b % 4 === 0) || this.bar / 4, go }); }
  // On and off land on the next beat, so a change always sounds meant.
  setOn(l, on) { this.on[l] = on; const now = this.ctx.currentTime, g = this.layer[l].on.gain; let t = now + .01; if (this.playing) { const n = Math.ceil((this.stepAt(now + .02)) / 4) * 4; t = Math.max(t, this.timeOf(n) - .004); } g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(on ? 1 : 0, t + .008); return t; }
  setVol(l, v) { this.vol[l] = v; this.layer[l].vol.gain.setTargetAtTime(v, this.ctx.currentTime, .02); }

  /* ---- the clock */
  // It normally looks 0.18 s ahead. After a slow wake-up it looks further for a while, so a busy computer doesn't drop beats.
  brace(s) { this.ahead = Math.min(FAR, Math.max(this.ahead, s)); }
  tick(until) {
    if (!this.playing) return; const now = this.ctx.currentTime;
    if (until === undefined) { const gap = now - (this.woke ?? now); this.woke = now; this.ahead = Math.max(AHEAD, this.ahead - gap * .02); if (gap > .07) this.brace(gap * 2 + .1); until = now + this.ahead; }
    while (this.timeOf(this.step) < now - .03 && !this.ctx.startRendering) { this.step++; this.skipped = (this.skipped || 0) + 1; } // the computer napped: rejoin on the grid
    while (this.timeOf(this.step) < until) { this.play16(this.step, this.timeOf(this.step)); this.step++; }
    while (this.heard.length && this.heard[0].t < now - 1) this.heard.shift();
  }
  note(t, layer, n, extra) { this.heard.push({ t, layer, n, ...extra }); this.log?.push({ t, layer, n, ...extra }); }
  play16(n, grid) {
    const waiting = this.pending.filter(p => n % p.every === 0); if (waiting.length) { this.pending = this.pending.filter(p => !waiting.includes(p)); waiting.forEach(p => p.go(grid, n)); this.changed?.(); }
    if (n % 8 === 0) this.prepareVoice();
    const r = rng(n * 7919 + 13), pos = mod(n - this.from, 1 << 30);
    for (const l of LAYERS) {
      const L = this.layer[l], o = this.stack[l][this.opt[l]] || this.stack[l][0], fresh = this.fresh.has(l);
      if (fresh) { this.endBus(l, grid, l === 'cante' ? .2 : .05); const g = this.ctx.createGain(); g.gain.value = this.levels[this.stack.id]?.[l]?.[this.opt[l]] ?? 1; const bus = this.ctx.createGain(); g.connect(bus).connect(L.in); L.bus = { g: bus, in: g }; for (const k of ['room', 'echo', 'chorus']) L[k].gain.setTargetAtTime(o[k] ?? (k === 'room' ? .22 : 0), grid, .01); this.fresh.delete(l); if (l === 'guitar') this.strings = []; }
      this['do_' + l](o, L, { n, pos, grid, r, fresh });
    }
    if (this.jaleo && this.on.palmas) this.maybeShout(n, grid, r);
    this.playLoops(n, grid);
  }
  /* ---- hands, feet and cajón */
  hit(name, t, vel, L, r) {
    const k = this.stack.kit[name]; if (!k) return; const crowd = k.crowd || 1;
    for (let c = 0; c < crowd; c++) { // a line of clappers is never quite together, and each stands somewhere else
      const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), set = k.rec && HANDS[k.rec]; s.buffer = k.rec ? set?.[k.n ?? r() * set.length | 0] : made(this.ctx, 'd-' + k.id, sr => drum(k.id, sr)); if (!s.buffer) return;
      s.playbackRate.value = (k.rate || 1) * (1 + (r() - .5) * (k.rec ? .06 : .02) + c * .035); g.gain.setValueAtTime(vel * (k.level ?? 1) * (c ? .7 : 1), t); const p = this.ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, (k.pan || 0) + (c ? (c % 2 ? -.5 : .5) * (.6 + c * .2) : 0)));
      s.connect(g).connect(p).connect(L.bus.in); s.start(t + (c ? r() * .011 : 0)); s.onended = () => p.disconnect();
    }
  }
  beatHits(layer, o, L, { n, pos, grid, r }) {
    for (const [name, pat] of Object.entries(o.p)) for (const e of due(hits(pat), pos)) {
      const v = VEL[e.c]; if (!v) continue; if (o.breathe && v < .6 && r() < o.breathe) continue; // players leave some of the quiet ones out
      const exact = grid + e.off * this.sd, at = exact + (r() - .4) * (this.stack.loose ?? .005), vel = v * (.88 + r() * .2); this.hit(name, at, vel, L, r); this.note(at, layer, n, { name, vel, exact });
    }
  }
  do_palmas(o, L, x) { this.beatHits('palmas', o, L, x); }
  do_cajon(o, L, x) {
    this.beatHits('cajon', o, L, x);
    if (this.stack.pump && this.on.cajon) for (const e of due(hits(o.p.k || '.'), x.pos)) { const t = x.grid + e.off * this.sd; for (const l of ['bass', 'guitar']) { const g = this.layer[l].duck.gain; g.cancelScheduledValues(t); g.setTargetAtTime(1 - this.stack.pump, t, .006); g.setTargetAtTime(1, t + .05, this.sd * .9); } }
  }
  // Someone calls out as a compás closes, now and then. ole() is also the pad, and the answer when you finish a phrase.
  maybeShout(n, t, r) { const C = COMPAS[this.stack.compas], s = mod(n - this.from, this.bar) / 4; if (s !== C.strong.at(-1) - (C.beats === 12 ? 0 : 1) || mod(Math.floor((n - this.from) / this.bar), C.beats === 12 ? 2 : 8) || r() > .5 || t - (this.lastShout || -9) < 7) return; this.ole(t + .5 * this.sd * r(), .5, r); }
  ole(t = this.ctx.currentTime, vel = .8, r = Math.random) { const set = HANDS.jaleo; if (!set?.length) return; let i = r() * set.length | 0; if (i === this.lastOle) i = (i + 1) % set.length; this.lastOle = i; this.lastShout = t; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), p = this.ctx.createStereoPanner(); s.buffer = set[i]; g.gain.value = vel * .55; p.pan.value = r() * 1.2 - .6; s.connect(g).connect(p).connect(this.shout); s.start(t); s.onended = () => p.disconnect(); this.note(t, 'jaleo', this.step, {}); }

  /* ---- guitar: a shape in the left hand, a pattern in the right */
  pluck(i, m, t, vel, id, L, n, dur) {
    const was = this.strings[i]; if (was && was.end > t) was.release(t); const v = play(this.ctx, id, m, t, dur ?? null, vel, L.bus.in); this.strings[i] = v; this.note(t, 'guitar', n, { midi: m, vel }); return v;
  }
  strum(c, t, vel, down, L, n, id, only = 6) { const s = c.strings.map((m, i) => [i, m]).filter(x => x[1] != null), set = down ? s.slice(-only) : s.slice(-Math.min(4, only)).reverse(), gap = (down ? .0075 : .006) + (1 - vel) * .005; set.forEach(([i, m], k) => this.pluck(i, m, t + k * gap, vel * (.8 + .2 * (down ? k / set.length : 1 - k / set.length * .6)), id, L, n)); }
  damp(t) { this.strings.forEach(v => v && v.end > t && v.release(t)); }
  tap(t, vel, L) { const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = made(this.ctx, 'd-golpe', sr => drum('golpe', sr)); g.gain.value = vel * .5; s.connect(g).connect(L.bus.in); s.start(t); s.onended = () => g.disconnect(); }
  do_guitar(o, L, { n, pos, grid, r, fresh }) {
    const c = this.chordAt(n), sd = this.sd, id = o.i || 'guitar', loose = () => (r() - .5) * (this.stack.loose ?? .005), into = mod(n - this.from, this.cycle) - c.at;
    if (o.pad && (into === 0 || fresh)) for (const m of c.shape) { play(this.ctx, o.pad, m, grid, (c.len - into) * sd, .62, L.bus.in); this.note(grid, 'guitar', n, { midi: m, vel: .4, pad: 1 }); }
    if (o.g) for (const e of due(hits(o.g), pos)) {
      const t = grid + e.off * sd + loose(), s = c.strings, low = s.findIndex(m => m != null), beat = sd * 4, w = .92 + r() * .14;
      if (e.c >= '1' && e.c <= '6') { let i = 6 - e.c; while (i > 0 && s[i] == null) i++; if (s[i] != null) this.pluck(i, s[i], t, .62 * w, id, L, n); }
      else if (e.c === 'b') this.pluck(low, s[low], t, .82 * w, 'pulgar', L, n); else if (e.c === 'B') { const i = s.findIndex((m, k) => k > low && m != null); this.pluck(i, s[i], t, .74 * w, 'pulgar', L, n); }
      else if (e.c === 'D') this.strum(c, t, .95 * w, true, L, n, id); else if (e.c === 'd') this.strum(c, t, .6 * w, true, L, n, id, 4); else if (e.c === 'U') this.strum(c, t, .74 * w, false, L, n, id); else if (e.c === 'u') this.strum(c, t, .46 * w, false, L, n, id, 3);
      else if (e.c === 'G') { this.strum(c, t, 1 * w, true, L, n, id); this.tap(t, .8, L); } else if (e.c === 'g') this.tap(t, .75 * w, L);
      else if (e.c === 'R' || e.c === 'r') { const k = e.c === 'R' ? 4 : 3, slot = Math.min(e.len * beat, .42); for (let q = 0; q < k; q++) this.strum(c, t + slot * q / k, (.52 + .13 * q) * w, q % 2 === 0 || k === 4, L, n, id, q === k - 1 ? 6 : 4); } // the fingers fan out one after another
      else if (e.c === '*') { this.damp(t); const b = this.ctx.createBufferSource(), g = this.ctx.createGain(); b.buffer = made(this.ctx, 'd-chop', sr => drum('chop', sr)); g.gain.value = .3 * w; b.connect(g).connect(L.bus.in); b.start(t); b.onended = () => g.disconnect(); this.note(t, 'guitar', n, { midi: s[low] + 12, vel: .3 }); } else if (e.c === '_') this.damp(t);
    }
    if (o.f) for (const e of due(tune(o.f), pos)) { const t = grid + e.off * sd + loose(); for (const w of e.notes) { const m = w + this.prog.shift + (o.up || 0); this.pluck(stringFor(m, this.prog.shift), m, t, e.vel * (.93 + r() * .12), o.fi || 'picado', L, n); } }
  }
  bassNote(what, chord, n) {
    const low = m => { while (m > 43) m -= 12; while (m < 31) m += 12; return m; }, root = low(chord.bass + chord.shift + 36), iv = k => { const s = chord.steps.map(x => x % 12); return k === 3 ? s.find(x => x >= 3 && x <= 5) ?? 4 : s.find(x => x >= 6 && x <= 8) ?? 7; };
    if (what === 'O') return root + 12; if (what === 'F') return root + iv(5) > 46 ? root + iv(5) - 12 : root + iv(5); if (what === 'T') return root + iv(3);
    if (what === 'A') { const next = this.chordAt(n + chord.at + chord.len - mod(n - this.from, this.cycle)), to = low(next.bass + next.shift + 36); return to > root ? to - 1 : to + 1; }
    return root;
  }
  do_bass(o, L, { n, pos, grid, r }) { const c = this.chordAt(n); for (const e of due(hits(o.l), pos)) { const t = grid + e.off * this.sd, m = this.bassNote(e.c.toUpperCase(), c, n), vel = (e.c === e.c.toLowerCase() ? .6 : .82) * (.94 + r() * .1); play(this.ctx, o.i, m, t, Math.max(.06, e.len * this.sd * 4 * (o.gate || .94)), vel, L.bus.in); this.note(t, 'bass', n, { midi: m, vel, dur: e.len }); } }

  /* ---- the guide voice */
  linesOf(o) { return o.verse ? this.progIndex === 1 ? this.stack.verse : null : o.lines; }
  spanOf(o) { return o.verse ? this.cycle : o.len * 4; }
  do_cante(o, L, { n, pos, grid }) {
    if (!this.on.cante) return; const lines = this.linesOf(o); if (!lines) return; const p = mod(pos, this.spanOf(o));
    for (const line of lines) { const at = Math.floor(line.at * 4 + 1e-6); if (at !== p) continue;
      const t = grid + (line.at * 4 - at) * this.sd, b = this.voiceLine(line), s = this.ctx.createBufferSource(), late = Math.max(0, this.ctx.currentTime - (t - LEAD)); s.buffer = b; s.connect(L.bus.in); if (late < b.duration) s.start(t - LEAD + late, late); (L.bus.air ||= []).push(s); this.note(t, 'cante', n, { words: line.w }); }
  }
  // Ask a helper for the lines ahead of time, so singing them never holds up the band.
  prepareVoice() {
    if (this.ctx.startRendering || !this.stack) return; const lines = this.linesOf(this.stack.cante[this.want?.cante ?? this.opt.cante]) || []; if (!this.on.cante && !this.want?.cante) return;
    for (const line of lines) { const [key, notes, sr, seed, how] = this.voiceJob(line); if (sung.has(key) || asked.has(key)) continue; asked.add(key); helper ||= Object.assign(new Worker(new URL('voice-worker.js', import.meta.url), { type: 'module' }), { onmessage: ({ data }) => { asked.delete(data.key); keepLine(data.key, data.d, data.sr); } }); helper.postMessage({ key, notes, sr, seed, how }); }
  }
  voiceJob(line) { const spb = this.sd * 4, up = this.prog.shift + (this.stack.sing || 0) + (this.stack.up || 0), sr = this.ctx.sampleRate; return [[line.w, line.t, line.turn, line.len, line.at, Math.round(spb * 1e4), up, sr].join('|'), lay(line).map(x => ({ ...x, at: x.at * spb, len: x.len * spb, midi: x.midi + up })), sr, line.w.length * 99 + (line.at | 0), { grit: this.stack.grit ?? .5 }]; }
  voiceLine(line) { const [key, notes, sr, seed, how] = this.voiceJob(line); return sung.get(key) || keepLine(key, sing(notes, sr, rng(seed), how), sr); }
  // The words being sung now, and whether the voice is leaving room for you.
  lineAt(n) {
    const verse = this.progIndex === 1 && this.stack.verse, o = this.stack.cante[this.opt.cante], call = !verse && this.on.cante && !o.verse; if (!verse && !call) return null;
    const lines = verse || o.lines, span = verse ? this.cycle : o.len * 4, p = mod(n - this.from, span) / 4, i = lines.findIndex(l => p >= l.at - 1 && p < l.at + l.len + .3); if (i < 0) return { rest: true, call }; return { line: lines[i], into: p - lines[i].at, verse: !!verse, i };
  }

  /* ---- your loops */
  look(name) { if (!this.voices[name]) { const c = new Channel(this.ctx, this.voiceVol); c.set(SOUNDS[name], true); this.voices[name] = c; } return this.voices[name].input; }
  playLoops(n, t) {
    for (const L of this.loops) {
      if (n < (L.from || 0)) continue; const pos = mod(n / 4 - L.phase, L.beats);
      if (L.kind === 'voice' && L.mode !== 'notes') { if (n % 8 === 0 || L.fresh) this.playSlice(L, pos, t, n % 8 ? 8 - n % 8 : 8); L.fresh = false; continue; }
      const notes = L.kind === 'keys' ? L.notes : L.sung; if (!notes) continue; L.fresh = false;
      if (!L.gain) this.loopGain(L); const spb = this.sd * 4, gr = L.grid || 4;
      for (const e of notes) { let p = e.at; if (L.tidy !== false) { p += (Math.round(p * gr) / gr - p) * .8; } if (p >= L.beats) p -= L.beats; if (p < 0) p = 0; if (p < pos - 1e-6 || p >= pos + .25 - 1e-6) continue; const at = t + (p - pos) * spb; this.loopVoices = (this.loopVoices || []).filter(v => !v.done); this.loopVoices.push(play(this.ctx, L.sound, e.midi + mod(parent(this.key, this.mode) - L.par + 6, 12) - 6, at, Math.max(.06, e.len * spb), e.vel, L.gain, [])); this.note(at, 'loop', n, { id: L.id, midi: e.midi }); }
    }
  }
  loopGain(L) { L.gain = this.ctx.createGain(); L.gain.gain.value = L.mute ? 0 : (L.level ?? 1) * (L.kind === 'voice' && L.mode !== 'notes' ? 1 : this.keyLevels[L.sound] ?? 1); L.gain.connect(L.kind === 'voice' && L.mode !== 'notes' ? this.look(SOUNDS[L.look] ? L.look : 'Natural') : this.loopKeys.in); }
  dropGain(L) { if (!L.gain) return; const g = L.gain; g.gain.setTargetAtTime(0, this.ctx.currentTime, .02); L.gain = null; L.fresh = true; if (!this.ctx.startRendering) setTimeout(() => g.disconnect(), 400); }
  // Voice loops are cut into half-bar slices that overlap by a hair. Slices line up to the sample, so the joins can't be heard.
  playSlice(L, pos, t, steps) {
    const buf = L.mode === 'tuned' && L.tunedBuf || L.buf; if (!buf) return; if (!L.gain) this.loopGain(L);
    const spb = 60 / L.bpm, from = L.pre + pos * spb + (L.nudge || 0) / 1000, dur = steps * this.sd, early = t - FADE > this.ctx.currentTime ? FADE : 0, s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = buf;
    g.gain.setValueAtTime(0, t - early); g.gain.linearRampToValueAtTime(1, t - early + FADE); g.gain.setValueAtTime(1, t + dur - FADE); g.gain.linearRampToValueAtTime(0, t + dur); // joins happen just before the beat, so a clap on the one keeps its edge
    s.connect(g).connect(L.gain); const begin = from - early, lead = Math.max(0, -begin); s.start(t - early + lead, Math.max(0, begin)); s.stop(t + dur + .005);
    L.slices = (L.slices || []).filter(x => x.end > this.ctx.currentTime); L.slices.push({ g, s, end: t + dur }); L.hush = at => { for (const x of L.slices) { x.g.gain.cancelScheduledValues(at); x.g.gain.setTargetAtTime(0, at, .02); try { x.s.stop(at + .15); } catch { /* over */ } } L.slices = []; };
    this.note(t, 'loop', this.step, { id: L.id, from });
  }
}
