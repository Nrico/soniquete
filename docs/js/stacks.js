// The palos. The rhythms, chords and calls follow tradition; the arrangements, tunes and verses were written for this page.
//
// compas: how the counts fall (see COMPAS in engine.js). home: the key the shapes are written in. key: where it starts, the difference being the capo.
// progs: [the groove, the verse], as chord:counts. See compas.js for how rhythms and tunes are written.
// guitar g: D d strum down hard, soft. U u up. G strum with a tap. R r fan the fingers, 4 or 3. b B thumb on the lowest strings. 1-6 pluck that string. g tap. * choke. _ stop.
// colors: cloth, dots, trim, ribbon.

const REAL = {
  s: { rec: 'sorda', crowd: 2, pan: -.3, level: .8 }, z: { rec: 'sorda', pan: .5, rate: 1.07, level: .6 }, c: { rec: 'clara', crowd: 2, pan: -.25, level: .62 }, y: { rec: 'clara', pan: .5, rate: 1.05, level: .5 }, p: { rec: 'pito', crowd: 2, pan: .2, level: .5 }, n: { rec: 'nudillo', level: .8, pan: .1 },
  k: { rec: 'cajon', n: 0, level: 1 }, t: { rec: 'cajon', n: 1, level: .75, pan: .08 }, j: { rec: 'cajon', n: 1, level: .4, rate: 1.22, pan: .2 },
  h: { id: 'tacon', level: .8, pan: -.12 }, l: { id: 'planta', level: .6, pan: .14 }, u: { id: 'punta', level: .3, pan: .2 }, q: { id: 'castanet', level: .32, pan: .45 }, Q: { id: 'castalow', level: .34, pan: -.45 }, b: { id: 'bombo', level: .9 }, v: { id: 'udu', level: .8, pan: -.2 }, w: { id: 'uduhi', level: .5, pan: .2 }, i: { id: 'shaker', level: .3, pan: .35 }, a: { id: 'pandero', level: .25, pan: -.35 }
};
const CLUB = { ...REAL, k: { id: 'club.k', level: .95 }, t: { id: 'club.c', level: .5 }, i: { id: 'club.h', level: .3, pan: .15 }, o: { id: 'club.o', level: .3, pan: .15 }, m: { rec: 'cajon', n: 0, level: .7 } };
const DEEP = { ...REAL, k: { id: 'deep.k', level: 1 }, t: { id: 'deep.s', level: .5 }, i: { id: 'deep.h', level: .26, pan: .2 }, m: { rec: 'cajon', n: 1, level: .6 } };

/* ---------- hands and feet, by compás */
const P = {
  solea: [{ n: 'Soft palms', p: { s: 'o o X . o o X X . X . X' }, breathe: .15 }, { n: 'Knuckles on the table', p: { n: '. . X . .o. X x X .xx X .oo x' } }, { n: 'Bright, crossing', p: { s: 'o o X o o X X X x X .x X', y: '.x .x . .x .x .x . .x .x . .x .' } }],
  buleria: [{ n: 'Soft palms', p: { s: 'X o o X o o X o X o X o' }, breathe: .12 }, { n: 'Bright, crossing', p: { c: 'X . x X . x X . X . X .', z: '.x .x .x .x .x .x .x .x .x .x .x .x' } }, { n: 'Off the beat', p: { s: 'X . . X . . X . X . X .', y: '.x .X .x .x .X .x .x .X .x .X .x .X' } }],
  seguiriya: [{ n: 'Knuckles', p: { n: 'X . X . X . o X . o X .' } }, { n: 'Soft palms', p: { s: 'X . X . X . . X . . X o' } }, { n: 'Fingers', p: { p: 'X . x . X . x X . x X .' } }],
  tangos: [{ n: 'Soft palms', p: { s: '. X X X . X X .x' }, breathe: .1 }, { n: 'Bright, crossing', p: { c: '. X X X', y: '.x .x .x .x' } }, { n: 'Fingers', p: { p: '. x .x x' } }],
  rumba: [{ n: 'Bright palms', p: { c: 'x..x ..x. x..x ..x.' } }, { n: 'Soft and crossing', p: { s: 'x.x. x.x. x.x. x.x.', y: '.o.o .o.x .o.o .x.o' } }, { n: 'Fingers and shaker', p: { p: '. x . x', i: 'oxox oxox oxox oxox' } }],
  nana: [{ n: 'Barely there', p: { s: 'g . . g . . g . . g . .' } }, { n: 'Fingers, far away', p: { p: '. . o . . o . . o . . o' }, room: .7 }, { n: 'Little bells', p: { a: 'o . . . . g o . . . . .' }, room: .8 }]
};
const K = {
  solea: [{ n: 'Cajón', p: { k: 'o . X . . o . x . X . .', t: '. . . .x. . x. x. .x. x .xx x .' } }, { n: 'Clay pot', p: { v: 'x . X . o . x x . X . .', w: '. .o. . .oo . o . . .o. . .oo o' }, room: .35 }, { n: 'Footwork', p: { h: 'x . X . . X X X . X . x', l: '.oo .oo .xx .oo .oo .xx .xx .xx xxx .xx .oo .xx' } }],
  buleria: [{ n: 'Cajón', p: { k: 'X . . x . .x . . X . . .', t: '. .o x. . .o x. X .o . x. X .o', j: 'oooo oo.o .o.o oooo oo.o .o.o .ooo oo.o .ooo .o.o .ooo oo.o' } }, { n: 'Castanets', p: { Q: 'X . . X . . X . X . X .', q: '..xx xxx. .x.x ..xx xxx. .x.x ..xx xxx. ..xx xxxx . .x.x' } }, { n: 'Footwork', p: { h: 'X . . X . . X . X . X .', l: '.x xx .x .x xx .x .x xx .x xx .xx .' } }],
  seguiriya: [{ n: 'Anvil and cajón', p: { k: 'X . o . X . . X . . x .', t: '. . x . . .o x. . .o x. . .' } }, { n: 'Big drum', p: { b: 'X . . . X . . x . . . .' }, room: .5 }, { n: 'Footwork', p: { h: 'X . X . X . . X . . X .', l: '.x .x .x .x .xx xxx .x .xx xxx .x .xx xx' } }],
  tangos: [{ n: 'Cajón', p: { k: 'X . .x . X .x . .', t: '. x. . x. . x. .x x.', j: '.ooo .oo. oooo .ooo .ooo .oo. oo.o .ooo' } }, { n: 'Clay pot', p: { v: 'X . .x . x .x . .', w: '.o x. .o xo .o x. .o xx' }, room: .3 }, { n: 'Footwork', p: { h: '. X . X . X .x X', l: '.x .x xx .x .x .x xx xx' } }],
  rumba: [{ n: 'Cajón', p: { k: 'X..x ..x. X... ..x.', t: '.... X... .... X..x', j: '.oo. .oo. .ooo .oo.' } }, { n: 'Congas and clay', p: { v: 'x... ..x. x... ....', w: '..x. x..x ..x. x.xx' } }, { n: 'Big and loose', p: { b: 'X... ..o. ..x. ....', t: '.... x... .... x...', i: 'xoxo xoxo xoxo xoxo' } }],
  nana: [{ n: 'Heartbeat', p: { v: 'o . . . . . g . . . . .' }, room: .6 }, { n: 'Slow drum', p: { b: 'o . . . . . . . . . . .' }, room: .7 }, { n: 'Brushed wood', p: { j: 'o g g o g g o g g o g g' }, room: .5 }]
};

/* ---------- right hands, by compás */
const G = {
  solea: { compas: 'd. d.u G b32 123 D.u D G R G b.3 21. | d.u d. G .32 123 D.. D.u G R G g.g g', arp: 'b32 123 b32 123 b32 123 B32 b32 123 b32 1.. . | b32 121 b32 123 B32 121 b32 b32 123 b.. g. g' },
  porbuleria: { compas: 'd. du G. .u d. G. D. G. R G. .u d.', arp: 'b3 21 b2 31 23 b2 B3 b2 31 b. .g g.' },
  buleria: { compas: 'G. .u du G. .u du D. .u G. R G. .. | G. .u du G. *u du D. *u G. R G. .g', chop: 'G. .* .d .* .d .* D. .* D. .d G. ..', arp: 'b3 21 23 b3 21 23 b2 31 b2 31 b. .g' },
  seguiriya: { compas: 'D. .. D. .. G. .3 21 G. .3 21 G. .. | D. .u D. .. G. b3 21 G. R. .. G. .g', arp: 'b. 32 b. 32 b. 32 12 b. 32 12 b. .g' },
  tangos: { compas: 'g. D. du D. *. D. du .R', chop: '.. D. *. D. .u D. *u D.', arp: 'b321 2.32 B321 2.g. b321 2321 B.32 1.2.' },
  tientos: { compas: 'b.. 3.2 G.u D.. b.3 G.. R G..', arp: 'b32 123 b32 123 B32 123 b.3 2.1' },
  rumba: { compas: 'D.*u .uD* .u*u D.*u', soft: 'b.3. 2.1. B.3. 2.13', chop: '..D. ..D. ..D. .uD.' },
  guajira: { compas: 'D. .3 21 D. .3 21 D. du D. du D. .u', arp: 'b3 23 13 b3 23 13 B2 31 b2 31 b2 1.' },
  fandango: { compas: 'D. ru d. D. ru d. D. ru D. .u D. .u', arp: 'b3 21 23 b3 21 23 b3 21 b3 21 b3 21' },
  taranto: { compas: 'b321 .2.. G... .321 b.3. 2.1. R. G...', arp: 'b1111 B1111 b1111 B1111' },
  nana: { compas: 'b 3 21 b 3 21 b 3 21 b 3 .1', arp: 'b1111 .1111 .1111 b1111 .1111 .1111 b1111 .1111 .1111 b1111 .1111 1....' }
};
/* ---------- falsetas, written in E and moved to wherever the palo lives */
const F = {
  solea: 'e3,g#3,b3 e4,-,f4 e4!,-,c4 a3,c4,a3 f3,-,g3 a3!,-,b3 c4!,-,d4 c4!,b3,a3 g3,a3,f3 e3+b3+e4!,-,- b3~,e4~,g#4~ e4~ | e4,f4,e4 d4,e4,d4 c4!,-,a3 f3,a3,c4 e4,d4,c4 b3!,-,c4 e4!,-,d4 c4!,b3,a3 g3,f3,a3 g#3+e3+e4!,-,- . e2',
  buleria: 'e3! e3,f3 g3,a3 b3!,c4 b3,a3 g3,f3 e3!,f3 g3,f3 e3!,d3 f3,e3 e3+g#3+b3! . | e4!,d4 c4,b3 c4,d4 c4!,b3 a3,g3 a3,b3 a3!,g3 f3,e3 g3!,f3 e3,d3 e3+b3+e4! .',
  seguiriya: 'e3! -,b3 e4!,- d4,c4 b3!,- a3,- g3,a3 f3!,- a3,c4 b3,a3 g#3+e3! . | b3! c4,b3 a3!,- g3,a3 b3!,c4 d4,c4 b3,a3 f3!,- g3,f3 a3,f3 e3+b3+e4! .',
  tangos: '. e4!,- d4,c4 b3,a3 c4!,- b3,a3 g3,f3 e3,- | . b3,c4 d4!,c4 b3,a3 g#3,a3,b3,a3 f3,g3,f3,e3 f3,- e3!,-',
  taranto: 'e3,b3,e4,g#4 f4!,-,e4,- e4,c4,a3,f3 e3!,-,-,. b3,c4,d4,c4 b3!,-,a3,- f3,a3,g3,f3 e3!,-,-,.',
  alegrias: 'g3,c4 e4,d4 g4!,- f4,e4 d4,f4 e4!,d4 c4,b3 d4!,- c4,b3 c4!,- e4,g4 c4,- | g4,a4 g4,e4 f4!,- e4,d4 e4,f4 d4!,- b3,c4 d4!,- e4,d4 c3+e4+c4!,- . .',
  guajira: 'g4!,- e4,- c4,- a4!,- f4,- c4,- b3,d4 f4,e4 d4!,- b3,- c4!,- . | e4,f4 g4,- e4,- f4,g4 a4,- f4,- g4!,f4 d4,b3 f4,e4 d4,b3 c4+e4!,- .',
  rumba: 'c4!,-,b3,a3 .,c4,-,e4 d4!,-,c4,b3 .,g3,b3,d4 | c4!,-,a3,f3 .,a3,c4,f4 e4!,-,d4,b3 g#3,b3,e4,- ',
  zambra: 'e4!,f4,e4,d4 c4,b3,-,- b3,c4,b3,a3 g#3,-,-,- f3!,a3,c4,f4 e4,d4,c4,b3 a3,g#3,f3,g#3 e3!,-,-,-',
  nana: 'e4 - d4 c4 - b3 a3 - c4 b3 - - | g3 - a3 b3 - a3 f3 - g3 e3 - -'
};

/* ---------- the voice. Tunes are written from E in the flamenco mode, or from C in the major */
const line = (at, len, w, t, turn, last, x) => ({ at, len, w, t, turn, last, ...x });
const LINE = { // four lines that travel away from home and come back
  phrygian: [['e4 e4 f4 g4 a4 g4 a4', 'b4 a4 g4 a4', 'a4'], ['a4 a4 b4 c5 b4 a4 b4', 'c5 b4 a4 g4', 'g4'], ['g4 a4 c5 b4 a4 g4 a4', 'b4 a4 g4 a4', 'f4'], ['a4 a4 g4 a4 g4 f4 g4', 'a4 g4 f4 g4 f4', 'e4']],
  major: [['g3 c4 d4 e4 e4 d4 e4', 'f4 e4 d4 e4', 'e4'], ['e4 e4 f4 g4 f4 e4 f4', 'g4 f4 e4 f4', 'd4'], ['g4 g4 a4 g4 f4 e4 g4', 'a4 g4 f4 g4', 'f4'], ['f4 f4 e4 f4 e4 d4 e4', 'f4 e4 d4 e4 d4', 'c4']],
  copla: [['g3 b3 c4 d4 e4 d4 d4', 'f4 e4 d4 e4', 'c4'], ['c4 e4 g4 f4 e4 e4 g4', 'a4 g4 f4 g4', 'f4'], ['d4 d4 e4 f4 e4 d4 e4', 'f4 e4 d4 c4', 'c4'], ['a4 a4 g4 a4 g4 f4 g4', 'a4 g4 f4 g4 f4', 'e4']]
};
// Two lines, the guitar answers, two more lines, the guitar answers. unit: counts for each. start: how long the singer waits.
const verse = (mode, unit, start, len, list, three) => list.map(([w, en], i) => ({ ...line((three ? [0, 2, 3] : [0, 1, 3, 4])[i] * unit + start, len, w, ...LINE[mode][three ? [0, 1, 3][i] : i]), en }));
const AY = (n, a) => ({ n: 'Ay, to open', len: n * 2, lines: [line(a, n - a - 1, 'Ay', 'a4', 'b4 a4 g4 a4 g4 f4 g4 f4 e4', '', { hold: n - a - 1 }), line(n + a, n - a - 1.6, 'Ay ay', 'e4 f4', 'g4 a4 g4 f4 e4 f4 e4', '', { hold: (n - a) * .72, sharp: true })] });
const AYC = (n, a) => ({ n: 'Ay, to open', len: n * 2, lines: [line(a, n - a - 1, 'Ay', 'e4', 'f4 g4 f4 e4 d4 e4 d4 c4', '', { hold: n - a - 1 }), line(n + a, n - a - 1.6, 'Ay ay', 'g3 c4', 'd4 e4 f4 e4 d4 c4', '', { hold: (n - a) * .7, sharp: true })] });
const CALL = (n, a, len, one, two, t1 = 'e4 f4 g4 a4 g4 a4 g4', t2 = 'a4 g4 a4 g4 f4 g4 f4', u1 = 'a4 g4 f4 g4', u2 = 'g4 f4 e4') => ({ n: 'Call, then your turn', len: n * 4, lines: [line(a, len, one, t1, u1, '', { sharp: true, hold: len * .38 }), line(n * 2 + a, len, two, t2, u2, '', { sharp: true, hold: len * .38 })] });
const CALLC = (n, a, len, one, two) => CALL(n, a, len, one, two, 'g3 c4 d4 e4 d4 e4 f4', 'g4 f4 e4 f4 e4 d4 d4', 'g4 f4 e4', 'e4 d4 c4');
const SING = { n: 'The verse', verse: 1 };
const voices = (a, b) => [a, b, SING].map(x => ({ room: .4, ...x }));

const BASS = {
  solea: [{ n: 'Follows the hand', i: 'upright', l: 'R - R - . F R R - R - .' }, { n: 'Singing fretless', i: 'fretless', l: 'R - R - .O F R R A R - .', room: .25 }, { n: 'One deep note', i: 'fretless', l: 'R - - - - - - - - R - -', room: .3 }],
  buleria: [{ n: 'On the accents', i: 'upright', l: 'R - . R - . R . R . R .' }, { n: 'Singing fretless', i: 'fretless', l: 'R - .F R - .F R .A R .A R -' }, { n: 'Short and dry', i: 'upright', l: 'R. .. .R R. .. .F R. .. R. .. R. ..', gate: .6 }],
  seguiriya: [{ n: 'On the accents', i: 'upright', l: 'R - R - R - - R - - R -' }, { n: 'Singing fretless', i: 'fretless', l: 'R - F - R - - R - .A R -', room: .25 }, { n: 'One deep note', i: 'fretless', l: 'R - - - R - - - - - R -', room: .3 }],
  four: [{ n: 'Tumbao', i: 'upright', l: '. .R - F | . .R - A' }, { n: 'Singing fretless', i: 'fretless', l: 'R -.R .F .A' }, { n: 'On the one', i: 'upright', l: 'R - . F' }],
  slow: [{ n: 'Follows the hand', i: 'upright', l: 'R - . F R - . A' }, { n: 'Singing fretless', i: 'fretless', l: 'R - -.F O R - F .A', room: .25 }, { n: 'One deep note', i: 'fretless', l: 'R - - - R - - -', room: .3 }],
  nana: [{ n: 'Long and low', i: 'fretless', l: 'R - - R - - R - - R - -', room: .4 }, { n: 'Double bass', i: 'upright', l: 'R - F R - F R - F R - -' }, { n: 'Only home', i: 'sub', l: 'R - - - - - - - - R - -' }]
};
const guitars = (...list) => list.map(([n, x]) => ({ n, ...x }));
// The verse travels the same road in every palo of the mode; only the shapes change.
const road = (h, first) => { const m = { E: ['E7', 'Am', 'G7', 'C', 'F', 'E'], A: ['A7', 'Dm', 'C7', 'F', 'Bb', 'A'], T: ['F#t', 'Bm', 'A7', 'D', 'G+', 'F#t'] }[h]; return (a, b, home) => `${first || m[0]}:${a} ${m[1]}:${b} ${m[2]}:${a} ${m[3]}:${b} ${home} ${m[3]}:${a} ${m[4]}:${b} ${m[4]}:${a} ${m[5]}:${b} ${home}`; };

export const FAMILIES = ['Deep', 'Bright', 'Party', 'New'];
export const SORTS = {
  mood: ['Mood', ['Deep', 'Tender', 'Bright', 'Party', 'Night']],
  count: ['Rhythm', ['Four counts', 'Twelve counts', 'Five uneven beats']],
  speed: ['Speed', ['Slow', 'Walking', 'Fast']],
  voice: ['Singing', ['Good place to start', 'Long held notes', 'Quick and rhythmic']]
};

export const STACKS = [
  /* ---------- deep */
  {
    id: 'solea', name: 'Soleá', family: 0, about: 'The mother of the deep songs. Slow, with room between lines', mood: 'Deep', count: 'Twelve counts', speed: 'Slow', voice: 'Long held notes',
    compas: 'solea', triplets: true, bpm: 88, home: 4, key: 7, mode: 'phrygian', room: 'cueva', keys: 'guitar', colors: ['#1f2a5c', '#f4ead6', '#4560b5', '#ff9a78'], kit: REAL, off: ['bass', 'cante'], grit: .6, sing: -12,
    progs: ['E:2 F:4 C:1 F:2 E:3 E:2 F+:4 G:1 F:2 E:3', 'E7:6 Am:6 E:2 F:4 C:1 F:2 E:3 G7:6 C:6 F:9 E:3'], palmas: P.solea, cajon: K.solea,
    guitar: guitars(['Strumming the compás', { g: G.solea.compas }], ['Rolling fingers', { g: G.solea.arp, room: .35 }], ['Falseta', { f: F.solea, fi: 'pulgar', room: .35 }]), bass: BASS.solea,
    cante: voices(AY(12, .5), CALL(12, .5, 9, 'Ay ay ay', 'Ay le·re·le', 'e4 g4 a4', 'a4 g4 g4 g4')),
    verse: verse('phrygian', 12, .4, 9.8, [['Se me fue la lu·na_al rí·o,', 'The moon got away from me to the river,'], ['fui_a bus·car·la sin za·pa·tos', 'I went to find her with no shoes on'], ['y vol·ví car·gao de frí·o.', 'and came back carrying the cold.']], true)
  },
  {
    id: 'seguiriya', name: 'Seguiriya', family: 0, about: 'Five uneven beats, the most serious of all', mood: 'Deep', count: 'Five uneven beats', speed: 'Slow', voice: 'Long held notes', sing: -12, up: 5,
    compas: 'seguiriya', bpm: 126, home: 9, key: 9, mode: 'phrygian', room: 'cueva', keys: 'guitar', colors: ['#1a141d', '#ee4a60', '#481a2c', '#f3e3d3'], kit: REAL, off: ['bass', 'cante'], grit: .8,
    progs: ['A:4 Bb:6 A:2 A:4 C:3 Bb:3 A:2', road('A')(4, 8, 'A:4 Bb:6 A:2')], palmas: P.seguiriya, cajon: K.seguiriya,
    guitar: guitars(['Strumming the compás', { g: G.seguiriya.compas }], ['Rolling fingers', { g: G.seguiriya.arp, room: .35 }], ['Falseta', { f: F.seguiriya, fi: 'pulgar', up: 5, room: .35 }]), bass: BASS.seguiriya,
    cante: voices(AY(12, 1), CALL(12, 1, 9.5, 'Ay ay', 'Ay ay ay', 'a4 b4', 'g4 a4 f4', 'c5 b4 a4 g4 a4', 'g4 f4 e4 f4 e4')),
    verse: verse('phrygian', 12, .6, 10, [['Di·le_a la cam·pa·na', 'Tell the bell'], ['que no to·que más,', 'to ring no more,'], ['que la pe·na que lle·vo', 'for the sorrow I carry'], ['ya sa·be llo·rar.', 'already knows how to weep.']])
  },
  {
    id: 'taranto', name: 'Taranto', family: 0, about: 'A miner’s song from Almería, with strange ringing chords', mood: 'Deep', count: 'Four counts', speed: 'Slow', voice: 'Long held notes', sing: -12, up: 2,
    compas: 'tangos', bpm: 72, home: 6, key: 6, mode: 'phrygian', room: 'cueva', keys: 'guitar', colors: ['#3f4530', '#f3d079', '#5f6844', '#fff1cf'], kit: REAL, off: ['bass', 'cante'], grit: .6,
    progs: ['F#t:8 G+:4 F#t:4 D:4 A:2 G+:2 F#t:8', road('T')(4, 4, 'G+:4 F#t:4')], palmas: P.tangos, cajon: K.tangos,
    guitar: guitars(['Ringing chords', { g: G.taranto.compas, room: .35 }], ['Tremolo', { g: G.taranto.arp, room: .4 }], ['Falseta', { f: F.taranto, fi: 'pulgar', up: 2, room: .4 }]), bass: BASS.slow,
    cante: voices(AY(8, .5), CALL(8, .5, 6, 'Ay ay ay', 'Ay le·re·le', 'e4 g4 a4', 'a4 g4 g4 g4')),
    verse: verse('phrygian', 8, .4, 6.6, [['En la mi·na no_hay lu·ce·ro', 'There is no morning star in the mine'], ['y_el que ba·ja lle·va_el su·yo;', 'and whoever goes down brings his own;'], ['yo le pu·se_el de tu pe·lo', 'I hung mine with the light of your hair'], ['pa_a·lum·brar·me_en lo_os·cu·ro.', 'to see my way in the dark.']])
  },
  {
    id: 'tientos', name: 'Tientos', family: 0, about: 'Tangos slowed down until they sway', mood: 'Tender', count: 'Four counts', speed: 'Slow', voice: 'Good place to start', sing: -12, up: 5,
    compas: 'tangos', triplets: true, bpm: 68, home: 9, key: 9, mode: 'phrygian', room: 'tablao', keys: 'guitar', colors: ['#6b2147', '#f7c6c7', '#a2447a', '#ffd166'], kit: REAL, off: ['bass', 'cante'], grit: .5,
    progs: ['A:4 Bb:2 A:2 Dm:2 C:2 Bb:2 A:2', road('A')(4, 4, 'Bb:4 A:4')], palmas: P.tangos, cajon: K.tangos,
    guitar: guitars(['Strumming the sway', { g: G.tientos.compas }], ['Rolling fingers', { g: G.tientos.arp, room: .3 }], ['Falseta', { f: F.tangos, fi: 'pulgar', up: 5, room: .3 }]), bass: BASS.slow,
    cante: voices(AY(8, .4), CALL(8, .4, 6, 'Ay ay ay', 'Le·re·le·re·le', 'e4 g4 a4', 'a4 g4 a4 g4 f4')),
    verse: verse('phrygian', 8, .3, 6.7, [['Da·me_un po·qui·to de tiem·po,', 'Give me a little time,'], ['que_el que·rer no tie·ne pri·sa:', 'for love is in no hurry:'], ['pri·me·ro ca·lla la bo·ca', 'first the mouth goes quiet'], ['y des·pués ha·bla la ri·sa.', 'and then the laughter speaks.']])
  },
  /* ---------- bright */
  {
    id: 'alegrias', name: 'Alegrías', family: 1, about: 'Twelve counts with sea air, from Cádiz', mood: 'Bright', count: 'Twelve counts', speed: 'Walking', voice: 'Quick and rhythmic', sing: 0,
    compas: 'solea', bpm: 144, home: 0, key: 0, mode: 'major', room: 'patio', keys: 'guitar', colors: ['#0a7673', '#ffffff', '#07565b', '#fff07a'], kit: REAL, off: ['bass', 'cante'], grit: .35,
    progs: ['C:2 G7:7 C:3 C:2 F:4 G7:3 C:3', 'C:12 C:4 G7:8 C:2 G7:7 C:3 C7:4 F:8 G7:8 C:4 C:2 G7:7 C:3'], palmas: [P.solea[2], P.solea[0], { n: 'Fingers', p: { p: '. . X . . x X x . X . x' } }], cajon: [{ n: 'Cajón', p: { k: 'x . X . . x . X . X . .', t: '. .x . .x x. . X. . .x . xx x.', j: 'oo oo .o oo oo .o .o .o oo .o oo oo' } }, { n: 'Castanets', p: { Q: '. . X . . X . X . X . .', q: '.x xx . .x xx . xx . xx . .x xx' } }, K.solea[2]],
    guitar: guitars(['Strumming the compás', { g: G.porbuleria.compas }], ['Rolling fingers', { g: G.porbuleria.arp, room: .3 }], ['Falseta', { f: F.alegrias, room: .3 }]), bass: BASS.solea,
    cante: voices(AYC(12, .5), CALLC(12, .5, 8.6, 'Ti·ri·ti·trán tran tran', 'Ti·ri·ti·trán trai·lá')),
    verse: verse('major', 12, .5, 9.4, [['Cuan·do se le·van·ta_el vien·to', 'When the wind gets up'], ['mi ba·rrio_hue·le_a ma·re·a,', 'my street smells of the tide,'], ['y_has·ta las sá·ba·nas blan·cas', 'and even the white sheets'], ['pa·re·ce que bai·lan e·llas.', 'look as if they are dancing.']])
  },
  {
    id: 'guajira', name: 'Guajira', family: 1, about: 'A palo that sailed to Cuba and came back smiling', mood: 'Bright', count: 'Twelve counts', speed: 'Walking', voice: 'Good place to start', sing: 0, up: -3,
    compas: 'buleria', bpm: 156, home: 9, key: 9, mode: 'major', room: 'patio', keys: 'guitar', colors: ['#f0b429', '#7a1f3d', '#ffd873', '#0f5a52'], kit: REAL, off: ['cante'], grit: .25,
    progs: ['A:6 E7:4 A:2 A:3 D:3 E7:4 A:2', 'A:12 A:6 E7:6 A:6 E7:4 A:2 A7:6 D:6 E7:10 A:2 A:3 D:3 E7:4 A:2'], palmas: [{ n: 'Fingers', p: { p: 'X . . X . . X . X . X .' } }, P.buleria[0], P.buleria[1]], cajon: [{ n: 'Clay pot', p: { v: 'X . . x . . X . x . x .', w: '. .o x. . .o x. . xo . xo . x.' } }, K.buleria[0], K.buleria[1]],
    guitar: guitars(['Rolling fingers', { g: G.guajira.arp }], ['Strumming the compás', { g: G.guajira.compas }], ['Falseta', { f: F.guajira, up: -3, room: .3 }]), bass: BASS.buleria,
    cante: voices(AYC(12, 0), CALLC(12, 0, 9, 'La lai·la la·rá', 'La·rai la·rai la·rá')),
    verse: verse('major', 12, 0, 9.8, [['Ten·go_u·na si·lla de ca·ña', 'I have a chair made of cane'], ['mi·ran·do pa·ra_el pal·mar,', 'that looks toward the palms,'], ['y_el ca·fé sa·be_a ma·ña·na', 'and the coffee tastes of morning'], ['cuan·do lo_en·dul·za la mar.', 'when the sea sweetens it.']])
  },
  {
    id: 'fandango', name: 'Fandango de Huelva', family: 1, about: 'A country road, a drum, and a verse for everyone', mood: 'Bright', count: 'Twelve counts', speed: 'Walking', voice: 'Good place to start', sing: -5,
    compas: 'buleria', bpm: 168, home: 4, key: 6, mode: 'phrygian', room: 'patio', keys: 'guitar', colors: ['#1f6340', '#ffffff', '#2f7d50', '#ffd262'], kit: REAL, off: ['bass', 'cante'], grit: .4,
    progs: ['Am:3 G:3 F:4 E:2', 'G7:6 C:6 C7:6 F:6 F:6 C:6 G7:6 C:6 F:10 E:2 Am:3 G:3 F:4 E:2'], palmas: [P.buleria[1], P.buleria[0], P.buleria[2]], cajon: [{ n: 'Village drum', p: { b: 'X . . x . . X . x . x .', a: '. x x . x x . x . x . x' } }, K.buleria[1], K.buleria[0]],
    guitar: guitars(['Strumming the compás', { g: G.fandango.compas }], ['Rolling fingers', { g: G.fandango.arp, room: .3 }], ['Falseta', { f: F.buleria, room: .3 }]), bass: BASS.buleria,
    cante: voices(AY(12, 0), CALL(12, 0, 9, 'Le·re le·re lé', 'Le·re le·re le·ré')),
    verse: verse('copla', 12, 0, 9.8, [['Por el ca·mi·no del pi·no', 'Along the pine road'], ['va can·tan·do_u·na ca·rre·ta;', 'a cart goes singing;'], ['la_a·re·na bo·rra_el ca·mi·no', 'the sand rubs out the road'], ['pe·ro no bo·rra la le·tra.', 'but it can’t rub out the words.']])
  },
  {
    id: 'colombiana', name: 'Colombiana', family: 1, about: 'Easy and sunny, with one foot in a rumba', mood: 'Tender', count: 'Four counts', speed: 'Walking', voice: 'Good place to start', sing: 0, up: -3,
    compas: 'rumba', bpm: 98, home: 9, key: 9, mode: 'major', room: 'patio', keys: 'flute', colors: ['#f7988a', '#3b2a63', '#ffc4b5', '#8a0f35'], kit: REAL, off: ['cante'], grit: .2,
    progs: ['A:4 E7:8 A:4', 'A:8 A:4 E7:4 E7:4 A:4 A7:4 D:4 E7:6 A:2 E7:4 A:4'], palmas: [P.rumba[2], P.rumba[1], P.rumba[0]], cajon: K.rumba,
    guitar: guitars(['Soft picking', { g: G.rumba.soft }], ['Rumba strum', { g: G.rumba.compas }], ['Falseta', { f: 'e4!,-,f4,g4 .,e4,-,c4 b3!,-,d4,f4 e4,d4,b3,- | f4!,-,e4,d4 .,b3,d4,g4 e4!,-,d4,c4 c3+c4+e4,-,-,-', up: -3, room: .3 }]), bass: BASS.four,
    cante: voices(AYC(8, .5), CALLC(8, .25, 5.8, 'Lo·lai·lo lo·lai·lá', 'Lo·lai·lo lo·lá')),
    verse: verse('major', 8, .25, 6.6, [['Si me_es·cri·bes u·na car·ta', 'If you write me a letter'], ['pon·le_un po·qui·to de sal,', 'put a little salt in it,'], ['que_el mar que nos tie·ne le·jos', 'for the sea that keeps us apart'], ['tam·bién nos sa·be jun·tar.', 'knows how to bring us together.']])
  },
  /* ---------- party */
  {
    id: 'tangos', name: 'Tangos', family: 2, about: 'The easiest groove to fall into. Clap on two, three, four', mood: 'Party', count: 'Four counts', speed: 'Walking', voice: 'Good place to start', sing: -12, up: 5,
    compas: 'tangos', bpm: 138, home: 9, key: 9, mode: 'phrygian', room: 'tablao', keys: 'guitar', colors: ['#c21f2f', '#ffffff', '#8d1228', '#ffd23f'], kit: REAL, off: ['cante'], grit: .5,
    progs: ['A:4 Bb:4 A:4 Bb:2 A:2 Dm:4 C:4 Bb:4 A:4', road('A')(4, 4, 'Bb:4 A:4')], palmas: P.tangos, cajon: K.tangos,
    guitar: guitars(['Strumming the compás', { g: G.tangos.compas }], ['Dry and choppy', { g: G.tangos.chop }], ['Falseta', { f: F.tangos, up: 5, room: .3 }]), bass: BASS.four,
    cante: voices(AY(8, .5), CALL(8, .5, 5.8, 'Le·re·le·re lé', 'Le·re·le·re le·ré')),
    verse: verse('phrygian', 8, .5, 6.4, [['Mi ca·lle tie·ne_u·na cues·ta', 'My street has a hill'], ['que la co·no·cen mis pies:', 'that my feet know well:'], ['si la ba·jo voy can·tan·do,', 'when I go down it I’m singing,'], ['si la su·bo, yo qué sé.', 'when I go up it, who knows.']])
  },
  {
    id: 'rumba', name: 'Rumba', family: 2, about: 'The kitchen party. Everyone knows the chords', mood: 'Party', count: 'Four counts', speed: 'Walking', voice: 'Quick and rhythmic', sing: -5,
    compas: 'rumba', bpm: 112, home: 4, key: 4, mode: 'phrygian', room: 'patio', keys: 'picado', colors: ['#f77a35', '#1d1a2b', '#ffa766', '#7d1030'], kit: REAL, off: ['cante'], grit: .4,
    progs: ['Am:4 G:4 F:4 E:4', 'Am:8 G7:4 C:4 F:4 E:4 C:4 F:4 F:4 E:4 F:4 E:4'], palmas: P.rumba, cajon: K.rumba,
    guitar: guitars(['Rumba strum', { g: G.rumba.compas }], ['Off the beat', { g: G.rumba.chop }], ['Falseta', { f: F.rumba, room: .25 }]), bass: BASS.four,
    cante: voices(AY(8, .5), CALL(8, .25, 5.6, 'Lo·lai·lo lo·lai·lá', 'Lai·lo·lai lo·lé')),
    verse: verse('phrygian', 8, .25, 6.2, [['En·cien·de la luz del pa·tio,', 'Turn on the light in the patio,'], ['que la no·che vie·ne bue·na,', 'for it’s going to be a good night,'], ['y si se can·san las pal·mas', 'and if the hands get tired of clapping'], ['que bai·len las a·zu·ce·nas.', 'let the lilies dance.']])
  },
  {
    id: 'bulerias', name: 'Bulerías', family: 2, about: 'Fast, sly and full of accents. The end of every party', mood: 'Party', count: 'Twelve counts', speed: 'Fast', voice: 'Quick and rhythmic', sing: -12, up: 5,
    compas: 'buleria', bpm: 212, home: 9, key: 9, mode: 'phrygian', room: 'tablao', keys: 'picado', colors: ['#f6f1e7', '#d1203a', '#eeb9b4', '#1d1a2b'], kit: REAL, off: ['bass', 'cante'], grit: .6,
    progs: ['A:3 Bb:3 C:2 Bb:2 A:2', road('A')(6, 6, 'A:3 Bb:3 C:2 Bb:2 A:2')], palmas: [P.buleria[1], P.buleria[0], P.buleria[2]], cajon: K.buleria,
    guitar: guitars(['Strumming the compás', { g: G.buleria.compas }], ['Dry and choppy', { g: G.buleria.chop }], ['Falseta', { f: F.buleria, up: 5, room: .25 }]), bass: BASS.buleria,
    cante: voices(AY(12, 1), CALL(12, 0, 9, 'Le·re·le·re le·re lé', 'Ay le·re·le le·ré')),
    verse: verse('phrygian', 12, 0, 9.8, [['Ten·go_un re·loj sin a·gu·jas', 'I have a clock with no hands'], ['que me da la_ho·ra que quie·ro:', 'that tells me the time I like:'], ['las tres pa can·tar con·ti·go', 'three o’clock for singing with you'], ['y las cua·tro pa lo nues·tro.', 'and four o’clock for us.']])
  },
  {
    id: 'porbuleria', name: 'Soleá por bulería', family: 2, about: 'A soleá that got up and started walking', mood: 'Deep', count: 'Twelve counts', speed: 'Walking', voice: 'Quick and rhythmic', sing: -12,
    compas: 'solea', bpm: 156, home: 4, key: 7, mode: 'phrygian', room: 'tablao', keys: 'guitar', colors: ['#f3c3d1', '#1d1a2b', '#dd86a5', '#a50f2b'], kit: REAL, off: ['bass', 'cante'], grit: .65,
    progs: ['E:2 F:4 C:1 F:2 E:3', road('E')(6, 6, 'E:2 F:4 C:1 F:2 E:3')], palmas: [P.solea[2], P.solea[0], P.solea[1]], cajon: [{ n: 'Cajón', p: { k: 'x . X . . x . X . X . .', t: '. .x . .x x. . X. . .x . xx x.', j: 'oo oo .o oo oo .o .o .o oo .o oo oo' } }, K.solea[1], K.solea[2]],
    guitar: guitars(['Strumming the compás', { g: G.porbuleria.compas }], ['Rolling fingers', { g: G.porbuleria.arp, room: .3 }], ['Falseta', { f: F.solea, fi: 'picado', room: .3 }]), bass: BASS.solea,
    cante: voices(AY(12, .5), CALL(12, .5, 8.8, 'Le·re·le·re lé', 'Ay le·re·le le·ré')),
    verse: verse('phrygian', 12, .4, 9.6, [['No me pi·das que te_ol·vi·de', 'Don’t ask me to forget you'], ['de·lan·te de tu ven·ta·na,', 'in front of your window,'], ['que_has·ta la som·bra que ten·go', 'when even the shadow I have'], ['se me que·da_en tu per·sia·na.', 'stays behind on your blinds.']])
  },
  /* ---------- new */
  {
    id: 'nana', name: 'Nana', family: 3, about: 'A lullaby with almost nothing under it. Made for humming', mood: 'Tender', count: 'Twelve counts', speed: 'Slow', voice: 'Long held notes', sing: -5,
    compas: 'nana', bpm: 78, home: 4, key: 4, mode: 'phrygian', room: 'sky', echo: 12, keys: 'glassbell', colors: ['#cfe0ee', '#34527f', '#f1f6fa', '#a03768'], kit: REAL, off: ['palmas', 'cante'], grit: .1,
    progs: ['Am:3 G:3 F:3 E:3 Am:3 Dm:3 F:3 E:3', 'Am:9 E7:3 G:6 C:6 Am:3 G:3 F:3 E:3 C:6 F:6 Dm:3 F:3 E:6 Am:3 G:3 F:3 E:3'], palmas: P.nana, cajon: K.nana,
    guitar: guitars(['Rocking', { g: G.nana.compas, room: .5 }], ['Tremolo', { g: G.nana.arp, room: .5 }], ['Guitar over a haze', { f: F.nana, fi: 'guitar', pad: 'warmpad', room: .55, chorus: .3 }]), bass: BASS.nana,
    cante: voices({ ...AY(12, 0), n: 'Ah, to open' }, CALL(12, 0, 8.6, 'Na·na na·ni·ta ná', 'Na·ni·ta na·na ná')),
    verse: verse('phrygian', 12, 0, 9.6, [['Duér·me·te, lu·ce·ro chi·co,', 'Go to sleep, little star,'], ['que la no·che_es u·na bar·ca', 'for the night is a boat'], ['y la lle·va des·pa·ci·to', 'and it’s carried very gently'], ['tu res·pi·ra·ción des·cal·za.', 'by your barefoot breathing.']])
  },
  {
    id: 'zambra', name: 'Zambra', family: 3, about: 'The caves above Granada, with an oud and a clay pot', mood: 'Night', count: 'Four counts', speed: 'Walking', voice: 'Long held notes', sing: -12,
    compas: 'tangos', bpm: 92, home: 4, key: 6, mode: 'phrygian', room: 'cueva', echo: 6, keys: 'oud', colors: ['#54358a', '#9fe3c5', '#7f5cbd', '#ffc36b'], kit: REAL, off: ['cante'], grit: .5,
    progs: ['E:8 F:4 E:4 E:4 Dm:4 F:4 E:4', road('E')(4, 4, 'F:4 E:4')], palmas: [P.tangos[2], P.tangos[0], P.tangos[1]], cajon: [K.tangos[1], { n: 'Big drum and bells', p: { b: 'X . .x . x . . .', a: '.o x. .o xx .o x. .o xx' }, room: .35 }, K.tangos[0]],
    guitar: guitars(['Oud and open strings', { f: F.zambra, fi: 'oud', g: 'b . . . b . B .', room: .4 }], ['Rolling fingers', { g: G.tangos.arp, room: .3 }], ['Haze', { pad: 'glasspad', g: 'b... .... ..3. 2...', room: .5 }]), bass: BASS.slow,
    cante: voices(AY(8, .5), CALL(8, .5, 6, 'Ay ay ay', 'Ay le·re·le', 'e4 f4 g4', 'a4 g4 g4 g4')),
    verse: verse('phrygian', 8, .4, 6.6, [['En la cue·va_hay u·na fuen·te', 'In the cave there is a spring'], ['que no la_en·cuen·tra_el ve·ra·no;', 'that summer never finds;'], ['yo be·bo de tu re·cuer·do', 'I drink from remembering you'], ['con el hue·co de la ma·no.', 'with the hollow of my hand.']])
  },
  {
    id: 'bulerianoche', name: 'Bulería after dark', family: 3, about: 'Twelve counts with deep drums and a slow haze', mood: 'Night', count: 'Twelve counts', speed: 'Fast', voice: 'Long held notes', sing: -12,
    compas: 'buleria', bpm: 184, home: 4, key: 5, mode: 'phrygian', room: 'teatro', echo: 12, keys: 'rhodes', colors: ['#10233a', '#49e0d0', '#25527c', '#ff7fae'], kit: DEEP, off: ['cante'], grit: .4,
    progs: ['Am7:6 F+:4 E9:2 C:6 F+:4 E9:2', road('E')(6, 6, 'Am7:6 F+:4 E9:2')], palmas: [P.buleria[2], P.buleria[0], { n: 'Fingers', p: { p: 'X . . X . . X . X . X .' }, echo: .3 }], cajon: [{ n: 'Deep drums', p: { k: 'X . . . . .x . . X . . .', t: '. . . . . . X . . . . .', i: 'o. xo o. o. xo o. o. xo o. xo o. xo' } }, { n: 'Drums and cajón', p: { k: 'X . . . . . . . X . . .x', m: '. .o x. x. .o x. . .o . x. X .o', i: 'oo oo oo oo oo oo oo oo oo oo oo oo' } }, K.buleria[2]],
    guitar: guitars(['Haze and fingers', { pad: 'warmpad', g: G.buleria.arp, chorus: .3, room: .35 }], ['Strumming the compás', { g: G.buleria.compas }], ['Falseta over a haze', { pad: 'glasspad', f: F.buleria, room: .4, echo: .25 }]), bass: [{ n: 'Deep sub', i: 'sub', l: 'R - - R - - R - R - R -' }, ...BASS.buleria.slice(1)], pump: .25,
    cante: voices(AY(12, 0), CALL(12, 0, 9, 'Ay ay ay', 'Ay le·re·le', 'e4 g4 a4', 'a4 g4 g4 g4')),
    verse: verse('phrygian', 12, 0, 9.8, [['Se_han a·pa·gao las fa·ro·las', 'The street lamps have gone out'], ['y si·gue la ca·lle_en ve·la,', 'and the street is still awake,'], ['que no le_ha·ce fal·ta lum·bre', 'for nobody needs a light'], ['al que lle·va la can·de·la.', 'who carries the fire inside.']])
  },
  {
    id: 'madrugada', name: 'Tangos till morning', family: 3, about: 'Palms and guitar over a club kick', mood: 'Night', count: 'Four counts', speed: 'Fast', voice: 'Quick and rhythmic', sing: -12,
    compas: 'tangos', bpm: 122, home: 4, key: 5, mode: 'phrygian', room: 'teatro', echo: 3, keys: 'rhodes', colors: ['#2a2a33', '#ffe14a', '#585868', '#ff8566'], kit: CLUB, off: ['cante'], grit: .4, pump: .4,
    progs: ['Am7:8 F+:4 E9:4 Am7:4 C:4 F+:4 E:4', road('E')(4, 4, 'F+:4 E:4')], palmas: [P.tangos[1], P.tangos[0], P.rumba[0]], cajon: [{ n: 'Club kick', p: { k: 'X X X X', i: '..x. ..x. ..x. ..x.', m: '..o. .... ...o ....' } }, { n: 'Kick, clap and hats', p: { k: 'X X X X', t: '. x . x', o: '..x. ..x. ..x. ..x.', i: 'xo.o xo.o xo.o xo.o' } }, { n: 'Broken up', p: { k: 'X..x ..x. X... ..x.', t: '. x . x', i: 'xoxo xoxo xoxo xoxo' } }],
    guitar: guitars(['Chops with echo', { g: '..D. ...u ..*. .D..', echo: .3, pad: 'warmpad' }], ['Rolling fingers', { g: G.tangos.arp, echo: .2 }], ['Falseta', { f: F.tangos, room: .3, echo: .3 }]), bass: [{ n: 'Deep sub', i: 'sub', l: '.R .R .R .R' }, { n: 'Rolling', i: 'round', l: '.RRO .RRF .RRO .RAR', gate: .7 }, BASS.four[1]],
    cante: voices(AY(8, .5), CALL(8, .5, 5.8, 'Le·re·le·re lé', 'Le·re·le·re le·ré')),
    verse: verse('phrygian', 8, .5, 6.4, [['La no·che se qui·ta_el tra·je', 'The night takes off its good clothes'], ['y se que·da_en el com·pás;', 'and stays there in the rhythm;'], ['quien no_en·cuen·tre la sa·li·da', 'whoever can’t find the way out'], ['que se que·de_un ra·to más.', 'can stay a little longer.']])
  }
];
export const byId = id => STACKS.find(s => s.id === id);
