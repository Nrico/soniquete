// Real hands and a real cajón. Recordings from A Compás (acompas.org), given to the public domain by their makers (CC0). The shouts are the voice of Aziz Andry.
const FILES = { clara: 3, sorda: 3, pito: 3, nudillo: 2, cajon: 2, jaleo: 17 };
export const HANDS = {}; let loading;
export const loadHands = () => loading ||= (async () => {
  await Promise.all(Object.entries(FILES).flatMap(([k, n]) => { HANDS[k] = []; return Array.from({ length: n }, async (_, i) => {
    const r = await fetch(new URL(`../sounds/${k}_${i + 1}.flac`, import.meta.url)); if (!r.ok) throw Error('missing ' + k); const b = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(await r.arrayBuffer());
    // begin exactly where the sound begins, and level them with each other
    const c = Array.from({ length: b.numberOfChannels }, (_, q) => b.getChannelData(q)); let p = 0; for (const d of c) for (const v of d) p = Math.max(p, Math.abs(v)); let s = 0; while (s < b.length && !c.some(d => Math.abs(d[s]) > p * .12)) s++; s = Math.max(0, s - (k === 'jaleo' ? 400 : 30));
    const o = new AudioBuffer({ length: b.length - s, numberOfChannels: c.length, sampleRate: 44100 }); c.forEach((d, q) => { const x = d.slice(s); for (let j = 0; j < x.length; j++) x[j] *= .9 / p * Math.min(1, (x.length - j) / 90) * (j < 20 ? j / 20 : 1); o.copyToChannel(x, q); }); HANDS[k][i] = o;
  }); }));
})().catch(e => { loading = null; throw e; });
