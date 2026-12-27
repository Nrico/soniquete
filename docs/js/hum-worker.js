// The slow listening happens here, so the band never stumbles while it works.
import { findNotes } from './listen.js';
import { pitchTrack, retune, nearestInKey } from './voice.js';
self.onmessage = async ({ data: { id, job, d, sr, par, also } }) => {
  try { self.postMessage({ id, out: job === 'notes' ? findNotes(d, sr).notes : retune(d, sr, await pitchTrack(d, sr), nearestInKey({ tonic: par, minor: false, also }), .6).slice(0, d.length) }); } catch (e) { self.postMessage({ id, error: e.message }); }
};
