// A Launchkey Mini MK3: lit pads, knobs, strips, Play and Record. Any other MIDI keyboard still plays the keys.
// The lights need the keyboard's second port ("DAW"). There the pads send notes 96-103 and 112-119, and the knobs CC 21-28.
const PADS = [96, 97, 98, 99, 100, 101, 102, 103, 112, 113, 114, 115, 116, 117, 118, 119], DRUM = [40, 41, 42, 43, 48, 49, 50, 51, 36, 37, 38, 39, 44, 45, 46, 47];
const isDaw = n => /daw|midiin2|midiout2/i.test(n || ''), isLK = n => /launchkey|lkmk3/i.test(n || '');
export class Launchkey {
  constructor(on) { this.on = on; this.out = null; this.cache = new Map(); this.names = []; this.here = false; addEventListener('pagehide', () => this.leave()); addEventListener('pageshow', e => e.persisted && this.enter()); document.addEventListener('visibilitychange', () => { if (!document.hidden) this.enter(); }); }
  async connect() { if (!navigator.requestMIDIAccess) throw Error('This browser can’t use MIDI keyboards. Open Soniquete in Chrome or Edge.'); try { this.access = await navigator.requestMIDIAccess(); } catch { throw Error('MIDI is blocked for this page. Click the icon to the left of the web address, allow MIDI devices, then try again.'); } this.access.onstatechange = () => this.ports(); this.ports(); }
  ports() {
    const ins = [...this.access.inputs.values()].filter(p => p.state === 'connected'), out = [...this.access.outputs.values()].find(o => o.state === 'connected' && isLK(o.name) && isDaw(o.name)) || null;
    for (const p of ins) p.onmidimessage = m => this.message(p, m); if (out?.id !== this.out?.id) { this.out = out; if (out) this.enter(); }
    this.here = ins.some(p => isLK(p.name)); this.names = [...new Set(ins.map(p => isLK(p.name) ? 'Launchkey' : p.name))]; this.on.ports();
  }
  send(d) { try { this.out?.send(d); } catch { /* unplugged */ } }
  light(key, d) { if (!this.out) return; const s = d.join(); if (this.cache.get(key) === s) return; this.cache.set(key, s); this.send(d); }
  enter() { if (!this.out) return; this.cache.clear(); this.send([0x9f, 0x0c, 0x7f]); setTimeout(() => { this.send([0xbf, 0x03, 0x02]); this.cache.clear(); }, 120); }
  leave() { if (!this.out) return; PADS.forEach(n => this.send([0x90, n, 0])); [115, 117, 104].forEach(n => this.send([0xb0, n, 0])); this.send([0x9f, 0x0c, 0x00]); this.cache.clear(); }
  // pads: [{ led: number, blink }]
  draw(pads, play, rec) { pads.forEach((p, i) => this.light('p' + i, [p.blink ? 0x92 : 0x90, PADS[i], p.led])); this.light('play', [0xb0, 115, play ? 127 : 0]); this.light('rec', [0xb0, 117, rec ? 127 : 0]); }
  message(port, m) {
    const [st, a, b] = m.data, type = st & 0xf0, ch = st & 15, down = type === 0x90 && b > 0, noteish = type === 0x90 || type === 0x80, daw = isLK(port.name) && isDaw(port.name), at = m.timeStamp;
    if (st >= 0xf0) return;
    if (noteish && daw) { const i = PADS.indexOf(a); if (i >= 0) this.on.pad(i, down); return; }
    if (noteish && ch === 9) { const i = DRUM.indexOf(a); if (i >= 0) this.on.pad(i, down); return; }
    if (noteish) { down ? this.on.down(a, b / 127, at) : this.on.up(a, at); return; }
    if (type === 0xe0) { this.on.bend(((b << 7 | a) - 8192) / 8192); return; }
    if (type !== 0xb0) return;
    if (isLK(port.name) && a in { 102: 1, 103: 1, 104: 1, 105: 1, 115: 1, 117: 1 }) { this.on.button({ 102: 'next', 103: 'prev', 104: 'page', 105: 'swap', 115: 'play', 117: 'record' }[a], b > 0); return; }
    if (a >= 21 && a <= 28) this.on.knob(a - 21, b / 127); else if (a === 1) this.on.mod(b / 127); else if (a === 64) this.on.pedal(b >= 64, at); else if (a === 123 || a === 120) this.on.panic();
  }
}
