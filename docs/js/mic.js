// The microphone: asking for it, explaining what went wrong, and always remembering the last minute so a good moment can be kept.
import { Channel, SOUNDS } from './voice.js';
const PROBLEMS = {
  blocked: 'Your browser is keeping the microphone off for this page. Click the icon to the left of the web address, set Microphone to Allow, then try again. On a Mac, also check System Settings, Privacy & Security, Microphone.',
  missing: 'No microphone found. Plug one in, then try again.',
  busy: 'The microphone won’t start. Another app may be using it. Close video calls and recording apps, then try again.',
  insecure: 'Browsers only allow the microphone on a secure address or on localhost. Open Soniquete from its start file.'
};
const fail = k => Error(PROBLEMS[k]);
export async function openMic(engine, { deviceId, headphones }) {
  const ctx = engine.ctx; if (!navigator.mediaDevices?.getUserMedia || !ctx.audioWorklet) throw fail('insecure');
  const audio = { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 }; if (deviceId) audio.deviceId = { exact: deviceId };
  let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio }); } catch (e) { throw fail({ NotAllowedError: 'blocked', SecurityError: 'blocked', NotFoundError: 'missing', OverconstrainedError: 'missing' }[e.name] || 'busy'); }
  try { await (ctx._take ||= ctx.audioWorklet.addModule(new URL('take-worklet.js', import.meta.url))); } catch { ctx._take = null; stream.getTracks().forEach(t => t.stop()); throw fail('busy'); }
  const src = ctx.createMediaStreamSource(stream), node = new AudioWorkletNode(ctx, 'take', { channelCount: 1, channelCountMode: 'explicit' }), dead = ctx.createGain(), sr = ctx.sampleRate, size = sr * 70 | 0, ring = new Float32Array(size), track = stream.getAudioTracks()[0];
  dead.gain.value = 0; src.connect(node).connect(dead).connect(ctx.destination);
  const monitor = ctx.createGain(), look = new Channel(ctx, engine.sum); monitor.gain.value = 0; src.connect(monitor).connect(look.input);
  const mic = {
    headphones, name: track.label, id: track.getSettings().deviceId, delay: track.getSettings().latency || .01, level: 0, last: 0, first: 0, heard: 0,
    setLook(n) { look.set(SOUNDS[n]); },
    // Your voice only comes out live when you've said you have headphones on. Through speakers it would howl.
    hear(v) { mic.heard = headphones ? v : 0; monitor.gain.setTargetAtTime(mic.heard, ctx.currentTime, .03); },
    grab(from, to) { const a = Math.round(from * sr), n = Math.round((to - from) * sr), out = new Float32Array(n), lo = Math.max(mic.first, mic.last - size); for (let i = 0; i < n; i++) { const k = a + i; if (k >= lo && k < mic.last) out[i] = ring[k % size]; } return out; },
    close() { mic.closed = true; node.port.onmessage = null; stream.getTracks().forEach(t => t.stop()); src.disconnect(); node.disconnect(); look.close(); }
  };
  node.port.onmessage = ({ data: { at, d } }) => { const a = Math.round(at * sr); if (!mic.first) mic.first = a; let e = 0; for (let i = 0; i < d.length; i++) { ring[(a + i) % size] = d[i]; e += d[i] * d[i]; } mic.last = a + d.length; const l = Math.sqrt(e / d.length); mic.level = Math.max(l, mic.level * .8); mic.onlevel?.(l); };
  track.onended = () => { if (!mic.closed) mic.onlost?.(); };
  return mic;
}
export const listMics = async () => { try { return (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput' && d.label && d.deviceId !== 'communications'); } catch { return []; } };
