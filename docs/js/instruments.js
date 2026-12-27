// Turns notes into sound. The same instruments play the stack, your keys and your key loops.
import { hz } from './theory.js';
import { isNote, note, level as even } from './kit.js';
import { isGuitar, guitarNote } from './guitar.js';
import { rng } from './kit.js';

// osc: [wave, pitch ratio, level, cents]. cut/env: filter opening in hertz. a, d, s, r: attack, decay, sustain, release.
const HELD = {
  warmpad: { osc: [['sawtooth', 1, .3, -9], ['sawtooth', 1, .3, 8], ['triangle', 1, .4, 0], ['sine', .5, .25, 0]], cut: 520, env: 900, fa: 1.6, fd: 3, track: .3, a: .7, d: 1, s: .9, r: 1.6 },
  glasspad: { osc: [['sine', 1, .6, -4], ['sine', 1, .5, 5], ['triangle', 2, .16, 3], ['sine', 3.003, .1, 0], ['sine', 5.01, .045, 0]], cut: 5200, a: .9, d: 1, s: .9, r: 2.4 },
  strings: { osc: [['sawtooth', 1, .32, -13], ['sawtooth', 1, .32, 12], ['sawtooth', 2, .14, 5]], cut: 2300, env: 700, fa: .5, fd: 2, track: .3, hp: 220, a: .22, d: .6, s: .85, r: .8, vib: 5 },
  oohs: { osc: [['sawtooth', 1, .5, -7], ['sawtooth', 1, .5, 8], ['triangle', 1, .5, 0]], vowel: [[420, 5, 1], [900, 7, .5], [2500, 9, .12]], a: .22, d: .5, s: .9, r: .6, vib: 9 },
  polysynth: { osc: [['sawtooth', 1, .34, -6], ['square', 1, .22, 6], ['square', .5, .16, 0]], cut: 700, env: 2600, fa: .004, fd: .35, track: .4, q: 1.6, a: .005, d: .5, s: .55, r: .28 },
  brass: { osc: [['sawtooth', 1, .4, -8], ['sawtooth', 1, .4, 8]], cut: 520, env: 2900, fa: .06, fd: .4, track: .4, q: 1.2, a: .025, d: .3, s: .7, r: .22 },
  supersaw: { osc: [['sawtooth', 1, .24, -16], ['sawtooth', 1, .24, -6], ['sawtooth', 1, .24, 7], ['sawtooth', 1, .24, 17]], cut: 2600, env: 2400, fa: .01, fd: .5, track: .3, hp: 140, a: .01, d: .5, s: .75, r: .4 },
  dubchord: { osc: [['sawtooth', 1, .4, -7], ['sawtooth', 1, .4, 7], ['square', 1, .2, 0]], cut: 420, env: 900, fa: .003, fd: .12, q: 2.5, a: .004, d: .18, s: .1, r: .12 },
  organ: { osc: [['sine', 1, .5, 0], ['sine', 2, .4, 0], ['sine', 3, .2, 0], ['square', 1, .06, 0]], cut: 3000, a: .006, d: .1, s: .9, r: .06, vib: 4 },
  pluck: { osc: [['sawtooth', 1, .4, -5], ['square', 1, .3, 5]], cut: 380, env: 3400, fa: .002, fd: .09, track: .4, q: 2.2, a: .002, d: .28, s: 0, r: .12 },
  sub: { osc: [['sine', 1, .9, 0], ['triangle', 1, .25, 0]], cut: 500, a: .012, d: .2, s: .95, r: .07 },
  round: { osc: [['triangle', 1, .7, 0], ['sine', 1, .5, 0], ['sawtooth', 1, .14, 0]], cut: 330, env: 500, fa: .003, fd: .13, a: .005, d: .3, s: .75, r: .07 },
  synthbass: { osc: [['sawtooth', 1, .5, -4], ['square', 1, .3, 4], ['sine', 1, .5, 0]], cut: 260, env: 1700, fa: .003, fd: .16, q: 2, a: .003, d: .25, s: .7, r: .05 },
  funkbass: { osc: [['square', 1, .45, 0], ['sawtooth', 1, .35, 5], ['sine', 1, .5, 0]], cut: 200, env: 2600, fa: .003, fd: .1, q: 5, a: .002, d: .2, s: .55, r: .04 },
  reese: { osc: [['sawtooth', 1, .4, -15], ['sawtooth', 1, .4, 15], ['sine', 1, .7, 0]], cut: 420, a: .02, d: .3, s: .95, r: .12 },
  sweetlead: { osc: [['square', 1, .26, 0], ['triangle', 1, .5, 4]], cut: 1700, env: 900, fa: .02, fd: .4, track: .4, a: .015, d: .3, s: .8, r: .2, vib: 14 },
  flute: { osc: [['sine', 1, .8, 0], ['triangle', 1, .2, 3], ['sine', 2, .14, 0]], cut: 4200, a: .05, d: .2, s: .9, r: .16, vib: 20 },
  violin: { osc: [['sawtooth', 1, .5, -2], ['sawtooth', 1, .3, 4]], vowel: [[480, 2.2, .8], [1150, 2.5, .55], [2700, 2.5, .4], [400, .5, .35]], a: .07, d: .4, s: .92, r: .18, vib: 22 },
  fretless: { osc: [['triangle', 1, .6, 0], ['sine', 1, .6, 0], ['sawtooth', 1, .2, 3]], cut: 300, env: 900, fa: .02, fd: .25, q: 2.4, track: .3, a: .012, d: .4, s: .7, r: .09, vib: 7 },
  ahs: { osc: [['sawtooth', 1, .5, -5], ['sawtooth', 1, .5, 6], ['sawtooth', 1, .3, 0]], vowel: [[740, 6, 1], [1190, 8, .6], [2620, 9, .25], [3300, 10, .16]], a: .06, d: .5, s: .9, r: .25, vib: 20 },
  whistle: { osc: [['sine', 1, .8, 0], ['triangle', 1, .16, 3]], cut: 5000, a: .04, d: .2, s: .9, r: .22, vib: 16 },
  brightlead: { osc: [['sawtooth', 1, .4, -7], ['sawtooth', 1, .4, 7], ['square', .5, .2, 0]], cut: 1500, env: 2600, fa: .01, fd: .4, track: .3, q: 1.4, a: .006, d: .3, s: .8, r: .18, vib: 9 }
};
const STRUCK_RELEASE = { guitar: .09, picado: .06, pulgar: .09, oud: .08, felt: .35, piano: .16, rhodes: .22, dx: .3, bell: 1.6, glassbell: 1.4, kalimba: .8, marimba: .6, nylon: .25, steel: .3, upright: .07, fmbass: .05, organstab: .06, organbass: .04 };
export const instruments = [...Object.keys(HELD), ...Object.keys(STRUCK_RELEASE)];

// What you can play from the keys, with a loudness that puts them level with each other.
export const KEY_SOUNDS = [
  ['guitar', 'Flamenco guitar'], ['picado', 'Bright guitar'], ['oud', 'Oud'], ['flute', 'Flute'], ['violin', 'Violin'], ['ahs', 'Voices'], ['felt', 'Soft piano'], ['piano', 'Bright piano'], ['rhodes', 'Electric piano'],
  ['glassbell', 'Glass bells'], ['strings', 'Strings'], ['warmpad', 'Warm pad'], ['glasspad', 'Glass pad'], ['sweetlead', 'Soft synth'], ['fretless', 'Fretless bass'], ['upright', 'Double bass']
];

const store = new Map(); // the most recently used notes, shared between the live band and the file renderer
export function noteBuffer(ctx, id, midi) {
  const own = isGuitar(id), at = own ? Math.round(midi) : Math.round(midi / 3) * 3, key = id + at + '@' + ctx.sampleRate; let b = store.get(key);
  if (b) store.delete(key); else { const d = own ? even(guitarNote(id, hz(at), ctx.sampleRate, rng(at * 131 + id.length))) : note(id, hz(at), ctx.sampleRate); b = new AudioBuffer({ length: d.length, sampleRate: ctx.sampleRate, numberOfChannels: 1 }); b.copyToChannel(d, 0); }
  store.set(key, b); if (store.size > 340) store.delete(store.keys().next().value); return [b, midi - at];
}

// Starts a note. With no duration it sounds until release(time) is called.
export function play(ctx, id, midi, t, dur, vel, out, bends = []) {
  const amp = ctx.createGain(), srcs = [], tune = []; let rel, stop;
  const bend = p => { if (p) { tune.push(p); for (const b of bends) b.connect(p); } };
  const f = ctx.createBiquadFilter(); f.type = 'lowpass';
  const level = (vel ** 1.4) * (1 - Math.max(0, midi - 72) * .008);
  if (isNote(id) || isGuitar(id)) {
    const [buf, off] = noteBuffer(ctx, id, midi), s = ctx.createBufferSource(); s.buffer = buf;
    if (s.detune) { s.detune.value = off * 100; bend(s.detune); } else s.playbackRate.value = 2 ** (off / 12);
    f.frequency.value = Math.min(18000, 900 + hz(midi) * 2 + vel * vel * 15000); s.connect(f).connect(amp); srcs.push(s); s.start(t);
    amp.gain.setValueAtTime(level * .8, t); rel = STRUCK_RELEASE[id];
  } else {
    const p = HELD[id]; if (!p) throw Error('No instrument ' + id);
    rel = p.r; let into = f;
    if (p.hp) { const h = ctx.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = p.hp; h.connect(f); into = h; }
    if (p.vowel) { into = ctx.createGain(); f.frequency.value = 4500; for (const [fr, q, a] of p.vowel) { const b = ctx.createBiquadFilter(), g = ctx.createGain(); b.type = 'bandpass'; b.frequency.value = fr; b.Q.value = q; g.gain.value = a * 2.2; into.connect(b).connect(g).connect(f); } }
    else {
      const open = 2 ** ((midi - 60) / 12 * (p.track || 0)), lo = Math.min(16000, p.cut * open), top = Math.min(17000, lo + (p.env || 0) * open * (.35 + .65 * vel)); f.Q.value = p.q || .5;
      if (p.env) { f.frequency.setValueAtTime(lo, t); f.frequency.linearRampToValueAtTime(top, t + p.fa); f.frequency.setTargetAtTime(lo, t + p.fa, p.fd); } else f.frequency.value = lo;
    }
    let wob; if (p.vib) { wob = ctx.createGain(); wob.gain.setValueAtTime(0, t); wob.gain.linearRampToValueAtTime(p.vib, t + .5); const l = ctx.createOscillator(); l.frequency.value = 5.1 + (midi % 5) * .12; l.connect(wob); l.start(t); srcs.push(l); }
    for (const [wave, ratio, a, cents] of p.osc) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = wave; o.frequency.value = hz(midi) * ratio; o.detune.value = cents; bend(o.detune); wob?.connect(o.detune); g.gain.value = a * .5; o.connect(g).connect(into); o.start(t); srcs.push(o); }
    f.connect(amp);
    amp.gain.setValueAtTime(0, t); amp.gain.linearRampToValueAtTime(level, t + p.a); if (p.s < 1) amp.gain.setTargetAtTime(level * p.s, t + p.a, p.d);
    if (!p.s) stop = t + p.a + p.d * 8;
  }
  amp.connect(out);
  const v = {
    id, midi, end: Infinity,
    release(at) {
      if (at >= v.end) return; v.end = at; const g = amp.gain;
      if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(at); else { g.cancelScheduledValues(at); g.setValueAtTime(level * .7, at); }
      g.setTargetAtTime(0, at, rel / 3.2); for (const s of srcs) try { s.stop(at + rel * 2.2); } catch { /* already over */ }
    }
  };
  srcs[0].onended = () => { v.done = true; amp.disconnect(); for (const b of bends) for (const p of tune) try { b.disconnect(p); } catch { /* gone */ } };
  if (dur != null) v.release(Math.max(t + .02, t + dur)); else if (stop) for (const s of srcs) s.stop(stop);
  return v;
}
