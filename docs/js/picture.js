// The picture is a flamenco dress, and the dress is the music. Left to right is one trip through the chords.
// Each flounce is a layer: clapping hands at the top, then cajón and feet, then the guitar, then the bass at the hem. Every dot is a hit, and bigger dots are louder.
// The ribbon across the cloth is the voice, rising and falling with the tune. Your own loops are ribbons too.
import { chordList, COMPAS, barOf } from './engine.js';
import { hits, tune, VEL } from './compas.js';
import { lay } from './cante.js';
import { mod } from './theory.js';
const DARK = '#1d1a2b';
export const mix = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
const lum = c => { const [r, g, b] = [1, 3, 5].map(i => { const v = parseInt(c.slice(i, i + 2), 16) / 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
export const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
export const inkOn = bg => contrast(bg, '#ffffff') * 1.15 > contrast(bg, DARK) ? '#ffffff' : DARK;

const over = (part, span, fn) => { const L = part.len * 4; for (let o = 0; o < span; o += L) for (const e of part.ev) { const n = o + e.at * 4; if (n < span) fn(e, n); } };
const TIERS = { palmas: [.40, .57], cajon: [.55, .72], guitar: [.70, .88], bass: [.86, 1] };

export class Picture {
  constructor(canvas) { this.c = canvas; this.g = canvas.getContext('2d'); this.dots = []; this.ribbons = []; }
  size() { const d = Math.min(2, devicePixelRatio || 1), w = this.c.clientWidth, h = this.c.clientHeight; if (this.w !== w || this.h !== h || this.d !== d) { this.w = w; this.h = h; this.d = d; this.c.width = w * d; this.c.height = h * d; return true; } return false; }
  // Work out every dot and ribbon once. page: long verses are shown one page at a time.
  build(stack, { opt = {}, prog = 0, key = stack.key, from = 0 } = {}, loops = [], small = false) {
    const P = chordList(stack, prog, key), bar = barOf(stack), page = small || this.w < 600 ? bar * (bar === 16 ? 2 : 1) : Math.max(bar, Math.min(P.total, bar === 16 ? 64 : 96)), total = Math.max(P.total, page), dots = [], ribbons = [];
    Object.assign(this, { stack, chords: P.list, total: P.total, span: total, page, bar, from, colors: stack.colors });
    const add = (layer, n, v, row, len = 1) => dots.push({ layer, n, v, row, len });
    for (const layer of ['palmas', 'cajon']) { const o = stack[layer][opt[layer] || 0], names = Object.keys(o.p); names.forEach((k, i) => over(hits(o.p[k]), total, (e, n) => VEL[e.c] && add(layer, n, VEL[e.c], names.length === 1 ? .5 : .24 + .52 * i / (names.length - 1)))); }
    const g = stack.guitar[opt.guitar || 0]; if (g.g) over(hits(g.g), total, (e, n) => { const strum = 'DdUuGRr'.includes(e.c); if (strum) for (let k = 0; k < 3; k++) add('guitar', n + ('Rr'.includes(e.c) ? k * e.len * 1.1 : 0), 'DGR'.includes(e.c) ? .85 : .5, .2 + k * .3); else if ('123456bB'.includes(e.c)) add('guitar', n, .5, e.c >= '1' && e.c <= '6' ? .1 + e.c * .13 : .9); });
    if (g.f) over(tune(g.f), total, (e, n) => e.notes.forEach(m => add('guitar', n, e.vel * .75, Math.max(.04, Math.min(.96, 1 - (m - 48) / 26)), e.len * 4)));
    over(hits(stack.bass[opt.bass || 0].l), total, (e, n) => add('bass', n, .7, 'RrA'.includes(e.c) ? .5 : .32, e.len * 4));
    // the guide voice, or the verse waiting to be sung
    const o = stack.cante[opt.cante || 0], lines = prog === 1 ? stack.verse : o.lines, len = prog === 1 ? P.total : (o.len || 1) * 4;
    if (lines) for (let r = 0; r < total; r += len) for (const l of lines) { const pts = []; for (const x of lay(l)) { pts.push([r + (l.at + x.at) * 4, x.midi], [r + (l.at + x.at + x.len * .7) * 4, x.midi]); } const lo = 64, mid = stack.mode === 'major' || stack.up === -3 ? 60 : 64; ribbons.push({ kind: 'voice', pts: pts.map(([n, m]) => [n, (m - mid + (mid === 60 ? 2 : 0)) / 12]), n0: pts[0][0], n1: pts.at(-1)[0] + 1 }); }
    loops.forEach((L, i) => {
      const beats = L.beats * 4, off = mod(L.phase * 4 - from, beats), y = i * .1;
      for (let a = off - beats; a < total; a += beats) {
        if (L.kind === 'voice' && L.mode !== 'notes' && L.env) ribbons.push({ kind: 'sung', L, y, n0: a, n1: a + beats, env: L.env });
        else for (const x of (L.kind === 'keys' ? L.notes : L.sung) || []) ribbons.push({ kind: 'note', L, n0: a + x.at * 4, n1: a + (x.at + Math.max(.25, x.len)) * 4, m: Math.max(-.2, Math.min(1.3, (x.midi - 60) / 18)) });
      }
    });
    dots.sort((a, b) => a.n - b.n); this.dots = dots; this.ribbons = ribbons;
  }
  pageAt(pos) { return pos == null ? 0 : Math.floor(mod(pos, this.span) / this.page); }
  // pos: sixteenths since the picture began, or null when still
  paint(g, on, pos = null, still = false) {
    const { w, h, page, colors: [cloth, dot, trim, ribbon] } = this, here = pos == null ? null : mod(pos, this.span), p0 = this.pageAt(pos) * page, X = n => (n - p0) / page * w, u = w / page, now = here == null ? null : here - p0;
    g.fillStyle = cloth; g.fillRect(0, 0, w, h);
    // flounces, drawn from the hem up so each one falls over the next. They swing a little toward the beat.
    const big = Math.min(h * .034, 13), scallop = w / Math.max(4, Math.round(w / Math.max(44, h * .2))), beat = COMPAS[this.stack.compas], sway = here == null || still ? 0 : Math.sin(here / 4 * Math.PI) * h * .007;
    ['bass', 'guitar', 'cajon', 'palmas'].forEach((l, i) => {
      const [a, b] = TIERS[l], shade = [mix(trim, DARK, .22), trim, mix(trim, cloth, .5), mix(trim, cloth, .8)][i], y = h * b, dy = h * .052; g.fillStyle = shade; g.beginPath(); g.moveTo(0, h * a - 2); g.lineTo(w, h * a - 2);
      if (l === 'bass') { g.lineTo(w, h); g.lineTo(0, h); } else { const s0 = i % 2 ? scallop / 2 : 0; g.lineTo(w, y); for (let x = w + s0; x > -scallop; x -= scallop) g.quadraticCurveTo(x - scallop / 2 + sway * 3, y + dy * 2 + sway, x - scallop, y); }
      g.closePath(); g.fill(); g.strokeStyle = mix(shade, inkOn(shade), .28); g.lineWidth = Math.max(1, h * .004); g.stroke();
    });
    for (const s of this.dots) {
      if (s.n < p0 - 1 || s.n >= p0 + page) continue; const [a, b] = TIERS[s.layer], live = on[s.layer], y = h * (a + (b - a) * (s.layer === 'palmas' ? .12 + s.row * .72 : .22 + s.row * .66)), x = X(s.n + .9), age = now == null ? -1 : now - (s.n - p0), hit = live && age >= 0 && age < Math.max(1.6, Math.min(4, s.len)), r = Math.max(1.3, big * (.3 + s.v * .72) * (s.layer === 'guitar' ? .62 : s.layer === 'bass' ? .8 : 1)) * (hit ? 1.5 - Math.min(.5, age * .3) : 1);
      const shape = () => { g.beginPath(); if (s.len > 1.6 && (s.layer === 'bass' || s.layer === 'guitar')) g.roundRect(x - r, y - r, Math.max(r * 2, s.len * u - r * 1.2), r * 2, r); else g.arc(x, y, r, 0, 7); };
      shape(); if (live) { g.fillStyle = hit ? ribbon : dot; g.fill(); } else { g.strokeStyle = dot; g.globalAlpha = .45; g.lineWidth = 1; g.stroke(); g.globalAlpha = 1; }
    }
    // ribbons
    g.lineJoin = g.lineCap = 'round'; const mid = h * .36, tall = h * .16;
    for (const s of this.ribbons) {
      if (s.n1 < p0 || s.n0 > p0 + page) continue; const mute = s.L?.mute;
      if (s.kind === 'voice') { const thick = Math.max(3, h * .022), live = on.cante, path = to => { g.beginPath(); let q = null; for (const [n, m] of s.pts) { if (n > to) break; const x = X(n), y = mid - m * tall; q ? g.bezierCurveTo((q[0] + x) / 2, q[1], (q[0] + x) / 2, y, x, y) : g.moveTo(x, y); q = [x, y]; } };
        path(1e9); g.strokeStyle = ribbon; g.globalAlpha = live ? 1 : .55; g.lineWidth = live ? thick : Math.max(1.5, thick * .34); if (!live) g.setLineDash([thick * .1, thick * 1]); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
      else if (s.kind === 'sung') { const y = mid - h * (.02 + s.y), m = s.env.length; g.fillStyle = ribbon; g.globalAlpha = mute ? .25 : .9; g.beginPath(); g.moveTo(X(s.n0), y); for (let k = 0; k < m; k++) g.lineTo(X(s.n0 + (k + .5) / m * (s.n1 - s.n0)), y - h * .1 * s.env[k] - 1); for (let k = m - 1; k >= 0; k--) g.lineTo(X(s.n0 + (k + .5) / m * (s.n1 - s.n0)), y + h * .035 * s.env[k] + 1); g.closePath(); g.fill(); g.globalAlpha = 1; }
      else { const z = Math.max(2, h * .013), y = mid - s.m * tall * 1.1; g.fillStyle = here != null && here >= s.n0 && here < s.n1 && !mute ? dot : ribbon; g.globalAlpha = mute ? .25 : 1; g.beginPath(); g.roundRect(X(s.n0), y - z, Math.max(z * 2, X(s.n1) - X(s.n0) - 1), z * 2, z); g.fill(); g.globalAlpha = 1; }
    }
    if (now != null) { const x = X(here); g.fillStyle = inkOn(cloth); g.globalAlpha = .85; g.fillRect(x - 1, h * .21, 2, h); g.globalAlpha = 1; }
  }
  draw(on, pos) { const { g, d } = this; if (!this.w || !this.stack) return; g.setTransform(d, 0, 0, d, 0, 0); this.paint(g, on, pos); }
}
