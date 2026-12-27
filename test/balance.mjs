// Measures every option of every layer and writes docs/js/levels.js, so swapping a part never makes it jump out or vanish.
import { writeFile } from 'node:fs/promises'; import { open, serve } from './chrome.mjs'; import { bench } from './bench.js';
const srv = await serve(), ids = [...(await import('../docs/js/stacks.js')).STACKS.map(s => s.id)], out = {}, t0 = Date.now();
await Promise.all([0, 1, 2, 3].map(async w => {
  const p = await open(); await p.goto(srv.url + 'blank.html'); await p.send('Runtime.evaluate', { expression: bench, awaitPromise: true });
  for (let i = w; i < ids.length; i += 4) out[ids[i]] = await p.eval(async i => {
    const s = B.STACKS[i], seconds = Math.min(24, Math.max(10, 24 * 60 / s.bpm)), res = {};
    // the guitar and the voice lead; hands and feet sit just under them
    const goal = { palmas: [-24.5, -24, -23, -24.5][s.family], cajon: [-24.5, -24, -23, -21.5][s.family], guitar: -20.5, bass: -26, cante: -21 }; if (s.id === 'nana') goal.palmas = goal.cajon = -30;
    for (const l of B.LAYERS) { res[l] = []; for (let k = 0; k < s[l].length; k++) { const on = Object.fromEntries(B.LAYERS.map(x => [x, x === l])); const { buf } = await B.render(s, { on, opt: { [l]: k }, prog: s[l][k].verse ? 1 : 0, seconds, raw: true, quiet: true }); res[l].push(+Math.min(9, 10 ** ((goal[l] - B.loud(buf)) / 20)).toFixed(3)); } }
    const { buf } = await B.render(s, { seconds, raw: true, levels: { [s.id]: res } }); res.trim = +(10 ** ((-18 - B.loud(buf)) / 20)).toFixed(3); return res;
  }, i);
  if (p.errors.length) console.log(p.errors.slice(0, 5)); p.close();
}));
const kp = await open(); await kp.goto(srv.url + 'blank.html'); await kp.send('Runtime.evaluate', { expression: bench, awaitPromise: true });
const keys = await kp.eval(async () => { const { KEY_SOUNDS, play } = await import('/js/instruments.js'), out = {}; for (const [id] of KEY_SOUNDS) { const ctx = new OfflineAudioContext(2, B.RATE * 5, B.RATE); [57, 60, 64, 69, 65, 64, 62, 57].forEach((m, i) => play(ctx, id, m, .05 + i * .6, .55, .8, ctx.destination)); out[id] = +(10 ** ((-23 - B.loud(await ctx.startRendering())) / 20)).toFixed(3); } return out; }); console.log(keys);
await writeFile(new URL('../docs/js/levels.js', import.meta.url), '// Written by test/balance.mjs. How much to turn each option up or down so they sit level.\nexport const LEVELS = {\n' + ids.map(i => `  '${i}': ${JSON.stringify(out[i])}`).join(',\n') + `\n};\nexport const KEY_LEVELS = ${JSON.stringify(keys)};\n`);
for (const i of ids) console.log(i.padEnd(16), JSON.stringify(out[i])); console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s'); process.exit(0);
