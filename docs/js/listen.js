// Turning a hum into notes. Runs in a worker for whole takes and on the page for the live line.

const LOW = 65, HIGH = 1000;

// Average samples together so pitch can be found quickly.
export function shrink(samples, rate) {
  const by = Math.max(1, Math.floor(rate / 12000)), out = new Float32Array(Math.floor(samples.length / by));
  for (let i = 0; i < out.length; i++) { let s = 0; for (let j = 0; j < by; j++) s += samples[i * by + j]; out[i] = s / by; }
  return { data: out, rate: rate / by };
}

// Pitch at one moment, from slowed-down data. Returns a fractional MIDI note or null.
export function pitchAt(d, at, rate) {
  const maxLag = Math.ceil(rate / LOW), minLag = Math.floor(rate / HIGH), size = Math.round(rate * .04);
  if (at + size + maxLag + 1 >= d.length) return { midi: null, level: 0 };
  let energy = 0;
  for (let i = at; i < at + size; i++) energy += d[i] * d[i];
  const level = Math.sqrt(energy / size);
  if (level < .0015) return { midi: null, level };
  const r = new Float32Array(maxLag + 2);
  let lagged = 0, top = 0;
  for (let i = at + minLag - 1; i < at + minLag - 1 + size; i++) lagged += d[i] * d[i];
  for (let lag = minLag - 1; lag <= maxLag + 1; lag++) {
    let sum = 0;
    for (let i = at; i < at + size; i++) sum += d[i] * d[i + lag];
    r[lag] = sum / Math.sqrt(energy * lagged + 1e-12);
    if (lag >= minLag && r[lag] > top && r[lag] >= r[lag - 1]) top = r[lag];
    lagged += d[at + lag + size] ** 2 - d[at + lag] ** 2;
  }
  if (top < .8) return { midi: null, level };
  // The first tall peak is the note; later ones are the same note an octave down.
  for (let lag = minLag; lag <= maxLag; lag++) {
    if (r[lag] > top * .92 && r[lag] >= r[lag - 1] && r[lag] >= r[lag + 1]) {
      const a = r[lag - 1], b = r[lag], c = r[lag + 1], shift = (a - c) / (2 * (a - 2 * b + c) || 1);
      return { midi: 69 + 12 * Math.log2(rate / (lag + shift) / 440), level };
    }
  }
  return { midi: null, level };
}

const median = a => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };

// Whole take in, list of sung notes out (times in seconds).
export function findNotes(samples, rate) {
  const HOP = .012, small = shrink(samples, rate), frames = [];
  for (let t = 0; ; t += HOP) {
    const at = Math.round(t * small.rate);
    if (at + small.rate * .06 >= small.data.length) break;
    frames.push({ t: t + .02, ...pitchAt(small.data, at, small.rate) });
  }
  const loud = Math.max(0, ...frames.map(f => f.level));
  const quiet = frames.length ? [...frames].sort((a, b) => a.level - b.level)[Math.floor(frames.length * .08)].level : 0;
  const gate = Math.max(.002, loud * .07, Math.min(quiet * 2.5, loud * .25));
  let clipped = 0;
  for (let i = 0; i < samples.length; i++) if (Math.abs(samples[i]) > .985) clipped++;
  for (const f of frames) if (f.level < gate) f.midi = null;

  // Stretches of voice, with tiny dropouts bridged.
  const runs = [];
  let run = null, gap = 0;
  for (const f of frames) {
    if (f.midi !== null) { if (!run) runs.push(run = []); run.push(f); gap = 0; }
    else if (run && ++gap > 3) run = null;
  }
  const notes = [];
  for (const run of runs) {
    if (run.length < 5) continue;
    const p = run.map((_, i) => median(run.slice(Math.max(0, i - 3), i + 4).map(f => f.midi)));
    let from = 0;
    const cut = to => { if (to - from > 0) notes.push(...splitRepeats(run.slice(from, to), p.slice(from, to))); from = to; };
    for (let i = 5; i < run.length - 4; i++) {
      if (i - from < 5) continue;
      const here = median(p.slice(Math.max(from, i - 25), i)), next = p.slice(i, i + 6);
      if (next.every(v => Math.abs(v - here) > .62) && Math.abs(median(next) - here) > .7) cut(i);
    }
    cut(run.length);
  }
  // Slides between notes come out as very short notes. Give their time to a neighbor.
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i], a = notes[i - 1], b = notes[i + 1], long = n.end - n.start;
    const nearA = a && n.start - a.end < .06, nearB = b && b.start - n.end < .06;
    const between = nearA && nearB && (n.pitch - a.pitch) * (b.pitch - n.pitch) > 0;
    const besideB = nearB && Math.abs(n.pitch - b.pitch) < 1.6, besideA = nearA && Math.abs(n.pitch - a.pitch) < 1.6;
    if (!(long < .1 || (long < .2 && (between || besideA || besideB)))) continue;
    if (nearB && (between || besideB || !besideA)) b.start = n.start; else if (nearA) a.end = n.end;
    else if (long >= .1) continue;
    notes.splice(i--, 1);
  }
  // People rarely hum exactly at concert pitch. Find how far off, and measure from there.
  let x = 0, y = 0;
  for (const n of notes) { const w = Math.min(n.end - n.start, .6), a = n.pitch * 2 * Math.PI; x += w * Math.cos(a); y += w * Math.sin(a); }
  const off = notes.length ? Math.atan2(y, x) / (2 * Math.PI) : 0;
  for (const n of notes) n.midi = Math.round(n.pitch - off);
  // Two pieces of the same note with no breath between them are one note.
  for (let i = 1; i < notes.length; i++) {
    const a = notes[i - 1], b = notes[i];
    if (a.midi === b.midi && !b.repeat && b.start - a.end < .03) { a.end = b.end; notes.splice(i--, 1); }
  }
  return { notes, cents: Math.round(off * 100), loud, clipped: clipped / samples.length > .002 };
}

// "doo doo" on one pitch: the voice dips between the two. Split there.
function splitRepeats(frames, pitches) {
  const level = frames.map((f, i) => (f.level + (frames[i - 1] || f).level + (frames[i + 1] || f).level) / 3), cuts = [0];
  for (let i = 8; i < level.length - 8; i++) {
    if (i - cuts.at(-1) < 8 || level[i] > level[i - 1] || level[i] > level[i + 1]) continue;
    const left = Math.max(...level.slice(cuts.at(-1), i)), right = Math.max(...level.slice(i, i + 30));
    if (level[i] < .5 * Math.min(left, right)) cuts.push(i);
  }
  cuts.push(frames.length);
  const out = [];
  for (let c = 1; c < cuts.length; c++) {
    const a = cuts[c - 1], b = cuts[c], inner = pitches.slice(a + Math.floor((b - a) * .2), b - Math.floor((b - a) * .1));
    out.push({ start: frames[a].t, end: frames[b - 1].t + .012, pitch: median(inner.length ? inner : pitches.slice(a, b)), repeat: c > 1 });
  }
  return out;
}

// Nobody hums to a click, so find the beat afterwards.
export function findBeat(notes) {
  const on = notes.map(n => n.start - notes[0].start);
  if (on.length < 3) return { bpm: 92, steady: false };
  let best = null;
  for (let bpm = 62; bpm <= 134; bpm += .5) {
    const half = 30 / bpm, pos = on.map(t => t / half);
    let x = 0, y = 0;
    for (const p of pos) { x += Math.cos(p * 2 * Math.PI); y += Math.sin(p * 2 * Math.PI); }
    const phase = Math.atan2(y, x) / (2 * Math.PI);
    const off = pos.map(p => p - phase - Math.round(p - phase));
    const rms = Math.sqrt(off.reduce((a, v) => a + v * v, 0) / off.length);
    const onBeat = pos.filter(p => Math.round(p - phase) % 2 === 0).length / pos.length;
    const score = 1 - rms / .289 + .4 * onBeat - .3 * Math.abs(Math.log2(bpm / 92));
    if (!best || score > best.score) best = { score, bpm, late: rms * half };
  }
  return { bpm: Math.round(best.bpm), steady: best.late < .06 };
}

const snap = v => Math.round(v * 2) / 2;

// Seconds to beats, on a half-beat grid that follows the singer if they speed up or slow down.
export function toBeats(notes, bpm) {
  const half = 30 / bpm, out = [];
  let grid = 0, expected = notes[0]?.start ?? 0;
  notes.forEach((n, i) => {
    if (i) {
      const steps = Math.max(1, Math.round((n.start - expected) / half));
      grid += steps;
      expected = (expected + steps * half) * .35 + n.start * .65;
    }
    out.push({ midi: n.midi, start: grid / 2, duration: Math.max(.5, snap((n.end - n.start) * bpm / 60)), lyric: '' });
  });
  out.forEach((n, i) => {
    const next = out[i + 1];
    if (!next) { n.duration = Math.max(1, n.duration); return; }
    const room = next.start - n.start;
    n.duration = room - n.duration <= .5 ? room : Math.min(room, n.duration);
  });
  return out;
}

// Songs are 2, 4, 6, 8, 12, 16... bars long. A last note that hangs over a little is trimmed.
export function countBars(notes) {
  const last = notes.at(-1);
  if (!last) return 4;
  let bars = Math.max(2, Math.ceil((last.start + last.duration) / 8) * 2);
  const over = last.start + last.duration - (bars - 2) * 4;
  if (bars > 2 && over <= 1 && last.start < (bars - 2) * 4 - .4) { bars -= 2; last.duration = bars * 4 - last.start; }
  return bars > 8 ? Math.ceil(bars / 4) * 4 : bars;
}
