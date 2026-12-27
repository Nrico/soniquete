// Sings the guide voice's lines away from the clock.
import { sing } from './cante.js'; import { rng } from './kit.js';
self.onmessage = ({ data: { key, notes, sr, seed, how } }) => { const d = sing(notes, sr, rng(seed), how); self.postMessage({ key, d, sr }, [d.buffer]); };
