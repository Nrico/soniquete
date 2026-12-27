// Runs inside the page: plays stacks silently, faster than real time, and measures them.
export const bench = `(async () => {
  const { Engine, LAYERS } = await import('/js/engine.js'), { STACKS, byId } = await import('/js/stacks.js');
  await (await import('/js/hands.js')).loadHands(); const RATE = 44100;
  const render = async (stack, { opt = {}, on = {}, seconds, levels = {}, prog = 0, raw = false, quiet = false, loops = [], tweak } = {}) => {
    const ctx = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE), e = new Engine(ctx, levels); e.log = []; if (quiet) e.jaleo = false;
    if (raw) { e.out.disconnect(); e.sum.disconnect(); e.sum.connect(ctx.destination); }
    e.setStack(stack, { opt, on, prog }); e.loops = loops; await tweak?.(e); e.start(.05); e.tick(1.2);
    for (let k = 1; k < seconds; k++) ctx.suspend(k).then(() => { e.tick(k + 1.2); tweak?.at?.(e, k); ctx.resume(); });
    const buf = await ctx.startRendering(); return { buf, log: e.log, e };
  };
  const biq = (x, b, a) => { let x1 = 0, x2 = 0, y1 = 0, y2 = 0; const y = new Float32Array(x.length); for (let i = 0; i < x.length; i++) { const v = b[0] * x[i] + b[1] * x1 + b[2] * x2 - a[0] * y1 - a[1] * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y; };
  // Loudness the way broadcasters measure it (BS.1770), at 44.1 kHz
  const loud = buf => { const n = RATE * .4 | 0, hop = n / 4 | 0, ch = [0, 1].map(c => biq(biq(buf.getChannelData(c), [1.5308412300503478, -2.6509799951547297, 1.169079079921587], [-1.6636551132560204, .7125954280732254]), [1, -2, 1], [-1.9891696736297957, .9891990357870394])); const z = []; for (let i = 0; i + n < buf.length; i += hop) { let e = 0; for (const d of ch) for (let k = i; k < i + n; k++) e += d[k] * d[k]; z.push(e / n); } const L = e => -.691 + 10 * Math.log10(e + 1e-12), mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1); let g = z.filter(e => L(e) > -70); const th = L(mean(g)) - 10; g = g.filter(e => L(e) > th); return g.length ? L(mean(g)) : -99; };
  const peak = buf => { let p = 0; for (const c of [0, 1]) for (const v of buf.getChannelData(c)) p = Math.max(p, Math.abs(v)); return p; };
  const bandsOf = buf => { const d = buf.getChannelData(0), out = {}; for (const [n, lo, hi] of [['low', 20, 120], ['lowmid', 120, 500], ['mid', 500, 2000], ['high', 2000, 6000], ['air', 6000, 16000]]) { const N = 8192; let e = 0; for (let s = 0; s + N < d.length; s += N * 6) for (let f = lo * 1.1; f < hi; f *= 1.12) { const w = 2 * Math.PI * f / RATE, c = 2 * Math.cos(w); let a = 0, b = 0; for (let i = 0; i < N; i++) { const v = d[s + i] * (.5 - .5 * Math.cos(2 * Math.PI * i / N)) + c * a - b; b = a; a = v; } e += (a * a + b * b - c * a * b) * f; } out[n] = +(10 * Math.log10(e + 1e-9)).toFixed(1); } const m = Math.max(...Object.values(out)); for (const k in out) out[k] = +(out[k] - m).toFixed(1); return out; };
  window.B = { render, loud, peak, bandsOf, STACKS, byId, LAYERS, Engine, RATE };
  return STACKS.map(s => s.id);
})()`;
