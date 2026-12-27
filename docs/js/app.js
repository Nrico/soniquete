import { STACKS, SORTS, FAMILIES, byId } from './stacks.js';
import { LEVELS, KEY_LEVELS } from './levels.js';
import { Engine, LAYERS, COMPAS, barOf } from './engine.js';
import { loadHands } from './hands.js';
import { lay } from './cante.js';
import { KEY_SOUNDS, play as sing } from './instruments.js';
import { SOUNDS } from './voice.js';
import { NAMES, mod, palette, snap, easyChord, parent, tonicFor } from './theory.js';
import { Picture, inkOn, contrast, mix } from './picture.js';
import { Looper, measureDelay } from './looper.js';
import { openMic, listMics } from './mic.js';
import { Launchkey } from './launchkey.js';
import { saveIdea, dropIdea, listIdeas, packLoop, unpackLoop, wav } from './store.js';

const $ = s => document.querySelector(s), el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const LAYER_NAMES = { palmas: 'Hands', cajon: 'Cajón and feet', guitar: 'Guitar', bass: 'Bass', cante: 'Guide voice' };
const prefs = (() => { try { return JSON.parse(localStorage.getItem('soniquete')) || {}; } catch { return {}; } })(), keepPrefs = () => { try { localStorage.setItem('soniquete', JSON.stringify(prefs)); } catch { /* private window */ } };
const U = { sort: prefs.sort || 'mood', bars: 2, stay: true, easy: false, octave: 0, page: 'stacks', swap: false, idea: null, ideas: [], last: 'keys', sound: null, look: SOUNDS[prefs.look] ? prefs.look : 'Patio' };
let E, loop, mic, big = new Picture($('#picture'));
const toast = t => { const n = $('#toast'); n.textContent = t; n.classList.add('show'); clearTimeout(n.t); n.t = setTimeout(() => n.classList.remove('show'), 2600 + t.length * 38); };

/* ---------- sound */
function wake() {
  if (E) { if (E.ctx.state !== 'running') E.ctx.resume(); return; }
  const ctx = new AudioContext({ latencyHint: 'interactive' }); E = new Engine(ctx, LEVELS); E.keyLevels = KEY_LEVELS; E.jaleo = prefs.jaleo ?? true; E.master.gain.value = (prefs.volume ?? .8) * .9; ctx.resume();
  loop = new Looper(E); loop.fix = prefs.fix || 0; loop.say = toast; loop.look = U.look; loop.changed = (L, quiet) => { drawLoops(); repaint(); saveSoon(); if (L && !quiet) draw(); };
  // Without headphones the microphone hears the band too, so the band steps back while you sing.
  loop.onduck = on => { if (mic && !mic.headphones) E.master.gain.setTargetAtTime((prefs.volume ?? .8) * (on ? .16 : .9), ctx.currentTime, .08); };
  E.changed = () => queueMicrotask(() => { draw(); repaint(); });
  const w = new Worker(new URL('clock-worker.js', import.meta.url)); w.onmessage = () => { loop.tick(); E.tick(); }; w.postMessage(1);
  ctx.onstatechange = () => { if (ctx.state === 'interrupted') toast('Another app took over the sound. Press Play to carry on.'); };
}
const locked = () => E?.loops.some(l => l.kind === 'voice' && l.mode !== 'notes') || loop?.rec?.kind === 'voice';

/* ---------- choosing a stack */
let turn = 0;
// Loops can only follow you to a palo that counts the same way at something like the same speed.
const fits = stack => { const L = E.loops[0], now = E.stack; return !L || barOf(now) === barOf(stack) && E.bpm / stack.bpm > .7 && E.bpm / stack.bpm < 1.45; };
async function pick(stack, saved) {
  wake(); const mine = ++turn; U.next = E.stack ? stack : null; dress(stack); if (E.stack) { draw(); markTiles(); }
  try { await loadHands(); } catch { U.next = null; toast('The palms and cajón couldn’t load. Check your connection and try again.'); draw(); return false; } if (mine !== turn) return false;
  let kept = false; if (!saved && E.loops.length && !fits(stack)) { await putAway(); kept = true; if (mine !== turn) return false; }
  await E.prepare(stack, saved?.key ?? (E.loops.length ? tonicFor(E.loops[0].par, stack.mode) : stack.key), saved?.prog); if (mine !== turn) return false;
  if (loop.rec) loop.cancel(); releaseAll();
  const brought = !saved && E.loops.length > 0, first = !E.stack;
  if (saved) { E.stop(); E.loops = []; }
  if (brought) { // the loops set the speed and the notes; the new stack fits itself around them
    E.setStack(stack, { bpm: E.bpm, key: tonicFor(E.loops[0].par, stack.mode), how: 'keep' });
    toast(`${stack.name} is joining your loops, at their speed and in their key.`);
  } else { E.setStack(stack, saved || {}); if (!saved) U.idea = null; if (kept) toast(`Your loops don’t fit the ${COMPAS[stack.compas].beats === 12 ? 'twelve' : 'four'} counts or the speed of ${stack.name}, so they’re safe under Your ideas.`); }
  U.next = brought && E.playing ? stack : null; U.prog = null; U.sound = saved?.sound || stack.keys; loop.sound = U.sound; $('#sound').value = U.sound;
  if (!E.playing) E.start(); document.body.className = 'playing'; $('#play').hidden = false; dress(stack); draw(); drawLoops(); repaint(true); markTiles(); if (first || innerWidth < 1180) scrollTo(0, 0); saveSoon(); return true;
}
function dress(s) {
  const r = document.documentElement.style, [cloth, dot, trim, ribbon] = s.colors, ink = inkOn(cloth);
  const lift = contrast(ink, cloth) > 9 ? mix(cloth, ink, .13) : mix(cloth, ink === '#ffffff' ? '#000000' : '#ffffff', ink === '#ffffff' ? .2 : .24);
  for (const [k, v] of Object.entries({ cloth, lift, dot, trim, ribbon, ink, 'on-ribbon': inkOn(ribbon), 'on-dot': inkOn(dot), 'on-trim': inkOn(trim) })) r.setProperty('--' + k, v);
}
const cur = () => U.next || E.stack;

/* ---------- the shelf */
const thumbs = new Map();
function tile(stack, name, about, go) {
  const c = el('canvas'), b = el('button', { type: 'button', className: 'tile', onclick: go }, c, el('b', { textContent: name }), el('span', { textContent: about })); b.dataset.stack = stack.id; b.title = about; thumbs.set(c, stack); return b;
}
function shelf() {
  const by = SORTS[U.sort], g = $('#groups'); g.textContent = ''; thumbs.clear();
  $('#sortby').replaceChildren(...Object.entries(SORTS).map(([k, [n]]) => radio(n, k === U.sort, () => { U.sort = prefs.sort = k; keepPrefs(); shelf(); })));
  if (U.ideas.length) g.append(el('div', { className: 'group' }, el('h3', { textContent: 'Your ideas' }), el('div', { className: 'tiles' }, ...U.ideas.map(i => { const s = byId(i.stack), when = new Date(i.when).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); if (!s) return ''; const t = el('div', { className: 'idea' }, tile(s, i.name, `${i.loops.length} ${i.loops.length === 1 ? 'loop' : 'loops'}, ${when}`, () => openIdea(i)), el('button', { type: 'button', className: 'drop', textContent: 'Delete', ariaLabel: `Delete ${i.name}`, onclick: () => ask('Delete this idea?', `“${i.name}” and its loops will be gone for good.`, [['Delete it', async () => { await dropIdea(i.id); if (U.idea === i.id) U.idea = null; await loadIdeas(); }], ['Keep it']]) })); return t; }))));
  for (const v of by[1]) { const list = STACKS.filter(s => s[U.sort] === v); if (list.length) g.append(el('div', { className: 'group' }, el('h3', { textContent: v }), el('div', { className: 'tiles' }, ...list.map(s => tile(s, s.name, s.about, () => pick(s)))))); }
  markTiles(); requestAnimationFrame(paintThumbs);
}
function paintThumbs() { for (const [c, s] of thumbs) { if (!c.clientWidth) continue; const p = new Picture(c); p.size(); p.build(s, {}, [], true); p.g.setTransform(p.d, 0, 0, p.d, 0, 0); p.paint(p.g, Object.fromEntries(LAYERS.map(l => [l, 1])), null, true); } }
function markTiles() { const id = E?.stack && cur().id; document.querySelectorAll('.tile').forEach(t => t.setAttribute('aria-current', t.dataset.stack === id && !t.closest('.idea'))); }
const radio = (text, on, go, extra = '') => { const b = el('button', { type: 'button', textContent: text, className: extra, onclick: go }); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', on); return b; };

/* ---------- the controls */
// A long compás times a big number would outlast the microphone's memory.
const lengths = () => [1, 2, 4, 8].filter(n => n < 2 || n * E.bar * E.sd < 58);
function draw() {
  if (!E?.stack) return; if (!lengths().includes(U.bars)) U.bars = lengths().at(-1); if (U.prog === E.progIndex) U.prog = null; const s = E.stack, lock = locked(); dress(cur());
  $('#title h2').textContent = cur().name; $('#title p').textContent = U.next ? 'Coming in…' : s.about;
  $('#go').classList.toggle('on', E.playing); $('#go').setAttribute('aria-label', E.playing ? 'Stop' : 'Play');
  $('#bpm').textContent = Math.round(E.bpm); { const c = E.prog.shift; $('#key').replaceChildren(NAMES[E.key] + (s.mode === 'phrygian' ? ' flamenco' : ' major'), el('small', { textContent: c > 0 ? `capo ${c}` : c < 0 ? `tuned down ${-c}` : 'no capo' })); }
  document.querySelectorAll('[data-bpm],[data-key]').forEach(b => { b.disabled = lock; b.title = lock ? 'Your voice loops hold the speed and key. Remove them to change it.' : ''; });
  $('#progs').replaceChildren(...s.progs.map((p, i) => radio(['Groove', 'Verse'][i], (U.prog ?? E.progIndex) === i, () => chords(i))));
  $('#layers').replaceChildren(...LAYERS.map((l, i) => {
    const on = E.on[l], top = el('button', { type: 'button', onclick: () => toggle(l) }, LAYER_NAMES[l], el('i', { textContent: on ? 'On' : 'Off' })); top.setAttribute('aria-pressed', on);
    const opts = el('div', { className: 'opts' }, ...s[l].map((o, k) => radio(o.n, E.opt[l] === k, () => swap(l, k), E.want?.[l] === k ? 'next' : ''))); opts.setAttribute('role', 'radiogroup'); opts.setAttribute('aria-label', LAYER_NAMES[l] + ' part');
    const d = el('div', { className: 'layer' + (on ? '' : ' off') }, top, opts); return d;
  }));
  $('#bars').replaceChildren(...lengths().map(n => radio(n === 1 ? '1 compás' : n + '', U.bars === n, () => { U.bars = n; draw(); })));
  const rec = loop.rec, src = keepSource(); $('#keep').replaceChildren('Keep that', el('small', { textContent: `Loops the last ${U.bars === 1 ? 'compás' : U.bars + ' compases'} you ${src === 'voice' ? 'sang' : 'played'}` }));
  for (const [id, k, name] of [['recvoice', 'voice', 'Record voice'], ['reckeys', 'keys', 'Record keys']]) { const on = rec?.kind === k && !rec.kept; $('#' + id).classList.toggle('rec', on); $('#' + id).textContent = on ? 'Stop recording' : name; }
  $('#jaleo').setAttribute('aria-pressed', E.jaleo); counts(); names(); keyboard(); drawPads();
}
let shown = -1; function names() { if (!big.stack) return; const p = shown = big.pageAt(place()), a = p * big.page, out = []; for (let r = 0; r < big.span / big.total; r++) for (const c of big.chords) { const at = r * big.total + c.at; if (at + c.len <= a || at >= a + big.page) continue; const n = el('span', { textContent: c.name }); n.style.left = Math.max(0, at - a) / big.page * 100 + '%'; n.a = at; n.b = at + c.len; out.push(n); } $('#names').replaceChildren(...out); }
const place = () => E?.playing ? Math.max(0, E.stepAt(E.ctx.currentTime - E.outDelay) - E.from) : null;
// The counts, big enough to clap along to. The heavy ones are drawn heavy.
let counted = ''; function counts() { const c = E.stack.compas; if (c === counted) return; counted = c; const C = COMPAS[c]; $('#compas').replaceChildren(...C.names.map((n, i) => el('span', { textContent: n || '·', className: C.strong.includes(i) ? 'strong' : '' }))); $('#compas').style.setProperty('--n', C.names.length); $('#compas').className = C.names.length < 6 ? 'four' : ''; }
// Groove or verse. Asking the guide voice for the verse brings the verse's chords with it.
function chords(i) { if (loop?.rec && !loop.rec.kept) { toast('Finish recording first.'); return; } U.prog = E.playing ? i : null; const v = E.stack.cante.findIndex(o => o.verse), now = E.want?.cante ?? E.opt.cante; if (i === 1 && now !== v) E.pickOption('cante', v); if (i === 0 && now === v) E.pickOption('cante', 1); E.pickProg(i).then(() => { draw(); repaint(); }); draw(); saveSoon(); if (i === 1 && !E.on.cante) toast('The verse is yours to sing. Turn on the guide voice if you want to hear it first.'); }
function toggle(l) { wake(); E.setOn(l, !E.on[l]); draw(); saveSoon(); }
function swap(l, k) { if (!E.on[l]) E.setOn(l, true); E.pickOption(l, k); if (l === 'cante') { const v = !!E.stack.cante[k].verse; if (v !== ((U.prog ?? E.progIndex) === 1)) { U.prog = E.playing ? +v : null; E.pickProg(+v).then(() => { draw(); repaint(); }); } } draw(); repaint(); saveSoon(); }
function go() { if (!E?.stack) return; wake(); if (E.playing) { E.stop(); releaseAll(); U.next = null; } else E.start(); draw(); }
function repaint(force) { if (!E?.stack) return; const s = E.stack; big.size(); big.build(s, { opt: E.opt, prog: E.progIndex, key: E.key, from: E.from }, E.loops); if (U.next === s) U.next = null; shown = -1; names(); }

/* ---------- loops */
const keepSource = () => { if (!mic || !loop) return 'keys'; const k = loop.keyLog.at(-1)?.on || 0, v = mic.heardAt || 0; return v > k ? 'voice' : 'keys'; };
function keep() { if (!E?.stack) return; wake(); loop.sound = U.sound; loop.keep(keepSource(), U.bars); draw(); }
async function record(kind) { if (!E?.stack) return; wake(); if (loop.rec) { loop.cancel(); draw(); return; } if (kind === 'voice' && !mic) { await micOn(); if (!mic) return; } U.last = kind; loop.sound = U.sound; loop.record(kind, U.bars); draw(); }
function drop(L) { L.hush?.(E.ctx.currentTime); E.dropGain(L); E.loops = E.loops.filter(x => x !== L); U.gone = L; drawLoops(); draw(); repaint(); saveSoon(); }
function mute(L) { L.mute = !L.mute; L.gain?.gain.setTargetAtTime(L.mute ? 0 : loopLevel(L), E.ctx.currentTime, .012); drawLoops(); drawPads(); saveSoon(); }
const loopLevel = L => (L.level ?? 1) * (L.kind === 'voice' && L.mode !== 'notes' ? 1 : KEY_LEVELS[L.sound] ?? 1);
function drawLoops() {
  const box = $('#looplist'); if (!E.loops.length) { const undo = U.gone ? el('button', { type: 'button', textContent: 'Bring back the last one', onclick: back }) : ''; box.replaceChildren(el('p', { className: 'none' }, 'Play or sing for a while. When something good happens, press Keep that and it goes round.', undo)); return; }
  box.replaceChildren(...E.loops.map((L, i) => {
    const c = el('canvas', { className: 'wave' }), voice = L.kind === 'voice', on = el('button', { type: 'button', className: 'onoff', textContent: L.mute ? 'Off' : 'On', ariaLabel: `Loop ${i + 1}`, onclick: () => mute(L) }); on.setAttribute('aria-pressed', !L.mute);
    const kind = voice ? el('select', { ariaLabel: 'Play this voice as', disabled: !!L.busy, onchange: e => loop.setMode(L, e.target.value) }, ...[['voice', 'As sung'], ['tuned', 'In tune'], ['notes', 'As an instrument']].map(([v, t]) => el('option', { value: v, textContent: t, selected: (L.mode || 'voice') === v }))) : el('button', { type: 'button', className: 'switch', textContent: 'Tidy timing', onclick: () => { L.tidy = !L.tidy; drawLoops(); saveSoon(); } }); if (!voice) kind.setAttribute('aria-pressed', L.tidy !== false);
    const sound = voice && L.mode !== 'notes' ? el('select', { ariaLabel: 'Voice sound', onchange: e => { L.look = e.target.value; L.hush?.(E.ctx.currentTime); E.dropGain(L); saveSoon(); } }, ...Object.keys(SOUNDS).map(n => el('option', { textContent: n, selected: L.look === n }))) : el('select', { ariaLabel: 'Loop sound', onchange: e => { L.sound = e.target.value; E.dropGain(L); saveSoon(); } }, ...KEY_SOUNDS.map(([v, t]) => el('option', { value: v, textContent: t, selected: L.sound === v })));
    const vol = el('input', { type: 'range', min: 0, max: 1.6, step: .05, value: L.level ?? 1, ariaLabel: 'Loop level', title: 'Level', oninput: e => { L.level = +e.target.value; if (!L.mute) L.gain?.gain.setTargetAtTime(loopLevel(L), E.ctx.currentTime, .02); saveSoon(); } });
    const row = el('div', { className: 'loop' + (L.mute ? ' off' : '') }, on, c, L.busy ? el('span', { textContent: 'Listening…' }) : '', kind, sound, vol, el('button', { type: 'button', textContent: 'Remove', onclick: () => drop(L) })); L.view = c; return row;
  }));
  const foot = el('div', { className: 'foot' }, el('button', { type: 'button', textContent: 'Start fresh', title: 'Puts these loops away under Your ideas', onclick: fresh })); if (U.gone) foot.append(el('button', { type: 'button', textContent: 'Bring back the one you removed', onclick: back })); box.append(foot); requestAnimationFrame(() => E.loops.forEach(wave)); moreBox();
}
async function putAway() { await saveNow(); for (const l of E.loops) { l.hush?.(E.ctx.currentTime); E.dropGain(l); } E.loops = []; U.idea = U.gone = null; }
async function fresh() { await putAway(); drawLoops(); draw(); repaint(); toast('Your loops are on the shelf under Your ideas.'); }
function back() { if (!U.gone || loop.full()) return; const L = U.gone; U.gone = null; L.from = 0; L.fresh = true; if (L.par !== parent(E.key, E.mode) && L.kind === 'voice') { toast('That loop belongs to another key, so it stays put.'); U.gone = L; return; } E.loops.push(L); drawLoops(); draw(); repaint(); saveSoon(); }
function wave(L) { const c = L.view; if (!c?.clientWidth) return; const w = c.width = c.clientWidth * 2, h = c.height = 88, g = c.getContext('2d'); g.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--ink'); if (L.kind === 'voice' && L.mode !== 'notes') { L.env.forEach((v, i) => { const y = Math.max(2, v * h * .95); g.fillRect(i / L.env.length * w, h - y, w / L.env.length + .5, y); }); } else { const n = L.kind === 'keys' ? L.notes : L.sung || [], lo = Math.min(...n.map(x => x.midi)), hi = Math.max(...n.map(x => x.midi), lo + 5); for (const x of n) g.fillRect(x.at / L.beats * w, h - 12 - (x.midi - lo) / (hi - lo) * (h - 20), Math.max(5, x.len / L.beats * w - 2), 8); } }

/* ---------- playing by hand */
const held = new Map(); let pedal = false; const sustained = new Set(), gains = {};
const audioTime = stamp => E.ctx.currentTime - Math.max(0, Math.min(.1, stamp ? (performance.now() - stamp) / 1000 : 0));
function down(raw, vel = .8, stamp) {
  if (!E?.stack) { toast('Pick a palo first, then play over it.'); return; } wake(); if (held.has(raw)) up(raw);
  const chord = E.playing ? E.chordAt(Math.max(0, Math.floor(E.stepAt(E.ctx.currentTime)))).pcs : [], notes = U.easy && raw < 60 ? easyChord(raw, E.key, E.mode) : [U.stay ? snap(raw, E.key, E.mode, chord) : raw];
  const g = gains[U.sound] ||= (() => { const n = E.ctx.createGain(); n.gain.value = KEY_LEVELS[U.sound] ?? 1; n.connect(E.keys.in); return n; })();
  E.live = E.live.filter(v => !v.done); while (E.live.length > 26) E.live.shift().release(E.ctx.currentTime);
  const voices = notes.map(n => sing(E.ctx, U.sound, n, E.ctx.currentTime, null, vel * (notes.length > 1 ? .78 : 1), g, [E.bend])); E.live.push(...voices); held.set(raw, { voices, notes, log: loop.keyDown(notes, vel, audioTime(stamp), U.sound) }); showKeys();
}
function up(raw, stamp) { const h = held.get(raw); if (!h) return; held.delete(raw); if (pedal) sustained.add(h); else let_go(h, stamp); showKeys(); }
const let_go = (h, stamp) => { h.voices.forEach(v => v.release(E.ctx.currentTime)); loop.keyUp(h.log, audioTime(stamp)); };
function releaseAll() { for (const h of [...held.values(), ...sustained]) let_go(h); held.clear(); sustained.clear(); showKeys(); }
const LOW = 48, HIGH = 72, BLACK = [1, 3, 6, 8, 10], TYPE = { KeyA: 0, KeyW: 1, KeyS: 2, KeyE: 3, KeyD: 4, KeyF: 5, KeyT: 6, KeyG: 7, KeyY: 8, KeyH: 9, KeyU: 10, KeyJ: 11, KeyK: 12 };
function keyboard() {
  const box = $('#keys'); if (!box.childElementCount) {
    let x = 0; const wide = 100 / 15; for (let m = LOW; m <= HIGH; m++) { const b = BLACK.includes(m % 12), k = el('div', { className: b ? 'b' : 'w' }); k.dataset.m = m; k.style.left = (b ? x - wide * .3 : x) + '%'; k.style.width = (b ? wide * .6 : wide) + '%'; if (!b) x += wide; box.append(k); }
    const at = new Map(), over = e => { const n = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('#keys div'); return n ? +n.dataset.m : null; };
    box.onpointerdown = e => { e.preventDefault(); box.setPointerCapture(e.pointerId); const m = over(e); if (m != null) { at.set(e.pointerId, m); down(m, .8, e.timeStamp); } };
    box.onpointermove = e => { if (!at.has(e.pointerId)) return; const m = over(e), was = at.get(e.pointerId); if (m !== was) { up(was); at.set(e.pointerId, m); if (m != null) down(m, .75, e.timeStamp); } };
    box.onpointerup = box.onpointercancel = e => { if (at.has(e.pointerId)) { up(at.get(e.pointerId), e.timeStamp); at.delete(e.pointerId); } };
  }
  const s = palette(E.key, E.mode); for (const k of box.children) { const pc = k.dataset.m % 12; k.classList.toggle('out', U.stay && !s.includes(pc)); k.textContent = s.includes(pc) || !U.stay ? NAMES[pc] : ''; } showTones(true);
}
let toneKey = ''; function showTones(force) { if (!E?.stack) return; const pcs = E.playing ? E.chordAt(Math.max(0, Math.floor(E.stepAt(E.ctx.currentTime - E.outDelay)))).pcs : [], k = pcs.join(); if (k === toneKey && !force) return; toneKey = k; for (const n of $('#keys').children) n.classList.toggle('tone', pcs.includes(n.dataset.m % 12)); }
function showKeys() { const on = new Set([...held.values()].flatMap(h => h.notes)); for (const n of $('#keys').children) n.classList.toggle('down', on.has(+n.dataset.m)); }

/* ---------- Launchkey */
const LED = [[45, 47], [13, 15], [5, 7], [49, 51]], PADCOLOR = ['#4c7dff', '#ffc93c', '#ff4d4d', '#b07cff'];
function pads() {
  if (U.page === 'stacks' || !E?.stack) return [0, 1].flatMap(row => FAMILIES.flatMap((f, k) => STACKS.filter(s => s.family === k).slice(row * 2, row * 2 + 2).map(s => { const on = E?.stack && cur() === s; return { n: s.name, c: PADCOLOR[k], on, blink: on && U.next === s, led: on ? 3 : LED[k][0], go: () => pick(s) }; })));
  const L = (l, n, a, b, c) => ({ n: U.swap ? E.stack[l][(E.opt[l] + 1) % 3].n : n, c, on: E.on[l], blink: E.want?.[l] != null, led: E.on[l] || U.swap ? a : b, go: () => U.swap ? swap(l, ((E.want?.[l] ?? E.opt[l]) + 1) % 3) : toggle(l) }), r = loop.rec;
  return [L('palmas', 'Hands', 13, 15, '#ffe04a'), L('cajon', 'Cajón and feet', 9, 11, '#ff9a2e'), L('guitar', 'Guitar', 5, 7, '#ff5a4f'), L('bass', 'Bass', 45, 47, '#4c7dff'), L('cante', 'Guide voice', 49, 51, '#a678ff'),
    { n: 'Keep that', c: '#3fbf6b', on: !!r?.kept, blink: !!r?.kept, led: 21, go: keep }, { n: 'Record voice', c: '#ff66b3', on: r?.kind === 'voice' && !r.kept, blink: r?.kind === 'voice', led: r?.kind === 'voice' ? 5 : 55, go: () => record('voice') }, { n: 'Record keys', c: '#3fd0d0', on: r?.kind === 'keys' && !r.kept, blink: r?.kind === 'keys', led: r?.kind === 'keys' ? 5 : 39, go: () => record('keys') },
    ...[0, 1, 2, 3, 4].map(i => { const l = E.loops[i]; return { n: l ? `Loop ${i + 1}` : 'Empty', c: l ? '#ffffff' : '#77738a', on: l && !l.mute, led: l ? l.mute ? 1 : 3 : 0, go: () => l && mute(l) }; }),
    { n: '¡Olé!', c: '#ffc93c', led: 13, go: () => E.ole() }, { n: 'Remove last loop', c: '#ff5a4f', led: E.loops.length ? 7 : 0, go: () => E.loops.length && drop(E.loops.at(-1)) }, { n: 'Hold for a break', c: '#ffffff', on: U.brk, led: U.brk ? 3 : 1, go: () => brk(true), off: () => brk(false) }];
}
// Hands, cajón and bass drop out while you hold it, and come back on the beat.
function brk(on) { if (!E.playing && on) return; if (on) { U.brk = LAYERS.filter(l => ['palmas', 'cajon', 'bass'].includes(l) && E.on[l]); U.brk.forEach(l => E.setOn(l, false)); } else if (U.brk) { U.brk.forEach(l => E.setOn(l, true)); U.brk = null; } draw(); }
function drawPads() {
  const list = pads(); LK.draw(list, E?.playing, loop?.rec && !loop.rec.kept); if (!LK.here || !E?.stack) return; const box = $('#lk');
  if (!$('#pads')) { box.replaceChildren(el('h3', { textContent: 'Your Launchkey' }), el('p'), el('div', { id: 'pads' }, ...list.map((_, i) => { const b = el('button', { type: 'button' }); b.onpointerdown = () => pad(i, true); b.onpointerup = b.onpointerleave = () => pad(i, false); b.onkeydown = e => { if (['Enter', 'Space'].includes(e.code) && !e.repeat) { e.preventDefault(); e.stopPropagation(); pad(i, true); } }; b.onkeyup = () => pad(i, false); return b; }))); }
  box.hidden = false; box.children[1].textContent = U.page === 'stacks' ? 'The pads pick a palo: deep, bright, party and new, from left to right. Press ▶ beside the pads to switch them to layers and loops.' : 'The top pads switch layers, and the bottom ones switch your loops. Hold the round button under ▶ and tap a layer to swap its part. Press ▶ to go back to the palos. Knobs: hands, cajón, guitar, bass, guide voice, your keys, your loops, brightness.';
  [...$('#pads').children].forEach((b, i) => { const p = list[i]; if (b.textContent !== p.n) b.textContent = p.n; b.classList.toggle('lit', !!p.on); b.style.setProperty('--c', p.c); b.style.setProperty('--t', inkOn(p.c)); });
}
const downPads = new Map(); function pad(i, on) { if (on) { const p = pads()[i]; downPads.set(i, p); p?.go(); drawPads(); } else { const p = downPads.get(i); if (!p) return; downPads.delete(i); p.off?.(); } }
// A knob does nothing until it passes the level already set, so nothing jumps.
const knobAt = []; function knob(i, v) {
  if (!E?.stack) return; const read = i < 5 ? E.vol[LAYERS[i]] / 1.5 : i === 5 ? (U.keyVol ?? 1) / 1.6 : i === 6 ? (U.loopVol ?? 1) / 1.6 : U.bright ?? 1, k = knobAt[i] ||= {};
  if (!k.on) { if (Math.abs(v - read) < .04 || k.v != null && (k.v - read) * (v - read) <= 0) k.on = true; else { k.v = v; return; } } k.v = v; const t = E.ctx.currentTime;
  if (i < 5) E.setVol(LAYERS[i], v * 1.5); else if (i === 5) { U.keyVol = v * 1.6; E.keys.vol.gain.setTargetAtTime(U.keyVol, t, .02); } else if (i === 6) setLoopVol(v * 1.6); else { U.bright = v; E.tone.frequency.setTargetAtTime(Math.min(20000, 180 * (20000 / 180) ** v), t, .02); } moreBox();
}
function setLoopVol(v) { U.loopVol = v; const t = E.ctx.currentTime; E.loopKeys.vol.gain.setTargetAtTime(v, t, .02); E.voiceVol.gain.setTargetAtTime(v, t, .02); }
const LK = new Launchkey({
  ports() { const n = LK.names, b = $('#midi'); b.textContent = n.length ? `${n.join(' and ')} connected` : 'No keyboard found'; b.classList.toggle('ok', n.length > 0); if (!LK.here) $('#lk').hidden = true; drawPads(); },
  pad, down, up, knob, button(b, on) { if (b === 'swap') { U.swap = on; drawPads(); return; } if (!on) return; if (b === 'play') go(); else if (b === 'record') record(U.last); else if (b === 'page') { U.page = U.page === 'stacks' && E?.stack ? 'play' : 'stacks'; drawPads(); } else { const i = E?.stack ? STACKS.indexOf(cur()) : -1; pick(STACKS[mod(i + (b === 'next' ? 1 : -1), STACKS.length)]); } },
  bend(v) { E?.bend.offset.setTargetAtTime(v * 200, E.ctx.currentTime, .008); }, mod(v) { E?.keys.echo.gain.setTargetAtTime(.12 + v * .7, E.ctx.currentTime, .02); },
  pedal(on, at) { pedal = on; if (!on) { sustained.forEach(h => let_go(h, at)); sustained.clear(); } }, panic() { if (E) releaseAll(); }
});
async function midiOn(quiet) { try { await LK.connect(); if (!LK.names.length && !quiet) toast('No keyboard found. Plug one in and it will show up here.'); } catch (e) { if (!quiet) toast(e.message); } }

/* ---------- microphone */
function ask(title, text, picks) { return new Promise(done => { const d = $('#ask'); d.replaceChildren(el('h2', { textContent: title }), el('p', { textContent: text }), el('div', { className: 'pick' }, ...picks.map(([t, fn, small], i) => el('button', { type: 'button', className: i ? '' : 'main', onclick: async () => { d.close(); await fn?.(); done(i); } }, t, small ? el('small', { textContent: small }) : '')))); d.oncancel = () => done(-1); d.showModal(); }); }
async function micOn(deviceId) {
  wake(); if (!mic || deviceId === undefined) { const k = await ask('Are you wearing headphones?', 'Without them, the microphone hears the band as well as you.', [['Yes, headphones on', null, 'You can hear yourself as you sing. Plugged-in ones are best.'], ['No, I’m using speakers', null, 'The band gets quiet while you record, and your voice plays back afterwards.']]); if (k < 0) return; U.phones = k === 0; }
  try { const next = await openMic(E, { deviceId, headphones: U.phones }); mic?.close(); mic = loop.mic = next; } catch (e) { toast(e.message); return; }
  mic.setLook(U.look); mic.hear(U.phones ? .7 : 0); $('#hear').value = .7; $('#hearbox').hidden = !U.phones; $('#voicebox').hidden = false; $('#mic').textContent = 'Microphone on'; $('#mic').classList.add('ok');
  let hot = 0; mic.onlevel = l => { const now = E.ctx.currentTime; if (l > .012) { if (now - (mic.heardAt || 0) > .7) U.began = now; mic.heardAt = now; } answer(now); hot = l > .45 && mic.heard ? hot + 1 : Math.max(0, hot - 2); if (hot > 32) { hot = 0; mic.hear(0); $('#hear').value = 0; toast('That sounded like a howl, so Hear yourself is off. Check that your headphones are plugged in.'); } };
  mic.onlost = () => { micOff(); toast('The microphone was unplugged.'); }; if (E.outDelay > .12) toast('Your headphones add a delay, as Bluetooth ones do. Loops are lined up for you, but wired ones feel better.'); draw(); moreBox();
}
function micOff() { if (loop.rec?.kind === 'voice') loop.cancel(); mic?.close(); mic = loop.mic = null; $('#voicebox').hidden = true; $('#mic').textContent = 'Turn on microphone'; $('#mic').classList.remove('ok'); draw(); moreBox(); }

// Sing a real phrase and stop, and somebody answers. Only with headphones on, when the microphone hears you and nobody else.
function answer(now) { if (!E.jaleo || !mic?.headphones || !E.playing || loop.rec || !U.began) return; const quiet = now - mic.heardAt, sang = mic.heardAt - U.began; if (quiet > .4 && quiet < .7 && sang > 1.6 && now - (E.lastShout || -9) > 5) { U.began = 0; E.ole(now + .02, .75); } }

/* ---------- levels, timing, saving */
let moreT; function moreBox() { if (!$('#more').open || !E?.stack) return; clearTimeout(moreT); moreT = setTimeout(drawMore, 60); }
async function drawMore() {
  const slide = (n, v, max, fn, min = 0, step = .05) => { const i = el('input', { type: 'range', min, max, step }); i.value = v; i.oninput = () => fn(+i.value); return el('label', {}, el('span', { textContent: n }), i); }, mics = mic ? await listMics() : [], idea = U.ideas.find(i => i.id === U.idea);
  const levels = el('div', {}, el('h4', { textContent: 'Levels' }), slide('Everything', prefs.volume ?? .8, 1, v => { prefs.volume = v; keepPrefs(); E.master.gain.setTargetAtTime(v * .9, E.ctx.currentTime, .02); }), ...LAYERS.map(l => slide(LAYER_NAMES[l], E.vol[l], 1.5, v => { E.setVol(l, v); saveSoon(); })), slide('Your keys', U.keyVol ?? 1, 1.6, v => { U.keyVol = v; E.keys.vol.gain.setTargetAtTime(v, E.ctx.currentTime, .02); }), slide('Your loops', U.loopVol ?? 1, 1.6, setLoopVol));
  const read = el('span', { textContent: `${loop.fix} ms` }), timing = el('div', {}, el('h4', { textContent: 'Voice timing' }), el('p', { textContent: 'If your voice loops sound late, move this right. If they sound early, move it left. It applies to the next thing you record.' }), el('label', {}, read, (() => { const i = el('input', { type: 'range', min: -100, max: 250, step: 1, ariaLabel: 'Voice timing' }); i.value = loop.fix; i.oninput = () => { loop.fix = prefs.fix = +i.value; read.textContent = i.value + ' ms'; keepPrefs(); }; return i; })()));
  if (mic) { timing.append(el('button', { type: 'button', textContent: 'Set it for me', onclick: tune }), el('p', { textContent: 'Plays six chirps and listens for them. With headphones, hold one up to the microphone.' }));
    if (mics.length > 1) timing.append(el('label', {}, el('span', { textContent: 'Microphone' }), el('select', { onchange: e => micOn(e.target.value) }, ...mics.map(m => el('option', { value: m.deviceId, textContent: m.label.replace(/\s*\([0-9a-f:]+\)$/, ''), selected: m.deviceId === mic.id })))));
    timing.append(el('button', { type: 'button', textContent: 'Turn off microphone', onclick: micOff })); }
  const save = el('div', {}, el('h4', { textContent: 'Saving' }), el('p', { textContent: E.loops.length ? 'This idea saves itself in this browser and waits on the shelf under Your ideas.' : 'Once you have a loop, the idea saves itself in this browser.' })); if (idea) save.append(el('label', {}, el('span', { textContent: 'Name' }), el('input', { value: idea.name, maxLength: 60, style: 'flex:1;min-width:0;min-height:40px;padding:6px 10px;border:0;border-radius:4px;background:var(--lift)', onchange: e => { idea.name = e.target.value.trim() || idea.name; saveNow(); } })));
  save.append(el('button', { type: 'button', textContent: 'Save as audio', onclick: e => exportAudio(e.target) }), el('p', { textContent: 'Makes a WAV file of the palo and your loops, about a minute long.' })); $('#moregrid').replaceChildren(levels, timing, save);
}
async function tune(e) { const b = e.target, was = E.playing; if (was) E.stop(); b.disabled = true; b.textContent = 'Listening…'; const heard = mic.heard; mic.hear(0); await new Promise(k => setTimeout(k, 900)); const d = await measureDelay(E, mic); mic.hear(heard); b.disabled = false; b.textContent = 'Set it for me'; if (d == null) toast('I couldn’t hear the chirps clearly. Turn the sound up, or hold a headphone to the microphone, and try again.'); else { loop.fix = prefs.fix = Math.round((d - E.outDelay - mic.delay) * 1000); keepPrefs(); toast(`Done. Sound takes ${Math.round(d * 1000)} ms to come back, and new recordings will be lined up to match.`); } drawMore(); draw(); }
export async function render(seconds) {
  if (E.playing) { E.brace(.45); E.tick(); }
  const s = E.stack, bar = E.sd * E.bar, cyc = Math.max(E.cycle / E.bar, ...E.loops.map(l => l.beats * 4 / E.bar)), secs = seconds || Math.max(1, Math.round(60 / (cyc * bar))) * cyc * bar, rate = E.ctx.sampleRate, ctx = new OfflineAudioContext(2, Math.ceil((secs + 4) * rate), rate), R = new Engine(ctx, LEVELS); R.keyLevels = KEY_LEVELS; R.jaleo = E.jaleo;
  R.setStack(s, { bpm: E.bpm, key: E.key, prog: E.progIndex, opt: E.opt, on: E.on, vol: E.vol }); R.loops = E.loops.map(l => ({ ...l, gain: null, slices: [], hush: null, from: 0, fresh: true })); R.loopKeys.vol.gain.value = R.voiceVol.gain.value = U.loopVol ?? 1; R.start(.05); const end = .05 + secs - 1e-4;
  const feed = t => R.tick(Math.min(end, t)); feed(1.2); for (let k = 1; k < secs; k++) ctx.suspend(k).then(() => { feed(k + 1.2); ctx.resume(); }); ctx.suspend(Math.ceil((secs + .05) * 100) / 100).then(() => { R.stop(); ctx.resume(); }); return ctx.startRendering();
}
async function exportAudio(b) { b.disabled = true; b.textContent = 'Making the file…'; try { const f = wav(await render()), a = el('a', { href: URL.createObjectURL(f), download: `${E.stack.name}.wav` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); toast('Saved to your downloads.'); } catch { toast('The audio file couldn’t be made. Try again with fewer loops.'); } b.disabled = false; b.textContent = 'Save as audio'; }
let saveT; function saveSoon() { clearTimeout(saveT); if (E?.loops.length || U.idea) saveT = setTimeout(saveNow, 900); }
async function saveNow() {
  clearTimeout(saveT); saveT = 0; if (!E?.stack || !E.loops.length || E.loops.some(l => l.busy) || U.next) return; let i = U.ideas.find(x => x.id === U.idea); if (!i) { i = { id: 'i' + Date.now().toString(36), name: `${E.stack.name} ${U.ideas.filter(x => x.name.startsWith(E.stack.name)).length + 1}` }; U.idea = i.id; U.ideas.unshift(i); }
  Object.assign(i, { stack: E.stack.id, when: Date.now(), bpm: E.bpm, key: E.key, prog: E.progIndex, opt: { ...E.opt, ...E.want }, on: { ...E.on }, vol: { ...E.vol }, sound: U.sound, loops: E.loops.map(packLoop) }); try { await saveIdea(i); U.saved = i.id; shelf(); moreBox(); } catch { toast('This idea couldn’t be saved. The browser may be out of space.'); }
}
async function loadIdeas() { try { U.ideas = await listIdeas(); } catch { U.ideas = []; } shelf(); }
async function openIdea(i) { if (saveT) await saveNow(); if (!await pick(byId(i.stack), i)) return; U.idea = i.id; E.loops = i.loops.map(unpackLoop); for (const l of E.loops) if (l.wasTuned) loop.setMode(l, 'tuned'); drawLoops(); draw(); repaint(); }

/* ---------- wiring */
$('#sound').append(...KEY_SOUNDS.map(([v, t]) => el('option', { value: v, textContent: t }))); $('#look').append(...Object.keys(SOUNDS).map(n => el('option', { textContent: n }))); $('#look').value = U.look;
$('#sound').onchange = e => { U.sound = loop.sound = e.target.value; e.target.blur(); }; $('#look').onchange = e => { U.look = loop.look = prefs.look = e.target.value; mic?.setLook(U.look); keepPrefs(); e.target.blur(); }; $('#hear').oninput = e => mic?.hear(+e.target.value);
$('#go').onclick = go; $('#keep').onclick = keep; $('#recvoice').onclick = () => record('voice'); $('#reckeys').onclick = () => record('keys'); $('#midi').onclick = () => midiOn(); $('#mic').onclick = () => mic ? ($('#more').open = true, $('#more').scrollIntoView()) : micOn();
$('#stay').onclick = () => { U.stay = !U.stay; $('#stay').setAttribute('aria-pressed', U.stay); keyboard(); }; $('#easy').onclick = () => { U.easy = !U.easy; $('#easy').setAttribute('aria-pressed', U.easy); if (U.easy) toast('Keys below middle C now play whole chords. Keys above it play single notes.'); };
document.querySelectorAll('[data-bpm]').forEach(b => b.onclick = () => { E.setBpm(Math.max(Math.round(E.stack.bpm * .55), Math.min(Math.round(E.stack.bpm * 1.5), Math.round(E.bpm) + +b.dataset.bpm))); draw(); saveSoon(); }); document.querySelectorAll('[data-key]').forEach(b => b.onclick = () => { E.setKey(mod(E.key + +b.dataset.key, 12)); if (E.playing) toast('The key changes on the next compás.'); draw(); saveSoon(); });
$('#stacks').onclick = $('#home').onclick = () => { if (!E?.stack) return; document.body.classList.toggle('open'); requestAnimationFrame(() => { paintThumbs(); if (big.size()) repaint(); }); }; $('#surprise').onclick = () => { const l = STACKS.filter(s => !E?.stack || s !== cur()); pick(l[Math.random() * l.length | 0]); }; $('#more').ontoggle = moreBox;
$('#jaleo').onclick = () => { E.jaleo = prefs.jaleo = !E.jaleo; keepPrefs(); draw(); }; $('#ole').onclick = () => { wake(); E.ole(); };
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || $('#ask').open || e.target.matches('input:not([type=range]),select,summary')) return; const onButton = e.target.closest?.('button');
  if (e.code in TYPE) { if (!e.repeat && E?.stack) { const m = 60 + TYPE[e.code] + U.octave * 12; e.target['k' + e.code] = m; codes.set(e.code, m); down(m, .8, e.timeStamp); } return; } if (e.repeat) return;
  if (e.code === 'Space' && !onButton) { e.preventDefault(); go(); } else if (e.code === 'Enter' && !onButton && E?.stack) keep(); else if (/^Digit[1-5]$/.test(e.code) && E?.stack) toggle(LAYERS[+e.code[5] - 1]); else if (e.code === 'KeyZ' || e.code === 'KeyX') { U.octave = Math.max(-2, Math.min(2, U.octave + (e.code === 'KeyX' ? 1 : -1))); toast(`Computer keys now start at C${4 + U.octave}.`); }
});
const codes = new Map(); addEventListener('keyup', e => { if (codes.has(e.code)) { up(codes.get(e.code), e.timeStamp); codes.delete(e.code); } }); addEventListener('blur', () => { if (E) releaseAll(); codes.clear(); });
addEventListener('beforeunload', e => { if (E?.loops.length && saveT && U.saved !== U.idea) e.preventDefault(); }); addEventListener('resize', () => { clearTimeout(U.rs); U.rs = setTimeout(() => { paintThumbs(); if (E?.stack) { repaint(); E.loops.forEach(wave); } }, 120); });

let lastDraw = 0; function frame(t) {
  requestAnimationFrame(frame); if (!E?.stack || t - lastDraw < 30 || document.hidden) return; lastDraw = t; if (big.size()) repaint();
  const at = place(), n = at == null ? null : at + E.from; big.draw(E.on, at); if (big.pageAt(at) !== shown) names(); const p = at == null ? -1 : mod(at, big.span); for (const x of $('#names').children) x.classList.toggle('now', p >= x.a && p < x.b); showTones();
  const beat = at == null ? -1 : Math.floor(mod(at, E.bar) / 4); if (beat !== U.beat) { U.beat = beat; [...$('#compas').children].forEach((x, i) => x.classList.toggle('now', i === beat)); } letra(at);
  const r = loop.rec, c = $('#count'); c.hidden = !r || r.kept; if (r && !r.kept && n != null) { const left = r.n0 - n; c.textContent = left > 0 ? `Recording in ${Math.ceil(left / 4)}` : `Recording, compás ${Math.min(r.bars, Math.floor(-left / E.bar) + 1)} of ${r.bars}`; } if (mic) $('#meter i').style.transform = `scaleX(${Math.min(1, mic.level * 4)})`; if (U.keepSrc !== keepSource()) { U.keepSrc = keepSource(); draw(); }
}
// The words, lit syllable by syllable, and a clear sign when the space is yours.
let said = ''; function letra(at) {
  const box = $('#letra'), wait = at != null && U.prog != null && U.prog !== E.progIndex, l = at == null || wait ? null : E.lineAt(at + E.from), verse = E.progIndex === 1 && E.stack.verse, key = wait ? 'w' + U.prog : !l ? 'x' + E.playing : l.rest ? 'r' + l.call : l.line.w + l.verse; box.classList.toggle('turn', !!l && (l.rest ? l.call : l.verse && !E.on.cante));
  if (key !== said) { said = key; if (wait) box.replaceChildren(el('p', { className: 'es', textContent: U.prog ? 'Get ready to sing' : 'Back to the groove' }), el('p', { className: 'en', textContent: U.prog ? 'The verse starts on the next compás.' : 'It changes on the next compás.' })); else if (l?.line) box.replaceChildren(el('p', { className: 'es', lang: 'es' }, ...l.line.w.split(' ').flatMap((w, i) => [i ? ' ' : '', ...w.split('·').map(x => el('span', { textContent: x.replace(/_/g, ' ') }))])), el('p', { className: 'en', textContent: l.line.en || 'Listen, then sing it back.' })); else box.replaceChildren(el('p', { className: 'es', textContent: l?.call ? 'Your turn' : verse && l ? 'The guitar answers' : 'Sing anything you like' }), el('p', { className: 'en', textContent: l?.call ? 'Sing it back, or answer it your own way.' : verse && l ? 'Breathe, or fill the space.' : 'Hum, or start with a long “ay”. Choose Verse for words to sing.' })); }
  if (l?.line) { const N = [...box.querySelectorAll('.es span')]; l.line.marks ||= lay(l.line).filter(x => x.syl).map(x => x.at); N.forEach((x, i) => x.classList.toggle('on', l.into >= l.line.marks[i])); }
}
requestAnimationFrame(frame); loadHands().catch(() => {}); new ResizeObserver(() => { clearTimeout(U.tt); U.tt = setTimeout(paintThumbs, 60); }).observe($('#groups')); loadIdeas(); navigator.permissions?.query({ name: 'midi' }).then(p => p.state === 'granted' && midiOn(true)).catch(() => {});
if (new URLSearchParams(location.search).has('test')) Object.assign(window, { T: { U, get E() { return E; }, get loop() { return loop; }, get mic() { return mic; }, LK, pick, pads, STACKS, byId, render, held } });
