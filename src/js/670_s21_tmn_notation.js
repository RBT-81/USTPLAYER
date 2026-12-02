/* ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
 * 🟪 SECTION 21 — TMN: blocks of musical notation (v122 → v123)
 *
 * In the spirit of bach / cage (Max) and of OpenMusic's « voice » / « poly » boxes: a TMN is a short score written in its
 * editor (a TAB of the board, or a floating window) and dropped on the board like a sign. On the board it is drawn with
 * its reading cursors and it SOUNDS, in a loop (aligned on the global bars) or once, on the global tempo or on its own.
 *
 * Data: an item of uiL (like USTi / USTp.2) with u.tmn =
 *   { v: 2, sys: 'solo'|'duo'|'piano'|'choeur'|'quatuor', parts: [ { name, clef, ev: [event], prog? } ],
 *     key: −7…7, meter: [n, den], bars: 0 = auto | number of bars, tempo: { mode: 'global'|'propre', bpm },
 *     prog (GM 0…127, default of the parts), vel, play: 'boucle'|'once',
 *     curs: { ligne, lumiere, balle, notes, mesure } (reading cursors, all off = none), defile (the score scrolls) }
 *   event = { d (quarter notes), rest, n: [ { s: diatonic step (C4 = 28), a: −2…2, q: −1|0|1 (quarter tone), show } ],
 *             head: 'x'|'losange'|'triangle'|'carre'|'slash' (contemporary heads), nu: 'ppp'…'fff', ferm (fermata),
 *             gliss (glissando to the next event), cluster (number of steps above the lowest note),
 *             mv: { k: movement key (taxonomies below) | 'lfo' | 'op:<operator id>', amp (steps), per (beats, LFO), snd },
 *             tex: { k: 'diffusion'|'particules'|'hachures'|'nuage'|'trame'|'scintillement', dens },
 *             sign: { type, id } (a sign of the catalogue as the head) }
 *   Times are cumulative per part (event i starts where i−1 ends): writing is sequential, as in a notation program.
 *   Older TMN (v122: clef / ev at the top) are converted by tmnNorm().
 * Sound: the built-in synth (Web Audio, one colour per GM family — an aperçu; it also plays the movements as pitch curves,
 *   the glissandi, the quarter tones and the textures) or a Web MIDI output (GM programs; Windows « Microsoft GS Wavetable
 *   Synth », Mac SimpleSynth = Apple DLS sounds, or GarageBand / Logic through the IAC bus).
 * ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════ */

const TMN_CLEFS = {   // bottom line of the staff as a diatonic step (C4 = 28), glyph, label
  'G2': { b: 30, g: '\u{1D11E}', l: 'Sol' }, 'G2-8': { b: 23, g: '\u{1D120}', l: 'Sol 8vb (ténor)' }, 'F4': { b: 18, g: '\u{1D122}', l: 'Fa 4e' },
  'C1': { b: 28, g: '\u{1D121}', l: 'Ut 1re (soprano)' }, 'C3': { b: 24, g: '\u{1D121}', l: 'Ut 3e (alto)' }, 'C4': { b: 22, g: '\u{1D121}', l: 'Ut 4e (ténor)' },
  'perc': { b: 30, g: '\u{1D125}', l: 'Percussion (GM, canal 10)' },
};
const TMN_CLEF_LINE = { 'G2': 2, 'G2-8': 2, 'F4': 4, 'C1': 1, 'C3': 3, 'C4': 4, 'perc': 3 };   // the staff line the glyph sits on
const TMN_LETTERS = 'CDEFGAB', TMN_SEMI = [0, 2, 4, 5, 7, 9, 11];
const TMN_SHARPS = [3, 0, 4, 1, 5, 2, 6], TMN_FLATS = [6, 2, 5, 1, 4, 0, 3];   // order of the key signatures (letter indexes)
const TMN_DUR = [[4, 'Ronde'], [2, 'Blanche'], [1, 'Noire'], [.5, 'Croche'], [.25, 'Double'], [.125, 'Triple']];
const TMN_GM = ['Acoustic Grand Piano', 'Bright Acoustic Piano', 'Electric Grand Piano', 'Honky-tonk Piano', 'Electric Piano 1', 'Electric Piano 2', 'Harpsichord', 'Clavinet', 'Celesta', 'Glockenspiel', 'Music Box', 'Vibraphone', 'Marimba', 'Xylophone', 'Tubular Bells', 'Dulcimer', 'Drawbar Organ', 'Percussive Organ', 'Rock Organ', 'Church Organ', 'Reed Organ', 'Accordion', 'Harmonica', 'Tango Accordion', 'Acoustic Guitar (nylon)', 'Acoustic Guitar (steel)', 'Electric Guitar (jazz)', 'Electric Guitar (clean)', 'Electric Guitar (muted)', 'Overdriven Guitar', 'Distortion Guitar', 'Guitar Harmonics', 'Acoustic Bass', 'Electric Bass (finger)', 'Electric Bass (pick)', 'Fretless Bass', 'Slap Bass 1', 'Slap Bass 2', 'Synth Bass 1', 'Synth Bass 2', 'Violin', 'Viola', 'Cello', 'Contrabass', 'Tremolo Strings', 'Pizzicato Strings', 'Orchestral Harp', 'Timpani', 'String Ensemble 1', 'String Ensemble 2', 'Synth Strings 1', 'Synth Strings 2', 'Choir Aahs', 'Voice Oohs', 'Synth Voice', 'Orchestra Hit', 'Trumpet', 'Trombone', 'Tuba', 'Muted Trumpet', 'French Horn', 'Brass Section', 'Synth Brass 1', 'Synth Brass 2', 'Soprano Sax', 'Alto Sax', 'Tenor Sax', 'Baritone Sax', 'Oboe', 'English Horn', 'Bassoon', 'Clarinet', 'Piccolo', 'Flute', 'Recorder', 'Pan Flute', 'Blown Bottle', 'Shakuhachi', 'Whistle', 'Ocarina', 'Lead 1 (square)', 'Lead 2 (sawtooth)', 'Lead 3 (calliope)', 'Lead 4 (chiff)', 'Lead 5 (charang)', 'Lead 6 (voice)', 'Lead 7 (fifths)', 'Lead 8 (bass + lead)', 'Pad 1 (new age)', 'Pad 2 (warm)', 'Pad 3 (polysynth)', 'Pad 4 (choir)', 'Pad 5 (bowed)', 'Pad 6 (metallic)', 'Pad 7 (halo)', 'Pad 8 (sweep)', 'FX 1 (rain)', 'FX 2 (soundtrack)', 'FX 3 (crystal)', 'FX 4 (atmosphere)', 'FX 5 (brightness)', 'FX 6 (goblins)', 'FX 7 (echoes)', 'FX 8 (sci-fi)', 'Sitar', 'Banjo', 'Shamisen', 'Koto', 'Kalimba', 'Bagpipe', 'Fiddle', 'Shanai', 'Tinkle Bell', 'Agogo', 'Steel Drums', 'Woodblock', 'Taiko Drum', 'Melodic Tom', 'Synth Drum', 'Reverse Cymbal', 'Guitar Fret Noise', 'Breath Noise', 'Seashore', 'Bird Tweet', 'Telephone Ring', 'Helicopter', 'Applause', 'Gunshot'];
const TMN_FAM = ['Pianos', 'Percussions chromatiques', 'Orgues', 'Guitares', 'Basses', 'Cordes', 'Ensembles', 'Cuivres', 'Anches', 'Flûtes', 'Synthé lead', 'Synthé pad', 'Synthé effets', 'Ethniques', 'Percussions', 'Effets sonores'];
const TMN_FONT = "'Bravura','Noto Music','Apple Symbols','Segoe UI Symbol','Segoe UI Historic',serif";

const TMN_SYS = {
  solo: { l: 'Solo (une portée)', parts: p0 => [p0] },
  duo: { l: 'Duo (deux portées)', parts: p0 => [p0, { name: '2', clef: p0.clef, ev: [] }] },
  piano: { l: 'Piano (main droite / gauche)', brace: 1, parts: p0 => [Object.assign(p0, { name: 'm.d.' }), { name: 'm.g.', clef: 'F4', ev: [] }] },
  choeur: { l: 'Chœur (S A T B)', bracket: 1, parts: p0 => [Object.assign(p0, { name: 'S', clef: 'G2', prog: 52 }), { name: 'A', clef: 'G2', ev: [], prog: 52 }, { name: 'T', clef: 'G2-8', ev: [], prog: 52 }, { name: 'B', clef: 'F4', ev: [], prog: 52 }] },
  quatuor: { l: 'Quatuor à cordes', bracket: 1, parts: p0 => [Object.assign(p0, { name: 'Vl. 1', clef: 'G2', prog: 40 }), { name: 'Vl. 2', clef: 'G2', ev: [], prog: 40 }, { name: 'Alto', clef: 'C3', ev: [], prog: 41 }, { name: 'Vc.', clef: 'F4', ev: [], prog: 42 }] },
};
const TMN_NU = { ppp: 20, pp: 33, p: 48, mp: 62, mf: 78, f: 94, ff: 110, fff: 127 };
const TMN_HEADS = [['', '●', 'Normale'], ['x', '×', 'Croix (bruit, percussion)'], ['losange', '◇', 'Losange (harmonique)'], ['triangle', '△', 'Triangle'], ['carre', '□', 'Carré'], ['slash', '/', 'Barre (rythme seul)']];
const TMN_TEX = [['diffusion', 'Diffusion'], ['particules', 'Particules'], ['hachures', 'Hachures'], ['nuage', 'Nuage'], ['trame', 'Trame'], ['scintillement', 'Scintillement']];
const tmnNz = (t, seed) => Math.sin(t * 2.17 + seed * 11.3) * .5 + Math.sin(t * 3.71 + seed * 5.1) * .3 + Math.sin(t * 7.13 + seed * 2.7) * .2;
/** Movement taxonomies for the notes: u = 0…1 through the note; y > 0 = down (as the UST envelopes of USTp.2), in units of the
 *  amplitude (abs: in steps × amp / 3); x = horizontal drift (fraction of the note's width), s = head scale, r = rotation (°);
 *  rep = repeated attacks (sound). */
const TMN_MOV = [
  { g: 'UST — Unités Sémiotiques Temporelles (Delalande, MIM)', items: [
    ['chute', 'Chute', u => ({ y: u * u * 1.1 })],
    ['contracte-etendu', 'Contracté-étendu', u => ({ s: u < .4 ? 1 - .35 * Math.sin(Math.PI * u / .4) : 1 + .5 * Math.sin(Math.PI * (u - .4) / .6) })],
    ['elan', 'Élan', u => ({ x: u < .3 ? -.25 * Math.sin(Math.PI * u / .3) : .9 * ((u - .3) / .7) ** .6, y: u < .3 ? .15 * Math.sin(Math.PI * u / .3) : -.6 * ((u - .3) / .7) })],
    ['en-flottement', 'En flottement', u => ({ y: .3 * Math.sin(2 * Math.PI * u * 1.5), x: .08 * Math.sin(2 * Math.PI * u), r: 6 * Math.sin(2 * Math.PI * u) })],
    ['etirement', 'Étirement', u => ({ s: 1 + .55 * Math.sin(Math.PI * u) ** 2, y: -.3 * Math.sin(Math.PI * u) })],
    ['freinage', 'Freinage', u => ({ x: .85 * (1 - (1 - Math.min(1, u / .8)) ** 2.5), y: -.5 * (1 - (1 - Math.min(1, u / .8)) ** 2.5) })],
    ['impulsion', 'Impulsion', u => ({ y: -.8 * Math.exp(-u * 9) * (u > .02 ? 1 : u / .02), s: 1 + .5 * Math.exp(-u * 18) })],
    ['lourdeur', 'Lourdeur', u => ({ y: .5 * Math.sin(Math.PI * u) ** .7, s: 1 - .08 * Math.sin(Math.PI * u) })],
    ['obsessionnel', 'Obsessionnel', u => ({ y: -.3 * Math.abs(Math.sin(2 * Math.PI * u * 3)), rep: 6 })],
    ['par-vagues', 'Par vagues', u => ({ y: .4 * Math.sin(2 * Math.PI * u * 2) })],
    ['qui-avance', 'Qui avance', u => ({ x: .7 * u, y: -.1 * Math.abs(Math.sin(2 * Math.PI * u * 6)) })],
    ['qui-tourne', 'Qui tourne', u => ({ r: 360 * u, y: .25 * Math.sin(2 * Math.PI * u), x: .1 * Math.cos(2 * Math.PI * u) })],
    ['qui-veut-demarrer', 'Qui veut démarrer', u => ({ x: u < .75 ? .12 * Math.abs(Math.sin(2 * Math.PI * u * 2.67)) : .12 + .6 * ((u - .75) / .25), y: u < .75 ? 0 : -.7 * ((u - .75) / .25) })],
    ['divergence', 'Sans direction par divergence d\'information', u => ({ x: .3 * tmnNz(u * 3, 1), y: .5 * tmnNz(u * 3, 2), r: 30 * tmnNz(u * 2, 3) })],
    ['exces', 'Sans direction par excès d\'information', u => ({ x: .15 * tmnNz(u * 14, 4), y: .3 * tmnNz(u * 14, 5), s: 1 + .15 * tmnNz(u * 12, 6) })],
    ['stationnaire', 'Stationnaire', u => ({ s: 1 + .05 * Math.sin(2 * Math.PI * u * 4) })],
    ['sur-l-erre', 'Sur l\'erre', u => ({ x: .75 * (1 - Math.exp(-u * 5)), y: .3 * (1 - Math.exp(-u * 5)) })],
    ['suspension', 'Suspension-interrogation', u => ({ y: -.6 * (u < .5 ? (u / .5) ** 2 * (3 - 2 * u / .5) : 1), s: 1 + .1 * Math.max(0, u - .5) })],
    ['trajectoire-inexorable', 'Trajectoire inexorable', u => ({ x: .8 * u, y: .9 * u - .3 })],
  ] },
  { g: 'Gestes instrumentaux', items: [
    ['gliss-haut', 'Glissando montant', u => ({ y: -u * 3, abs: 1 })], ['gliss-bas', 'Glissando descendant', u => ({ y: u * 3, abs: 1 })],
    ['trille', 'Trille', u => ({ y: -(Math.floor(u * 14) % 2), abs: 1 })], ['mordant', 'Mordant', u => ({ y: u < .16 ? -(Math.floor(u * 18) % 2) : 0, abs: 1 })],
    ['vibrato', 'Vibrato', u => ({ y: .35 * Math.sin(2 * Math.PI * u * 6), abs: 1 })], ['tremolo', 'Trémolo', u => ({ rep: 8 })],
    ['rebond', 'Rebond', u => ({ y: -Math.abs(Math.sin(Math.PI * u * 4)) * (1 - u) * 3, abs: 1, rep: 4 })],
    ['bisbigliando', 'Bisbigliando', u => ({ y: .5 * tmnNz(u * 20, 7), abs: 1 })],
  ] },
  { g: 'Efforts de Laban (danse)', items: [
    ['flotter', 'Flotter', u => ({ y: .3 * Math.sin(2 * Math.PI * u), x: .3 * u })], ['glisser', 'Glisser', u => ({ y: -.5 * u, x: .6 * u })],
    ['presser', 'Presser', u => ({ y: .5 * Math.sin(Math.PI * u) ** .5, s: 1 - .2 * Math.sin(Math.PI * u) })], ['fouetter', 'Fouetter', u => ({ y: -Math.sin(Math.PI * u ** .3) })],
    ['tordre', 'Tordre', u => ({ r: 180 * Math.sin(Math.PI * u), y: .2 * Math.sin(4 * Math.PI * u) })], ['frapper', 'Frapper', u => ({ y: u < .2 ? -u / .2 * .6 : -.6 + 1.2 * Math.min(1, (u - .2) / .1) })],
    ['tapoter', 'Tapoter', u => ({ y: -.2 * Math.abs(Math.sin(Math.PI * u * 8)), rep: 8 })], ['epousseter', 'Épousseter', u => ({ y: -.5 * Math.exp(-u * 8) * Math.sin(20 * u) })],
  ] },
  { g: 'Mouvements du vivant', items: [
    ['ramper', 'Ramper', u => ({ x: .5 * u, y: .1 * Math.abs(Math.sin(Math.PI * u * 5)) })], ['bondir', 'Bondir', u => ({ y: -Math.abs(Math.sin(Math.PI * u * 2)) * .8, x: .6 * u })],
    ['voler', 'Voler (battements)', u => ({ y: .2 * Math.sin(2 * Math.PI * u * 5) - .5 * u })], ['nager', 'Nager (ondulation)', u => ({ y: .35 * Math.sin(2 * Math.PI * u * 2), x: .5 * u })],
    ['butiner', 'Butiner', u => ({ y: .5 * tmnNz(u * 6, 8), x: .3 * tmnNz(u * 5, 9) })], ['planer', 'Planer', u => ({ y: .4 * u, x: .7 * u })],
  ] },
];
const TMN_MOVK = {}; TMN_MOV.forEach(G => G.items.forEach(([k, l, f]) => { TMN_MOVK[k] = { l, f, g: G.g }; }));

// ---------- pitch helpers
const tmnLetter = s => ((s % 7) + 7) % 7, tmnOct = s => Math.floor(s / 7);   // C4 = step 28 → octave 4
function tmnKeyAlter(key, letter) { if (key > 0) return TMN_SHARPS.slice(0, key).includes(letter) ? 1 : 0; if (key < 0) return TMN_FLATS.slice(0, -key).includes(letter) ? -1 : 0; return 0; }
function tmnMidi(V, n, ds) {   // V: a staff view (clef + key), ds: diatonic offset (movements)
  const s = n.s + (ds || 0);
  if (V.clef === 'perc') return tmnDrum(s);
  const a = ds ? tmnKeyAlter(V.key, tmnLetter(s)) : n.a;
  return 12 * (tmnOct(s) + 1) + TMN_SEMI[tmnLetter(s)] + a;
}
function tmnDrum(s) { const m = { 29: 36, 30: 35, 31: 36, 32: 41, 33: 43, 34: 45, 35: 38, 36: 47, 37: 48, 38: 50, 39: 42, 40: 49, 41: 46, 42: 51 }; return m[s] ?? Math.max(35, Math.min(81, 36 + s - 31)); }
function tmnName(V, n) { const l = tmnLetter(n.s); return V.clef === 'perc' ? 'perc ' + tmnDrum(n.s) : 'do ré mi fa sol la si'.split(' ')[l] + ['♭♭', '♭', '', '♯', 'x'][n.a + 2] + (n.q ? (n.q > 0 ? '+¼' : '−¼') : '') + tmnOct(n.s); }

// ---------- model
function tmnNorm(T) {
  if (!T.parts) { T.parts = [{ name: '', clef: T.clef || 'G2', ev: T.ev || [] }]; delete T.clef; delete T.ev; }
  if (!T.sys) T.sys = 'solo'; if (T.bars == null) T.bars = 0;
  if (!T.curs) { T.curs = { ligne: T.cursor !== false, lumiere: false, balle: false, notes: false, mesure: false }; delete T.cursor; }
  if (T.defile == null) T.defile = false;
  if (!T.anim) T.anim = { mode: 'off', all: '', react: true, amp: 1 };
  for (const P of T.parts) for (const e of P.ev) if (e.dyn && !e.mv) { e.mv = { k: e.dyn.op ? 'op:' + e.dyn.op : 'lfo', amp: e.dyn.amp ?? 3, per: e.dyn.per ?? 2 }; delete e.dyn; }
  T.v = 2; return T;
}
/** A staff seen as a one-part score: key, metre… from T, clef and events from the part. */
function tmnView(T, P) { const v = Object.create(T); v.clef = P.clef; v.ev = P.ev; v.part = P; return v; }
function tmnNew(name) {
  return { id: 'i' + Date.now() + Math.random().toString(36).slice(2, 6), name: name || 'TMN ' + (uiL.filter(u => u.tmn).length + 1), frames: [], fps: 25, playT: 0, cvs: [],
    tmn: tmnNorm({ v: 2, sys: 'solo', parts: [{ name: '', clef: 'G2', ev: [{ d: 1, n: [{ s: 32, a: 0 }] }, { d: 1, n: [{ s: 33, a: 0 }] }, { d: 1, n: [{ s: 34, a: 0 }] }, { d: 1, n: [{ s: 35, a: 0 }] }] }],
      key: 0, meter: [4, 4], bars: 0, tempo: { mode: 'global', bpm: 90 }, prog: 0, vel: 90, play: 'boucle', curs: { ligne: true }, defile: false }) };
}
const tmnMeas = T => T.meter[0] * 4 / T.meter[1];   // quarter notes per bar
function tmnTimes(x) { const ev = Array.isArray(x) ? x : x.ev || tmnNorm(x).parts[0].ev; let t = 0; return ev.map(e => { const a = t; t += e.d; return a; }); }
function tmnLen(T) {
  tmnNorm(T); const m = tmnMeas(T), L = Math.max(0, ...T.parts.map(P => P.ev.reduce((s, e) => s + e.d, 0)));
  return Math.max(m, T.bars > 0 ? T.bars * m : Math.ceil(L / m - 1e-6) * m);
}
function tmnBpm(T) { return T.tempo.mode === 'propre' ? T.tempo.bpm : bpm; }
/** The movement of an event at phase u (0…1 through the note) → { dy (steps, up > 0), dx (fraction), s, r, rep }. LFO and
 *  operators are continuous (beat = the player's clock). */
function tmnMove(e, u, beat) {
  const M = e.mv; if (!M) return null;
  const amp = M.amp ?? 3;
  if (M.k === 'lfo' || (M.k || '').startsWith('op:')) {
    let v; const o = M.k !== 'lfo' && (projOps || []).find(x => 'op:' + x.id === M.k);
    if (o) { try { v = PROJ_OPS.value(o); } catch (err) { v = .5; } } else v = .5 + .5 * Math.sin(2 * Math.PI * (beat || 0) / Math.max(.25, M.per || 2));
    return { dy: (v * 2 - 1) * amp, dx: 0, s: 1, r: 0, cont: true };
  }
  const D = TMN_MOVK[M.k]; if (!D) return null;
  const q = D.f(Math.max(0, Math.min(1, u))) || {};
  return { dy: -(q.y || 0) * (q.abs ? amp / 3 : 2 * amp), dx: q.x || 0, s: q.s ?? 1, r: q.r || 0, rep: q.rep || 0 };
}


// ---------- drawing
const TMN_STAFF = 10;   // vertical distance between two staves of a system, in staff spaces
function tmnHeader(T, g, withMeter) { return 3.8 * g + Math.abs(T.key) * 1.05 * g + (withMeter ? 2.4 * g : 0) + .8 * g; }
const tmnHash = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
function tmnHeadShape(c, kind, open, g, filledCol) {
  c.beginPath();
  if (kind === 'x') { c.lineWidth = .2 * g; c.moveTo(-.5 * g, -.45 * g); c.lineTo(.5 * g, .45 * g); c.moveTo(-.5 * g, .45 * g); c.lineTo(.5 * g, -.45 * g); c.stroke(); return; }
  if (kind === 'losange') { c.moveTo(0, -.55 * g); c.lineTo(.6 * g, 0); c.lineTo(0, .55 * g); c.lineTo(-.6 * g, 0); c.closePath(); }
  else if (kind === 'triangle') { c.moveTo(0, -.55 * g); c.lineTo(.6 * g, .45 * g); c.lineTo(-.6 * g, .45 * g); c.closePath(); }
  else if (kind === 'carre') { c.rect(-.5 * g, -.45 * g, g, .9 * g); }
  else if (kind === 'slash') { c.lineWidth = .35 * g; c.moveTo(-.4 * g, .55 * g); c.lineTo(.4 * g, -.55 * g); c.stroke(); return; }
  else { c.rotate(-.35); c.ellipse(0, 0, .62 * g, .42 * g, 0, 0, 7); }
  if (open || kind === 'losange') { c.lineWidth = .17 * g; c.stroke(); } else c.fill();
}
/** An accidental (with quarter tones) at the left of x. */
function tmnAcc(c, a, q, x, y, g) {
  c.font = 1.9 * g + 'px ' + TMN_FONT; c.textAlign = 'right';
  const flatM = (xx) => { c.save(); c.translate(xx, 0); c.scale(-1, 1); c.textAlign = 'left'; c.fillText('♭', 0, y + .65 * g); c.restore(); };
  if (!q) { c.fillText(['♭♭', '♭', '♮', '♯', '×'][a + 2], x, y + .65 * g); }
  else if (q > 0) {   // ¼♯ (one stroke), ¾♯ (three strokes)
    const w = a > 0 ? 1.1 * g : .75 * g, x0 = x - w; c.lineWidth = .12 * g;
    c.beginPath(); for (const dy of [-.25, .35]) { c.moveTo(x0, y + dy * g + .15 * g); c.lineTo(x0 + w, y + dy * g - .15 * g); } c.stroke();
    c.lineWidth = .1 * g; c.beginPath(); const xs = a > 0 ? [x0 + .2 * g, x0 + w / 2, x0 + w - .2 * g] : [x0 + w / 2]; for (const vx of xs) { c.moveTo(vx, y - .9 * g); c.lineTo(vx, y + .9 * g); } c.stroke();
  } else { if (a < 0) { c.fillText('♭', x, y + .65 * g); flatM(x - 1.6 * g); } else flatM(x - .85 * g); }   // ¾♭ = ♭ + reversed ♭, ¼♭ = reversed ♭
  c.textAlign = 'left';
}
/** Textures around a note, animated (time in s). */
function tmnTexDraw(c, k, dens, x, span, y, g, time, seed, active) {
  const N = Math.round(6 + 30 * (dens ?? .5)), a0 = active ? 1 : .55;
  c.save();
  if (k === 'diffusion') {
    for (let i = 0; i < 4; i++) { const ph = (time * .5 + i / 4) % 1, r = g * (1 + ph * 3.5 * (.5 + (dens ?? .5))); c.globalAlpha = (1 - ph) * .35 * a0; c.lineWidth = .15 * g; c.beginPath(); c.ellipse(x + span * .3 * ph, y, r * 1.4, r, 0, 0, 7); c.stroke(); }
    const gr = c.createRadialGradient(x, y, 0, x, y, 3 * g); gr.addColorStop(0, 'rgba(255,255,255,' + .18 * a0 + ')'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.globalAlpha = 1; c.fillRect(x - 3 * g, y - 3 * g, 6 * g, 6 * g);
  } else if (k === 'particules') {
    for (let i = 0; i < N; i++) { const ph = (time * (.35 + .4 * tmnHash(seed, i)) + tmnHash(i, seed)) % 1; c.globalAlpha = (1 - ph) * a0; c.beginPath(); c.arc(x + ph * span, y + (tmnHash(i, seed + 3) - .5) * g * 5 * ph, .18 * g, 0, 7); c.fill(); }
  } else if (k === 'hachures') {
    c.beginPath(); c.rect(x - .2 * g, y - 2 * g, span, 4 * g); c.clip(); c.lineWidth = .1 * g; c.globalAlpha = .7 * a0;
    const st = g * (1.2 - .8 * (dens ?? .5)), off = (time * g * 3) % st;
    c.beginPath(); for (let xx = x - 4 * g + off; xx < x + span + 4 * g; xx += st) { c.moveTo(xx, y + 2 * g); c.lineTo(xx + 4 * g, y - 2 * g); } c.stroke();
  } else if (k === 'nuage') {
    for (let i = 0; i < N; i++) { const jx = tmnNz(time * .7 + i, seed + i), jy = tmnNz(time * .6 + i * 1.3, seed + i + 9); c.globalAlpha = .5 * a0; c.beginPath(); c.arc(x + span * .4 * (tmnHash(i, seed) + .1 * jx), y + g * 2.4 * (tmnHash(seed, i) - .5 + .15 * jy), .14 * g, 0, 7); c.fill(); }
  } else if (k === 'trame') {
    c.lineWidth = .08 * g; for (let i = 0; i < 4 + Math.round(6 * (dens ?? .5)); i++) { c.globalAlpha = (.25 + .45 * Math.abs(Math.sin(time * 3 + i))) * a0; const yy = y + (i - 3) * .35 * g; c.beginPath(); c.moveTo(x, yy); c.lineTo(x + span, yy); c.stroke(); }
  } else if (k === 'scintillement') {
    for (let i = 0; i < Math.ceil(N / 2); i++) { const b = Math.max(0, Math.sin(time * (3 + 4 * tmnHash(i, seed)) + i * 2.1)); if (b < .3) continue; const px = x + span * tmnHash(i, seed + 1), py = y + g * 3 * (tmnHash(seed + 2, i) - .5), r = .45 * g * b; c.globalAlpha = b * a0; c.lineWidth = .1 * g; c.beginPath(); c.moveTo(px - r, py); c.lineTo(px + r, py); c.moveTo(px, py - r); c.lineTo(px, py + r); c.stroke(); }
  }
  c.restore();
}
const TMN_SOUFFLE = u => ({ y: .12 * Math.sin(2 * Math.PI * u), r: 5 * Math.sin(2 * Math.PI * u + 1), s: 1 + .04 * Math.sin(4 * Math.PI * u) });
/** Animated notes (T.anim): the transform of the whole note at this moment — { tx, ty (px), r (°), s, glow } or null.
 *  mode 'lecture' = the note moves while it sounds; 'continu' = all the time, each note on its own cycle (its duration);
 *  movement = its own (menu Mouvement) or the one given to all the notes (anim.all, « souffle » = a light breathing);
 *  react = a jump / pulse at the attack. */
function tmnAnimXf(V, e, i, t, o, g) {
  const AN = V.anim; if (!AN || !AN.mode || AN.mode === 'off') return null;
  const K = AN.amp ?? 1, sounding = o.local != null && o.local >= t && o.local < t + e.d;
  const own = e.mv && e.mv.k, key = own || AN.all;
  let u = null;
  if (AN.mode === 'continu') { const sec = Math.max(.6, e.d * 60 / Math.max(1, o.bpm || bpm)) * (e.mv && e.mv.per && !TMN_MOVK[e.mv.k] ? 1 : 1); u = ((o.time || 0) / sec + i * .137) % 1; }
  else if (sounding) u = (o.local - t) / e.d;
  let tx = 0, ty = 0, r = 0, s = 1, glow = 0;
  if (u != null && key) {
    if (key === 'souffle') { const q = TMN_SOUFFLE(u); ty = q.y * g * 2 * K; r = q.r * K; s = 1 + (q.s - 1) * K; }
    else {
      const E = own ? e : { mv: { k: key, amp: 3 } }, m = tmnMove(E, u, o.beat), m0 = m && !m.cont ? tmnMove(E, 0, o.beat) : { dy: m ? m.dy : 0 };
      if (m) { ty = -(m.dy - (own ? m0.dy : 0)) * g / 2 * K; tx = (m.dx || 0) * g * 3 * K; r = (m.r || 0) * K; s = 1 + ((m.s ?? 1) - 1) * K; }
    }
  }
  if (AN.react !== false && sounding) { const k = (o.local - t) / Math.min(.35, e.d); if (k < 1) { s *= 1 + .45 * (1 - k); ty -= g * .9 * (1 - k) * Math.sin(Math.PI * Math.min(1, k * 1.4 + .3)); glow = 1.2 * (1 - k); } }
  return tx || ty || r || s !== 1 || glow ? { tx, ty, r, s, glow } : null;
}
/** One staff (lines, clef, key, metre, events) of the bars [m0, m1). o: { ink, meter, sel, selNote, local (beat being read),
 *  hl (highlight the sounding notes), time, signHead, active }. Returns hit-test data. */
function tmnStaff(c, V, x, y, g, u, m0, m1, o) {
  const ink = o.ink || '#eee', C = TMN_CLEFS[V.clef] || TMN_CLEFS.G2, bot = y + 4 * g, M = tmnMeas(V), times = tmnTimes(V.ev);
  const stepY = s => bot - (s - C.b) * g / 2;
  const hx = tmnHeader(V, g, o.meter), x0 = x + hx, xEnd = x0 + (m1 - m0) * M * u, time = o.time || 0;
  c.save(); c.strokeStyle = ink; c.fillStyle = ink; c.lineWidth = Math.max(.6, g * .09);
  if (o.active) { c.save(); c.fillStyle = 'rgba(190,150,255,.07)'; c.fillRect(x, y - g, xEnd - x, 6 * g); c.restore(); }
  for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(x, y + i * g); c.lineTo(xEnd, y + i * g); c.stroke(); }
  tmnClef(c, V.clef, x + .25 * g, y, g);
  const ksStep = V.key > 0 ? [38, 35, 39, 36, 33, 37, 34] : [34, 37, 33, 36, 32, 35, 31];
  c.font = 2.1 * g + 'px ' + TMN_FONT;
  for (let k = 0; k < Math.abs(V.key) && V.clef !== 'perc'; k++) {
    let s = ksStep[k] - 7 * Math.round((30 - C.b) / 7); while (s > C.b + 8) s -= 7; while (s < C.b - 1) s += 7;
    c.fillText(V.key > 0 ? '♯' : '♭', x + 3.7 * g + k * 1.05 * g, stepY(s) + .7 * g);
  }
  if (o.meter) { c.font = 'bold ' + 2.3 * g + 'px Georgia,serif'; c.textAlign = 'center'; const mx = x + hx - 1.5 * g; c.fillText(V.meter[0], mx, y + 1.85 * g); c.fillText(V.meter[1], mx, y + 3.85 * g); c.textAlign = 'left'; }
  if (V.part && V.part.name && o.names) { c.save(); c.font = 'italic ' + 1.3 * g + 'px Georgia,serif'; c.textAlign = 'right'; c.globalAlpha = .7; c.fillText(V.part.name, x - 1.7 * g, y + 2.4 * g); c.restore(); }
  const heads = [], evx = [];
  // positions first (glissandi need the next event)
  const pos = V.ev.map((e, i) => { const t = times[i]; return { t, vis: t >= m0 * M - 1e-6 && t < m1 * M - 1e-6, ex: x0 + (t - m0 * M) * u + .9 * g }; });
  const drawOne = (e, i) => {
    const P = pos[i]; if (!P.vis) return;
    const ex = P.ex, sel = o.sel === i, sounding = o.local != null && o.local >= P.t && o.local < P.t + e.d, col = sel ? '#ffd166' : (o.hl && sounding ? '#7ad7ff' : ink);
    c.fillStyle = col; c.strokeStyle = col;
    const span = Math.max(g, e.d * u - .4 * g), uNow = sounding ? (o.local - P.t) / e.d : 0;
    evx.push({ i, t: P.t, x: ex });
    const base = TMN_DUR.reduce((b, D) => (e.d >= D[0] * .99 && D[0] > b ? D[0] : b), 0) || .125, dotted = e.d > base * 1.2;
    if (e.tex && e.tex.k) { const hy0 = e.rest || !e.n.length ? y + 2 * g : stepY(e.n[0].s); tmnTexDraw(c, e.tex.k, e.tex.dens, ex, span, hy0, g, time, i * 7 + 3, sounding); }
    if (e.rest || !e.n.length) { tmnRest(c, base, ex, y, g); if (dotted) { c.beginPath(); c.arc(ex + 1.5 * g, y + 1.5 * g, .17 * g, 0, 7); c.fill(); } heads.push({ i, j: -1, x: ex, y: y + 2 * g }); return; }
    const mv = tmnMove(e, uNow, o.beat), mv0 = mv && !mv.cont ? tmnMove(e, 0, o.beat) : mv;
    const off = mv0 ? mv0.dy : 0;
    const steps = e.n.map(n => n.s + off), lo = Math.min(...steps), hi = Math.max(...steps) + (e.cluster || 0), up = (lo + hi) / 2 < C.b + 4;
    c.lineWidth = Math.max(.6, g * .09);
    for (const s of [...steps, hi]) { for (let L = C.b - 2; L >= s - .01; L -= 2) { c.beginPath(); c.moveTo(ex - .75 * g, stepY(L)); c.lineTo(ex + .75 * g, stepY(L)); c.stroke(); } for (let L = C.b + 10; L <= s + .01; L += 2) { c.beginPath(); c.moveTo(ex - .75 * g, stepY(L)); c.lineTo(ex + .75 * g, stepY(L)); c.stroke(); } }
    if (e.cluster) { c.save(); c.globalAlpha = .85; c.fillRect(ex - .55 * g, stepY(hi), 1.1 * g, stepY(lo) - stepY(hi)); c.restore(); }
    // movement: the trajectory through the note (graphic notation) and, while it sounds, the head travelling along it
    if (mv && !mv.cont) {
      c.save(); c.globalAlpha = .45; c.setLineDash([.3 * g, .35 * g]); c.lineWidth = Math.max(.5, g * .08); c.beginPath();
      for (let k = 0; k <= 30; k++) { const q = tmnMove(e, k / 30), px = ex + (k / 30) * span * .9 + q.dx * g * 2, py = stepY(e.n[0].s + q.dy); k ? c.lineTo(px, py) : c.moveTo(px, py); }
      c.stroke(); c.restore();
    }
    e.n.forEach((n, j) => {
      const s = n.s + off, hy = stepY(s);
      c.save(); c.translate(ex, hy);
      if (e.sign && o.signHead) { c.restore(); o.signHead(c, e.sign, ex, hy, g * 3.4 * (e.sign.sz || 1)); }
      else { tmnHeadShape(c, e.head, base >= 2, g); c.restore(); }
      if (o.selNote === j && sel) { c.save(); c.strokeStyle = '#ffd166'; c.lineWidth = 1; c.strokeRect(ex - g, hy - .7 * g, 2 * g, 1.4 * g); c.restore(); }
      const ka = tmnKeyAlter(V.key, tmnLetter(n.s));
      if (V.clef !== 'perc' && (n.a !== ka || n.show || n.q)) tmnAcc(c, n.a, n.q || 0, ex - .85 * g, hy, g);
      if (dotted) { c.beginPath(); c.arc(ex + 1.05 * g, hy - (Math.round(s) % 2 === C.b % 2 ? .5 * g : 0), .17 * g, 0, 7); c.fill(); }
      heads.push({ i, j, x: ex, y: hy });
    });
    if (mv && !mv.cont && sounding && !(V.anim && V.anim.mode && V.anim.mode !== 'off')) {   // the travelling head (when the notes are not animated as objects)
      const q = mv, px = ex + uNow * span * .9 + q.dx * g * 2, py = stepY(e.n[0].s + q.dy);
      c.save(); c.fillStyle = '#7ad7ff'; c.strokeStyle = '#7ad7ff'; c.shadowColor = '#7ad7ff'; c.shadowBlur = g; c.translate(px, py); c.rotate((q.r || 0) * Math.PI / 180); c.scale(q.s || 1, q.s || 1);
      if (e.sign && o.signHead) { c.restore(); o.signHead(c, e.sign, px, py, g * 3.4 * (e.sign.sz || 1) * (q.s || 1)); } else { tmnHeadShape(c, e.head, false, g); c.restore(); }
    }
    if (mv && mv.cont) { c.save(); c.globalAlpha = .45; c.lineWidth = Math.max(.5, g * .08); c.beginPath(); const A = (e.mv.amp ?? 3) * g / 2, y0 = stepY((lo + hi) / 2 - off); for (let k = -6; k <= 6; k++) { const yy = y0 - Math.sin(k / 2) * A; k === -6 ? c.moveTo(ex + k * .12 * g + 1.6 * g, yy) : c.lineTo(ex + k * .12 * g + 1.6 * g, yy); } c.stroke(); c.restore(); }
    if (base < 4 && !e.sign) {   // stem + flags
      const sx = up ? ex + .55 * g : ex - .55 * g, y1 = stepY(up ? lo : hi), y2 = up ? stepY(hi) - 3.4 * g : stepY(lo) + 3.4 * g;
      c.lineWidth = Math.max(.7, g * .11); c.beginPath(); c.moveTo(sx, y1); c.lineTo(sx, y2); c.stroke();
      const nf = base <= .125 ? 3 : base <= .25 ? 2 : base <= .5 ? 1 : 0;
      for (let f = 0; f < nf; f++) { const fy = y2 + (up ? 1 : -1) * f * .75 * g; c.beginPath(); c.moveTo(sx, fy); c.bezierCurveTo(sx + .3 * g, fy + (up ? 1 : -1) * .9 * g, sx + 1.3 * g, fy + (up ? 1 : -1) * 1.2 * g, sx + .9 * g, fy + (up ? 1 : -1) * 2.3 * g); c.lineWidth = Math.max(.7, g * .16); c.stroke(); }
    }
    if (e.ferm) { const fy = Math.min(y, stepY(hi)) - 1.4 * g; c.lineWidth = .15 * g; c.beginPath(); c.arc(ex, fy, .8 * g, Math.PI, 0); c.stroke(); c.beginPath(); c.arc(ex, fy - .1 * g, .15 * g, 0, 7); c.fill(); }
    if (e.nu) { c.save(); c.font = 'italic bold ' + 1.4 * g + 'px Georgia,serif'; c.textAlign = 'center'; c.fillText(e.nu, ex, Math.max(bot, stepY(lo)) + 2.6 * g); c.restore(); }
    if (e.gliss) {   // straight line to the next event's first head
      const nx = pos[i + 1], ne = V.ev[i + 1];
      if (nx && ne && !ne.rest && ne.n.length) { c.save(); c.lineWidth = Math.max(.6, g * .12); c.beginPath(); c.moveTo(ex + .8 * g, stepY(e.n[0].s + off)); c.lineTo(nx.ex - .9 * g, stepY(ne.n[0].s)); c.stroke(); c.font = 'italic ' + .9 * g + 'px Georgia,serif'; c.globalAlpha = .7; c.fillText('gliss.', (ex + nx.ex) / 2 - g, (stepY(e.n[0].s + off) + stepY(ne.n[0].s)) / 2 - .5 * g); c.restore(); }
    }
  };
  // v124 — ANIMATED NOTES: in this mode the whole note (head, stem, flags, accidentals, rest…) moves as an object
  V.ev.forEach((e, i) => {
    const P = pos[i]; if (!P.vis) return;
    const A = o.anim !== false ? tmnAnimXf(V, e, i, P.t, o, g) : null;
    if (!A) return drawOne(e, i);
    const ay = e.rest || !e.n.length ? y + 2 * g : stepY(e.n[0].s);
    c.save(); c.translate(P.ex + A.tx, ay + A.ty); c.rotate(A.r * Math.PI / 180); c.scale(A.s, A.s); c.translate(-P.ex, -ay);
    if (A.glow) { c.shadowColor = '#7ad7ff'; c.shadowBlur = g * A.glow; }
    drawOne(e, i); c.restore();
  });
  if (o.insBeat != null && o.insBeat >= m0 * M - 1e-6 && o.insBeat <= m1 * M + 1e-6) { const ix = x0 + (o.insBeat - m0 * M) * u + .9 * g; c.save(); c.strokeStyle = 'rgba(255,209,102,.6)'; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(ix, y - 2 * g); c.lineTo(ix, bot + 2 * g); c.stroke(); c.restore(); }
  c.restore();
  return { x0, u, y, g, bot, cb: C.b, heads, evx, m0, m1, xEnd };
}

const TMN_CLEF_BOX = { G: [-1.6, 5.5], F: [-.15, 3.1], C: [-2, 2], perc: [1, 3] };   // vertical extent in staff spaces (G, F: from the top line; C: around its line; perc: from the top line)
function tmnClef(c, clef, x, y, g) {
  const C = TMN_CLEFS[clef] || TMN_CLEFS.G2, kind = clef === 'perc' ? 'perc' : clef[0], glyph = clef === 'G2-8' ? TMN_CLEFS.G2.g : C.g;
  if (kind === 'perc') { c.fillRect(x + .4 * g, y + g, .45 * g, 2 * g); c.fillRect(x + 1.2 * g, y + g, .45 * g, 2 * g); return; }
  let top, bot;
  if (kind === 'C') { const ly = y + 4 * g - (TMN_CLEF_LINE[clef] - 1) * g; top = ly - 2 * g; bot = ly + 2 * g; }
  else { top = y + TMN_CLEF_BOX[kind][0] * g; bot = y + TMN_CLEF_BOX[kind][1] * g; }
  const S0 = 4 * g; c.font = S0 + 'px ' + TMN_FONT; c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  const m = c.measureText(glyph), asc = m.actualBoundingBoxAscent || S0 * .75, desc = m.actualBoundingBoxDescent || S0 * .25, h = asc + desc;
  if (!(h > 1)) { c.fillText(C.l[0], x, y + 3 * g); return; }
  const k = (bot - top) / h; c.font = S0 * k + 'px ' + TMN_FONT; c.fillText(glyph, x, top + asc * k);
  if (clef === 'G2-8') { c.font = 1.1 * g + 'px Georgia,serif'; c.fillText('8', x + .9 * g, bot + .9 * g); }
}
function tmnRest(c, base, x, y, g) {
  if (base >= 4) { c.fillRect(x - .6 * g, y + g, 1.2 * g, .5 * g); return; }
  if (base >= 2) { c.fillRect(x - .6 * g, y + 1.5 * g, 1.2 * g, .5 * g); return; }
  c.save(); c.lineWidth = .22 * g; c.lineCap = 'round';
  if (base >= 1) { c.beginPath(); c.moveTo(x - .2 * g, y + .6 * g); c.lineTo(x + .4 * g, y + 1.4 * g); c.lineTo(x - .3 * g, y + 2.1 * g); c.lineTo(x + .4 * g, y + 2.9 * g); c.quadraticCurveTo(x - .6 * g, y + 2.7 * g, x - .1 * g, y + 3.5 * g); c.stroke(); }
  else { const nf = base <= .125 ? 3 : base <= .25 ? 2 : 1; c.beginPath(); c.moveTo(x + .5 * g, y + 1.3 * g); c.lineTo(x - .2 * g, y + 3.3 * g); c.stroke(); for (let f = 0; f < nf; f++) { c.beginPath(); c.arc(x - .2 * g + f * .2 * g, y + 1.5 * g + f * .8 * g, .25 * g, 0, 7); c.fill(); c.beginPath(); c.moveTo(x - .2 * g + f * .2 * g, y + 1.6 * g + f * .8 * g); c.quadraticCurveTo(x + .2 * g, y + 1.8 * g + f * .8 * g, x + .5 * g + f * .2 * g, y + 1.3 * g + f * .8 * g); c.stroke(); } }
  c.restore();
}

/** A whole system (all the parts, stacked) for the bars [m0, m1), with its bar lines, brace / bracket and reading cursors.
 *  Returns { staves: [ { p, ...tmnStaff data } ], x0, u, g, top, bottom }. */
function tmnScore(c, T, x, y, g, u, m0, m1, o) {
  tmnNorm(T); const S = TMN_SYS[T.sys] || TMN_SYS.solo, M = tmnMeas(T), staves = [], ink = o.ink || '#eee';
  const names = T.parts.length > 1 && o.names !== false, xs = x + (names ? 3.4 * g : 0) + (S.brace || S.bracket ? 1.4 * g : 0);
  T.parts.forEach((P, p) => {
    const L = tmnStaff(c, tmnView(T, P), xs, y + p * TMN_STAFF * g, g, u, m0, m1, Object.assign({}, o, { sel: o.part === p ? o.sel : -1, selNote: o.selNote, insBeat: o.part === p ? o.insBeat : null, active: o.part === p && T.parts.length > 1 && o.showActive, hl: o.local != null && T.curs && T.curs.notes, names }));
    staves.push(Object.assign({ p }, L));
  });
  const top = y, bottom = staves[staves.length - 1].bot, x0 = staves[0].x0, xEnd = staves[0].xEnd;
  c.save(); c.strokeStyle = ink; c.fillStyle = ink; c.lineWidth = Math.max(.6, g * .09);
  // bar lines through the system
  for (let m = m0 + 1; m <= m1; m++) { const bx = x0 + (m - m0) * M * u; if (m === m1) continue; c.beginPath(); c.moveTo(bx, top); c.lineTo(bx, bottom); c.stroke(); }
  c.beginPath(); c.moveTo(xs, top); c.lineTo(xs, bottom); c.stroke();
  if (m1 * M >= tmnLen(T) - 1e-6) { c.fillRect(xEnd - .35 * g, top, .35 * g, bottom - top); c.beginPath(); c.moveTo(xEnd - .8 * g, top); c.lineTo(xEnd - .8 * g, bottom); c.stroke(); }
  else { c.beginPath(); c.moveTo(xEnd, top); c.lineTo(xEnd, bottom); c.stroke(); }
  if (S.brace && T.parts.length > 1) {   // { of the piano
    const bx = xs - .5 * g, h = bottom - top, my = top + h / 2; c.lineWidth = .25 * g; c.beginPath();
    c.moveTo(bx, top); c.quadraticCurveTo(bx - 1.1 * g, top + h * .1, bx - .6 * g, my - h * .15); c.quadraticCurveTo(bx - .4 * g, my - .1 * h, bx - 1 * g, my);
    c.quadraticCurveTo(bx - .4 * g, my + .1 * h, bx - .6 * g, my + h * .15); c.quadraticCurveTo(bx - 1.1 * g, bottom - h * .1, bx, bottom); c.stroke();
  } else if (S.bracket && T.parts.length > 1) {   // [ of the choir / quartet
    const bx = xs - .8 * g; c.fillRect(bx, top - .6 * g, .45 * g, bottom - top + 1.2 * g); c.lineWidth = .2 * g;
    c.beginPath(); c.moveTo(bx, top - .6 * g); c.quadraticCurveTo(bx + .8 * g, top - .7 * g, bx + 1.4 * g, top - 1.3 * g); c.moveTo(bx, bottom + .6 * g); c.quadraticCurveTo(bx + .8 * g, bottom + .7 * g, bx + 1.4 * g, bottom + 1.3 * g); c.stroke();
  }
  // reading cursors (all can be combined; none = no cursor)
  const L = o.local, K = T.curs || {};
  if (L != null && L >= m0 * M - 1e-6 && L <= m1 * M + 1e-6) {
    const cx = x0 + (L - m0 * M) * u + .3 * g;
    if (K.mesure) { const m = Math.floor(L / M + 1e-9); if (m >= m0 && m < m1) { c.save(); c.fillStyle = 'rgba(120,200,255,.10)'; c.fillRect(x0 + (m - m0) * M * u, top - g, M * u, bottom - top + 2 * g); c.restore(); } }
    if (K.lumiere) { c.save(); const gr = c.createLinearGradient(cx - 4 * g, 0, cx + 1.5 * g, 0); gr.addColorStop(0, 'rgba(255,220,140,0)'); gr.addColorStop(.85, 'rgba(255,220,140,.28)'); gr.addColorStop(1, 'rgba(255,220,140,0)'); c.fillStyle = gr; c.fillRect(cx - 4 * g, top - 1.5 * g, 5.5 * g, bottom - top + 3 * g); c.restore(); }
    if (K.ligne) { c.save(); c.strokeStyle = 'rgba(120,200,255,.95)'; c.lineWidth = Math.max(1.2, g * .2); c.shadowColor = c.strokeStyle; c.shadowBlur = g * .8; c.beginPath(); c.moveTo(cx, top - 1.2 * g); c.lineTo(cx, bottom + 1.2 * g); c.stroke(); c.restore(); }
    if (K.balle) {   // a ball bouncing from note to note above the system (on the first part that has notes)
      const st = staves.find(s => s.evx.length) || staves[0], ev = st.evx;
      let k = ev.length - 1; while (k > 0 && ev[k].t > L) k--;
      if (ev.length) {
        const a = ev[k], b = ev[k + 1] || { t: a.t + (T.parts[st.p].ev[a.i].d), x: a.x + T.parts[st.p].ev[a.i].d * u }, f = Math.max(0, Math.min(1, (L - a.t) / Math.max(1e-6, b.t - a.t)));
        const bx = a.x + (b.x - a.x) * f, by = top - 1.6 * g - Math.sin(Math.PI * f) * 2.6 * g;
        c.save(); c.fillStyle = '#ffd166'; c.shadowColor = '#ffd166'; c.shadowBlur = g; c.beginPath(); c.arc(bx, by, .55 * g, 0, 7); c.fill(); c.restore();
      }
    }
  }
  c.restore();
  return { staves, x0, u, g, top, bottom, xEnd };
}
/** The whole score in a W×H box: wrapped in systems to fill the box (board, thumbnails), or one line scrolling under a fixed
 *  cursor (T.defile). */
function tmnDraw(c, W, H, T, o) {
  tmnNorm(T); const M = tmnMeas(T), nm = Math.max(1, Math.round(tmnLen(T) / M)), np = T.parts.length, sysG = (np - 1) * TMN_STAFF + 9, names = np > 1 ? 3 : 0;
  if (T.defile && o.local != null) {   // scrolling: one line, the reading point at a third of the width
    const g = Math.min(H / (sysG + 2), W / 40), u = 3.4 * g, hx = tmnHeader(T, g, true) + names * g + 1.4 * g, wAll = nm * M * u;
    const y = (H - (sysG - 5) * g) / 2 - .5 * g, off = W * .33 - (hx + o.local * u);
    c.save(); c.beginPath(); c.rect(0, 0, W, H); c.clip();
    for (const k of (T.play === 'boucle' ? [0, 1, -1] : [0])) tmnScore(c, T, .3 * g + off + k * wAll, y, g, u, 0, nm, Object.assign({}, o, { meter: true, local: k === 0 ? o.local : null }));
    c.restore(); return;
  }
  let best = null;
  for (let Ln = 1; Ln <= Math.min(6, nm); Ln++) {
    const per = Math.ceil(nm / Ln), wg = tmnHeader(T, 1, true) + names + 1.4 + per * M * 3.4 + 1, hg = Ln * (sysG + 2) + 1, g = Math.min(W / wg, H / hg);
    if (!best || g > best.g) best = { Ln, per, g };
  }
  const { Ln, per, g } = best, u = 3.4 * g, sysH = (sysG + 2) * g, top = (H - Ln * sysH) / 2 + 2.5 * g;
  for (let l = 0; l < Ln; l++) {
    const m0 = l * per, m1 = Math.min(nm, m0 + per); if (m0 >= m1) break;
    tmnScore(c, T, .3 * g, top + l * sysH, g, u, m0, m1, Object.assign({}, o, { meter: l === 0, local: o.local != null && o.local >= m0 * M - 1e-6 && o.local < m1 * M + 1e-6 ? o.local : null }));
  }
}

// ---------- the dA hook: a TMN on a board point / in the catalogue (called by dA, SECTION 7)
function tmnDrawItem(ctx, s, u, color) {
  const T = tmnNorm(u.tmn), P = TMNP.get(u.id), onBoard = !!P && P.on;
  const local = onBoard && P.local != null ? P.local : (TMNE.item === u && TMNE.playing ? TMNE.local : null);
  tmnDraw(ctx, s, s, T, { ink: color || '#f2f2f2', local, beat: gBeat, time: performance.now() / 1000, bpm: tmnBpm(T), signHead: tmnSignHead });
}
/** Draws a sign of the catalogue as a note head: the sign is cropped to what it actually draws (its box, grown over its
 *  first seconds so that its own motion stays inside) and fitted to the size asked (sz = the head size × the « taille » of the note). */
function tmnSignHead(c, sg, x, y, sz) {
  const H = tmnSignCanvas(sg); if (!H) { c.beginPath(); c.arc(x, y, sz / 3, 0, 7); c.fill(); return; }
  const b = H.bb; if (!b || b.x1 <= b.x0) { c.drawImage(H.cv, x - sz / 2, y - sz / 2, sz, sz); return; }
  const w = b.x1 - b.x0, h = b.y1 - b.y0, k = sz / Math.max(w, h);
  c.drawImage(H.cv, b.x0, b.y0, w, h, x - w * k / 2, y - h * k / 2, w * k, h * k);
}
const TMN_SIGN_CV = new Map(), TMN_SIGN_RES = 128;
function tmnSignCanvas(sg) {
  let H = TMN_SIGN_CV.get(sg.type + sg.id);
  if (!H) { const cv = document.createElement('canvas'); cv.width = cv.height = TMN_SIGN_RES; H = { cv, bb: null, n: 0 }; TMN_SIGN_CV.set(sg.type + sg.id, H); }
  const g = H.cv.getContext('2d', { willReadFrequently: true }), R = TMN_SIGN_RES;
  try {
    if (sg.type === 'proc') { const u = uL.find(x => x.id === sg.id); if (!u) return null; dU(g, R, u.t, u, {}); }
    else { const u = (sg.type === 'anim' ? uaL : uiL).find(x => x.id === sg.id); if (!u || u.tmn) return null; dA(g, R, u, {}); }
  } catch (e) { return null; }
  if (H.n < 240 ? H.n % 6 === 0 : H.n % 90 === 0) {   // the drawn box (alpha), grown over time
    const d = g.getImageData(0, 0, R, R).data; let x0 = R, y0 = R, x1 = -1, y1 = -1;
    for (let yy = 0; yy < R; yy += 2) for (let xx = 0; xx < R; xx += 2) if (d[(yy * R + xx) * 4 + 3] > 12) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
    if (x1 >= 0) { const m = 3; x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(R, x1 + m); y1 = Math.min(R, y1 + m); H.bb = H.bb ? { x0: Math.min(H.bb.x0, x0), y0: Math.min(H.bb.y0, y0), x1: Math.max(H.bb.x1, x1), y1: Math.max(H.bb.y1, y1) } : { x0, y0, x1, y1 }; }
  }
  H.n++;
  return H;
}


/* ---------- SOUND: built-in synth (Web Audio) or a Web MIDI output ---------- */
const TMNA = { ctx: null, master: null, midi: null, out: localStorage.getItem('tmn-out') || 'synth', noise: null };
function tmnAudio() {
  if (!TMNA.ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; TMNA.ctx = new AC();
    TMNA.master = TMNA.ctx.createGain(); TMNA.master.gain.value = .5;
    const comp = TMNA.ctx.createDynamicsCompressor(); TMNA.master.connect(comp); comp.connect(TMNA.ctx.destination);
    const nb = TMNA.ctx.createBuffer(1, TMNA.ctx.sampleRate, TMNA.ctx.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; TMNA.noise = nb;
  }
  if (TMNA.ctx.state === 'suspended') TMNA.ctx.resume();
  return TMNA.ctx;
}
addEventListener('pointerdown', () => { if (TMNA.ctx && TMNA.ctx.state === 'suspended') TMNA.ctx.resume(); }, true);
async function tmnMidiInit() {
  if (TMNA.midi || !navigator.requestMIDIAccess) return TMNA.midi;
  try { TMNA.midi = await navigator.requestMIDIAccess(); TMNA.midi.onstatechange = () => tmnEdOutputs(); } catch (e) { TMNA.midi = null; }
  return TMNA.midi;
}
function tmnPort() { if (TMNA.out === 'synth' || !TMNA.midi) return null; return TMNA.midi.outputs.get(TMNA.out) || null; }
// per GM family: oscillators [type, ratio, gain, detune], attack a, decay dec → sustain level s, release r, lowpass ×f, vibrato, breath noise
const TMN_SYN = [
  { osc: [['triangle', 1, .7], ['sine', 2, .25], ['sine', 3, .08]], a: .004, dec: .5, s: .15, r: .25, lv: 1, lp: 8 },          // pianos
  { osc: [['sine', 1, .8], ['sine', 4, .2]], a: .002, dec: .35, s: .05, r: .3, lv: 1 },                                         // chromatic percussion
  { osc: [['sine', 1, .5], ['sine', 2, .35], ['sine', 3, .2], ['sine', 4, .1]], a: .02, s: 1, r: .08, lv: .8 },                 // organs
  { osc: [['sawtooth', 1, .6], ['triangle', 1, .3]], a: .003, dec: .25, s: .12, r: .15, lv: 1, lp: 5, lpEnv: 3 },               // guitars
  { osc: [['triangle', 1, .8], ['sawtooth', 1, .2]], a: .006, dec: .4, s: .35, r: .1, lv: 1.1, lp: 4 },                         // basses
  { osc: [['sawtooth', 1, .45, -6], ['sawtooth', 1, .45, 7]], a: .09, s: 1, r: .3, lv: .7, lp: 4, vib: 1 },                      // strings
  { osc: [['sawtooth', 1, .3, -10], ['sawtooth', 1, .3, 0], ['sawtooth', 1, .3, 11]], a: .15, s: 1, r: .4, lv: .65, lp: 3.5 },   // ensembles, choirs
  { osc: [['sawtooth', 1, .7]], a: .04, s: .9, dec: .3, r: .12, lv: .7, lp: 3, lpEnv: 2.5, q: 1.5 },                             // brass
  { osc: [['square', 1, .45], ['sine', 2, .15]], a: .03, s: 1, r: .08, lv: .55, lp: 4, vib: 1 },                                 // reeds
  { osc: [['sine', 1, .8], ['sine', 2, .08]], a: .05, s: 1, r: .1, lv: .8, vib: 1, noise: .06 },                                  // pipes, flutes
  { osc: [['square', 1, .4], ['sawtooth', 1.003, .3]], a: .01, s: 1, r: .1, lv: .55, lp: 6 },                                    // synth lead
  { osc: [['sawtooth', 1, .3, -12], ['sawtooth', 1, .3, 12], ['triangle', .5, .3]], a: .35, s: 1, r: .8, lv: .6, lp: 2.5 },      // pads
  { osc: [['sine', 1, .5], ['triangle', 1.5, .3]], a: .2, s: .8, dec: .5, r: .6, lv: .6 },                                       // synth fx
  { osc: [['sawtooth', 1, .5], ['sine', 2, .2]], a: .002, dec: .3, s: .1, r: .2, lv: 1, lp: 6, lpEnv: 2 },                       // ethnic (plucked)
  { osc: [['sine', 1, .9]], a: .001, dec: .12, s: 0, r: .1, lv: 1.2 },                                                            // percussive
  { osc: [['sine', 1, .3]], a: .01, dec: .3, s: .2, r: .3, lv: .5, noise: .5 },                                                   // sound fx
];
function tmnDrumSynth(A, n, v, t0) {
  const out = A.createGain(); out.connect(TMNA.master);
  const tone = (f0, f1, d, gain) => { const o = A.createOscillator(), g = A.createGain(); o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f1, t0 + d); g.gain.setValueAtTime(gain * v, t0); g.gain.exponentialRampToValueAtTime(.001, t0 + d); o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + d + .05); };
  const noise = (fq, d, gain, type) => { const s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain(); s.buffer = TMNA.noise; f.type = type || 'highpass'; f.frequency.value = fq; g.gain.setValueAtTime(gain * v, t0); g.gain.exponentialRampToValueAtTime(.001, t0 + d); s.connect(f); f.connect(g); g.connect(out); s.start(t0); s.stop(t0 + d + .05); };
  if (n === 35 || n === 36) tone(150, 45, .35, 1.6);
  else if (n === 38 || n === 40) { tone(220, 120, .12, .6); noise(1500, .18, .8, 'bandpass'); }
  else if (n === 42 || n === 44) noise(7000, .05, .5);
  else if (n === 46) noise(6500, .25, .45);
  else if (n === 49 || n === 57 || n === 51 || n === 59) noise(5000, n === 51 || n === 59 ? .4 : 1.2, .45);
  else if (n >= 41 && n <= 50) tone(80 + (n - 41) * 22, 50 + (n - 41) * 12, .3, 1);
  else noise(2500, .08, .6, 'bandpass');
}

/** Plays one note. when / dur in seconds. ch: MIDI channel (9 = drums). opt: { cents, curve: [semitones…] (pitch path through
 *  the note), kind: 'noise' | 'harm' } — curves, quarter tones and kinds are heard with the built-in synth (MIDI: the quarter
 *  tone as a pitch bend, the rest at the written pitch). */
function tmnNote(prog, ch, midi, vel, when, dur, opt) {
  opt = opt || {};
  const port = tmnPort();
  if (port) {
    const t = performance.now() + when * 1000;
    if (ch !== 9) { const b = 8192 + Math.round((opt.cents || 0) / 200 * 8191); port.send([0xE0 | ch, b & 127, (b >> 7) & 127], t - 1); }
    port.send([0x90 | ch, midi & 127, vel & 127], t); port.send([0x80 | ch, midi & 127, 0], t + Math.max(30, dur * 1000 - 8));
    return;
  }
  const A = tmnAudio(), t0 = A.currentTime + Math.max(0, when), v = Math.pow(vel / 127, 1.5) * .55;
  if (ch === 9) return tmnDrumSynth(A, midi, v, t0);
  const f = 440 * Math.pow(2, (midi - 69 + (opt.cents || 0) / 100) / 12), out = A.createGain(); out.connect(TMNA.master);
  if (opt.kind === 'noise') { const n = A.createBufferSource(), bp = A.createBiquadFilter(); n.buffer = TMNA.noise; n.loop = true; bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 6; out.gain.setValueAtTime(v * 1.6, t0); out.gain.setTargetAtTime(0, t0 + Math.min(dur, .08), .05); n.connect(bp); bp.connect(out); n.start(t0); n.stop(t0 + dur + .5); return; }
  const fam = prog >> 3, P = opt.kind === 'harm' ? { osc: [['sine', 2, .7]], a: .02, s: .8, r: .3, lv: .6 } : (TMN_SYN[fam] || TMN_SYN[0]), env = out.gain, end = t0 + dur, rel = P.r;
  env.setValueAtTime(0, t0); env.linearRampToValueAtTime(v * P.lv, t0 + P.a);
  if (P.dec) env.setTargetAtTime(v * P.lv * P.s, t0 + P.a, P.dec);
  env.cancelScheduledValues(end); env.setTargetAtTime(0, end, rel);
  let node = out;
  if (P.lp) { const lp = A.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(Math.min(16000, f * P.lp * (P.lpEnv || 1)), t0); if (P.lpEnv) lp.frequency.setTargetAtTime(Math.min(16000, f * P.lp), t0 + .01, .12); lp.Q.value = P.q || .7; lp.connect(out); node = lp; }
  const curve = opt.curve && opt.curve.length > 1 ? opt.curve : null;
  for (const [type, mul, gain, det] of P.osc) {
    const o = A.createOscillator(), gg = A.createGain(); o.type = type; o.frequency.value = f * mul; if (det) o.detune.value = det; gg.gain.value = gain;
    if (curve) { try { o.frequency.setValueCurveAtTime(Float32Array.from(curve, sm => f * mul * Math.pow(2, sm / 12)), t0, Math.max(.02, dur)); } catch (e) {} }
    if (P.vib) { const l = A.createOscillator(), lg = A.createGain(); l.frequency.value = 5.2; lg.gain.value = f * mul * .006; l.connect(lg); lg.connect(o.frequency); l.start(t0 + .15); l.stop(end + rel * 5); }
    o.connect(gg); gg.connect(node); o.start(t0); o.stop(end + rel * 6);
  }
  if (P.noise) { const n = A.createBufferSource(), ng = A.createGain(), bp = A.createBiquadFilter(); n.buffer = TMNA.noise; bp.type = 'bandpass'; bp.frequency.value = f * 2; ng.gain.setValueAtTime(P.noise, t0); ng.gain.setTargetAtTime(P.noise * .3, t0, .05); n.connect(bp); bp.connect(ng); ng.connect(out); n.start(t0); n.stop(end + .2); }
}
/** MIDI channels: every part of every TMN gets its own (percussion parts: 10th channel). */
function tmnChannel(u, p) {
  let k = 0;
  for (const x of uiL) { if (!x.tmn) continue; tmnNorm(x.tmn); for (let q = 0; q < x.tmn.parts.length; q++) { if (x === u && q === (p || 0)) { if (x.tmn.parts[q].clef === 'perc') return 9; const c = k % 15; return c >= 9 ? c + 1 : c; } if (x.tmn.parts[q].clef !== 'perc') k++; } }
  return 0;
}
function tmnProgram(u) {
  const port = tmnPort(); if (!port) return;
  tmnNorm(u.tmn).parts.forEach((P, p) => { const ch = tmnChannel(u, p); if (ch !== 9) port.send([0xC0 | ch, (P.prog ?? u.tmn.prog) & 127]); });
}
/** Sounds one event (all its notes, movement, glissando, cluster, texture) at absolute beat `at`, the clock being at `now`. */
function tmnPlayEvent(u, V, i, at, now, spb, ch, prog) {
  const T = u.tmn, e = V.ev[i]; if (e.rest || !e.n.length) return;
  const vel = e.nu ? TMN_NU[e.nu] : (T.vel || 90), when = Math.max(0, (at - now) * spb) + .03, dur = e.d * spb * (e.ferm ? 2 : 1) * .95;
  const kind = e.head === 'x' ? 'noise' : e.head === 'losange' ? 'harm' : null;
  const mv0 = tmnMove(e, 0, at), D = e.mv && TMN_MOVK[e.mv.k];
  let notes = e.n.slice();
  if (e.cluster) { const lo = Math.min(...e.n.map(n => n.s)); for (let s = lo + 1; s <= lo + e.cluster; s++) if (!notes.some(n => n.s === s)) notes.push({ s, a: tmnKeyAlter(V.key, tmnLetter(s)) }); }
  const ne = V.ev[i + 1];
  for (const n of notes) {
    const ds0 = mv0 && mv0.cont ? Math.round(mv0.dy) : 0, midi = tmnMidi(V, n, ds0), cents = (n.q || 0) * 50;
    let curve = null, rep = 0;
    if (D && e.mv.snd !== false) {   // the movement as a pitch path (semitones ≈ steps × 12 / 7)
      curve = []; for (let k = 0; k <= 32; k++) curve.push(tmnMove(e, k / 32).dy * 12 / 7);
      rep = tmnMove(e, .5).rep || 0;
    }
    if (e.gliss && ne && !ne.rest && ne.n.length) { const tgt = tmnMidi(V, ne.n[0]) - midi; curve = []; for (let k = 0; k <= 32; k++) curve.push((curve.length ? 0 : 0) + tgt * (k / 32) ** 1.5); }
    if (rep > 1) { for (let r = 0; r < rep; r++) tmnNote(prog, ch, midi + Math.round(curve ? curve[Math.round(r / rep * 32)] : 0), vel * (1 - r / rep * .4), when + r * dur / rep, dur / rep * .9, { cents, kind }); }
    else tmnNote(prog, ch, midi, vel, when, dur, { cents, curve, kind });
  }
  if (e.tex && e.tex.k) tmnTexSound(e.tex, prog, ch, tmnMidi(V, e.n[0]), vel, when, dur);
}
/** The textures heard (built-in synth or MIDI): particles = grains, hatchings = tremolo, diffusion = soft cloud, cloud = neighbour
 *  notes, weft = noise band, sparkle = high pings. */
function tmnTexSound(X, prog, ch, midi, vel, when, dur) {
  const d = X.dens ?? .5, R = (i, k) => tmnHash(i + midi, k);
  if (X.k === 'particules') { const n = 4 + Math.round(14 * d); for (let i = 0; i < n; i++) tmnNote(prog, ch, midi + Math.round((R(i, 1) - .5) * 6), vel * .5, when + R(i, 2) * dur, .06 + .06 * R(i, 3)); }
  else if (X.k === 'hachures') { const n = Math.max(2, Math.round(dur / (.06 + .08 * (1 - d)))); for (let i = 0; i < n; i++) tmnNote(prog, ch, midi, vel * (.45 + .2 * (i % 2)), when + i * dur / n, dur / n * .8); }
  else if (X.k === 'diffusion') { for (const c of [-14, 9, 23]) tmnNote(89, ch, midi, vel * .35 * d + 10, when, dur * 1.4, { cents: c }); }
  else if (X.k === 'nuage') { const n = 3 + Math.round(4 * d); for (let i = 0; i < n; i++) tmnNote(prog, ch, midi + Math.round((R(i, 4) - .5) * 9), vel * .35, when + R(i, 5) * dur * .3, dur * .8); }
  else if (X.k === 'trame') tmnNote(prog, ch, midi, vel * .5, when, dur, { kind: 'noise' });
  else if (X.k === 'scintillement') { const n = 2 + Math.round(6 * d); for (let i = 0; i < n; i++) tmnNote(8, ch, midi + 24 + Math.round(R(i, 6) * 7), vel * .4, when + R(i, 7) * dur, .25); }
}
/** Schedules, for every part of u, the events whose (absolute) beat falls in [b0, b1) — loop: repeated every len. */
function tmnSchedule(u, b0, b1, now, loop, origin) {
  const T = tmnNorm(u.tmn), len = tmnLen(T), spb = 60 / Math.max(1, tmnBpm(T));
  const k0 = loop ? Math.floor((b0 - origin) / len) : 0, k1 = loop ? Math.floor((b1 - origin) / len) : 0;
  T.parts.forEach((P, p) => {
    const V = tmnView(T, P), times = tmnTimes(P.ev), ch = tmnChannel(u, p), prog = P.prog ?? T.prog;
    for (let k = k0; k <= k1; k++) P.ev.forEach((e, i) => { const at = origin + k * len + times[i]; if (at >= b0 && at < b1 && times[i] < len) tmnPlayEvent(u, V, i, at, now, spb, ch, prog); });
  });
}

/* ---------- playback on the board: every TMN shown on a board point plays (once per item, whatever the number of points) ---------- */
const TMNP = new Map();   // item id → { on, origin (beat), upTo (beat), local (beat in the score), abs (own clock) }
const TMN_LOOK = .12;     // seconds of look-ahead
const TMN_MUTE = { all: false };
function tmnTick(dt) {
  for (const u of uiL) {
    if (!u.tmn) continue;
    const shown = !TMN_MUTE.all && u.cvs.some(c => c.isConnected && c.classList.contains('ust-canvas') && c.offsetParent !== null);
    let P = TMNP.get(u.id);
    if (!shown) { if (P) { P.on = false; P.local = null; } continue; }
    const T = tmnNorm(u.tmn), len = tmnLen(T), own = T.tempo.mode === 'propre';
    if (!P || !P.on) {   // appears: a loop on the global tempo is aligned on the global bars; once / own tempo start now
      P = { on: true, abs: 0, done: false };
      const b = own ? 0 : gBeat;
      P.origin = T.play === 'boucle' && !own ? 0 : b; P.upTo = b; TMNP.set(u.id, P); tmnProgram(u);
    }
    if (own) P.abs += dt * T.tempo.bpm / 60;
    const clock = own ? P.abs : gBeat, look = TMN_LOOK * tmnBpm(T) / 60, loop = T.play === 'boucle';
    if (!P.done) { tmnSchedule(u, P.upTo, clock + look, clock, loop, P.origin); P.upTo = clock + look; }
    const loc = clock - P.origin;
    if (loop) P.local = ((loc % len) + len) % len;
    else { P.local = loc <= len ? loc : null; if (loc > len) P.done = true; }
  }
  for (const id of TMNP.keys()) if (!uiL.some(u => u.id === id && u.tmn)) TMNP.delete(id);
  tmnEdTick(dt);
}


/* ═══════════════════════ THE EDITOR: a tab of the board (docked) or a floating window (SECTION 13c) ═══════════════════════
 * Double-click a TMN in the catalogue (or + Nouveau TMN). Everything is applied live (no « Appliquer »), with its own undo. */
const TMNE = { item: null, el: null, host: null, part: 0, sel: -1, selNote: 0, ins: null, dur: 1, dot: false, acc: null, accQ: 0, playing: false, local: 0, upTo: 0, clock: 0, undo: [], redo: [], docked: true, pos: null, layout: null };
const tmnT = () => TMNE.item && tmnNorm(TMNE.item.tmn), tmnP = () => tmnT().parts[Math.min(TMNE.part, tmnT().parts.length - 1)], tmnV = () => tmnView(tmnT(), tmnP());
const TMN_CURS = [['ligne', 'Ligne'], ['lumiere', 'Lumière'], ['balle', 'Balle'], ['notes', 'Notes'], ['mesure', 'Mesure']];
function tmnEdBuild() {
  const host = document.createElement('div'); host.className = 'synth-host'; host.id = 'tmn-host'; host.style.display = 'none';
  const u2h = document.getElementById('u2-host'); (u2h ? u2h.parentNode : document.getElementById('board')).appendChild(host); TMNE.host = host;
  const el = document.createElement('div'); el.id = 'tmn-ed'; el.className = 'tmn-ed';
  const gm = TMN_GM.map((n, i) => (i % 8 === 0 ? (i ? '</optgroup>' : '') + '<optgroup label="' + TMN_FAM[i >> 3] + '">' : '') + '<option value="' + i + '">' + (i + 1) + ' · ' + n + '</option>').join('') + '</optgroup>';
  const mv = '<option value="">— fixe —</option><option value="lfo">Oscille (LFO propre)</option><optgroup label="Opérateurs ◇ du projet" data-ops></optgroup>' + TMN_MOV.map(G => '<optgroup label="' + G.g + '">' + G.items.map(([k, l]) => `<option value="${k}">${l}</option>`).join('') + '</optgroup>').join('');
  el.innerHTML = `<div class="tm-h"><span class="tm-t">♫ TMN</span><input class="tm-name" title="Nom">
      <label>Système <select data-k="sys">${Object.entries(TMN_SYS).map(([k, S]) => `<option value="${k}">${S.l}</option>`).join('')}</select></label>
      <label class="tm-partl">Portée <select data-k="part"></select></label><span class="tm-sp"></span>
      <button class="toggle-btn tm-play" data-a="play" title="Écouter (Espace)">▶ Écouter</button>
      <button class="toggle-btn" data-a="dock" title="Rendre flottante / intégrer dans le board (onglet)">⧉</button><button class="toggle-btn" data-a="retract" title="Ranger l'éditeur (son onglet reste)">–</button><button class="toggle-btn" data-a="close" title="Fermer (tout est déjà enregistré)">×</button></div>
    <div class="tm-bar">
      <label>Clé <select data-k="clef">${Object.entries(TMN_CLEFS).map(([k, c]) => `<option value="${k}">${c.l}</option>`).join('')}</select></label>
      <label>Armure <select data-k="key">${[-7, -6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7].map(k => `<option value="${k}">${k ? Math.abs(k) + (k < 0 ? ' ♭' : ' ♯') : 'aucune'}</option>`).join('')}</select></label>
      <label>Mesure <select data-k="mn">${[1, 2, 3, 4, 5, 6, 7, 9, 12].map(k => `<option>${k}</option>`).join('')}</select> / <select data-k="md"><option>2</option><option>4</option><option>8</option><option>16</option></select></label>
      <label title="Longueur du bloc en mesures (0 = selon les notes) : le reste est du silence, la boucle dure cette longueur">Longueur <input type="range" data-k="bars" min="0" max="64" step="1" value="0"> mes.</label>
      <label>Tempo <select data-k="tmode"><option value="global">global (player)</option><option value="propre">propre</option></select> <input type="range" data-k="bpm" min="20" max="300" step="1" value="90"></label>
      <label>Lecture <select data-k="play"><option value="boucle">en boucle</option><option value="once">une fois</option></select></label>
    </div>
    <div class="tm-bar">
      <label title="Instrument de la portée active">Instrument <select data-k="prog">${gm}</select></label>
      <label>Vélocité <input type="range" data-k="vel" min="1" max="127" step="1" value="90"></label>
      <label title="Synthé intégré : un aperçu (familles GM ; il joue aussi les mouvements, glissandi, quarts de ton, textures). Sons GM du système : Windows « Microsoft GS Wavetable Synth » ; Mac : SimpleSynth (sons DLS d'Apple) ou GarageBand / Logic via le bus IAC.">Sortie <select data-k="out"><option value="synth">Synthé intégré (aperçu)</option></select></label>
      <button class="toggle-btn" data-a="midi" title="Chercher les sorties MIDI (Web MIDI)">MIDI…</button>
      <label title="Couper le son de tous les TMN du board"><input type="checkbox" data-k="mute"> Muet</label>
      <span class="tm-grp" title="Curseurs de lecture (sur le board et ici) : on peut en cumuler ; aucun = débrayé">Curseurs ${TMN_CURS.map(([k, l]) => `<button class="toggle-btn" data-cur="${k}">${l}</button>`).join('')}<button class="toggle-btn" data-a="defile" title="La partition défile sous un point de lecture fixe">Défilement</button></span>
    </div>
    <div class="tm-pal">
      ${TMN_DUR.map(([d, l]) => `<button class="toggle-btn" data-dur="${d}" title="${l} (touche ${({ 4: 1, 2: 2, 1: 4, .5: 8, .25: 6, .125: 3 })[d]})">${l}</button>`).join('')}
      <button class="toggle-btn" data-a="dot" title="Pointée (touche .)">·</button><span class="tm-sep"></span>
      <button class="toggle-btn" data-acc="-2" title="Double bémol">♭♭</button><button class="toggle-btn" data-acc="-1" title="Bémol (touche -)">♭</button><button class="toggle-btn" data-acc="0" title="Bécarre (touche =)">♮</button><button class="toggle-btn" data-acc="1" title="Dièse (touche +)">♯</button><button class="toggle-btn" data-acc="2" title="Double dièse">×</button>
      <button class="toggle-btn" data-q="-1" data-qa="0" title="Quart de ton bémol (−50 cents)">¼♭</button><button class="toggle-btn" data-q="-1" data-qa="-1" title="Trois quarts de ton bémol">¾♭</button><button class="toggle-btn" data-q="1" data-qa="0" title="Quart de ton dièse (+50 cents)">¼♯</button><button class="toggle-btn" data-q="1" data-qa="1" title="Trois quarts de ton dièse">¾♯</button><span class="tm-sep"></span>
      <button class="toggle-btn" data-a="rest" title="Ajouter un silence de la durée choisie (touche R)">Silence</button><button class="toggle-btn" data-a="del" title="Supprimer (⌫)">Suppr.</button><button class="toggle-btn" data-a="undo" title="Annuler (Cmd+Z)">↶</button><button class="toggle-btn" data-a="redo" title="Rétablir (Cmd+Maj+Z)">↷</button>
    </div>
    <div class="tm-pal tm-cont">
      <span class="tm-lab">Notation contemporaine</span>${TMN_HEADS.map(([k, s, l]) => `<button class="toggle-btn" data-head="${k}" title="Tête : ${l}">${s}</button>`).join('')}
      <select data-k="nu" title="Nuance"><option value="">nuance</option>${Object.keys(TMN_NU).map(k => `<option>${k}</option>`).join('')}</select>
      <button class="toggle-btn" data-a="gliss" title="Glissando vers la note suivante">gliss.</button>
      <label title="Cluster : nombre de degrés au-dessus de la note">cluster <input type="range" data-k="cluster" min="0" max="12" step="1" value="0"></label>
      <button class="toggle-btn" data-a="ferm" title="Point d'orgue (la note sonne deux fois plus longtemps)">𝄐 orgue</button>
    </div>
    <div class="tm-pal tm-cont">
      <span class="tm-lab">Mouvement</span><select data-k="mv" title="La note bouge sur la portée pendant sa durée (et le synthé intégré suit sa hauteur)">${mv}</select>
      <label>ampl. <input type="range" data-k="mamp" min="0" max="12" step=".5" value="3"></label><label>période <input type="range" data-k="mper" min=".25" max="16" step=".25" value="2"></label>
      <label title="Le mouvement s'entend aussi (hauteur)"><input type="checkbox" data-k="msnd"> son</label><span class="tm-sep"></span>
      <span class="tm-lab">Texture</span><select data-k="tex"><option value="">—</option>${TMN_TEX.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select>
      <label>densité <input type="range" data-k="tdens" min="0" max="1" step=".05" value=".5"></label>
      <span class="tm-sep"></span><span class="tm-lab">Signe</span><label title="Taille du signe en tête de note (touches [ et ] ; Alt + molette sur la note)">taille <input type="range" data-k="ssz" min=".2" max="6" step=".05" value="1"></label><button class="toggle-btn" data-a="sdel" title="Retirer le signe (la note redevient normale)">retirer</button><span class="tm-hint">· glisser un USTp / USTa / USTi / USTp.2 du catalogue sur une note : il devient sa tête</span>
    </div>
    <div class="tm-pal tm-cont tm-anim">
      <span class="tm-lab">Notes animées</span><select data-k="amode" title="Les notes bougent pour de vrai : tête, hampe, crochets, altérations, silences — comme des objets"><option value="off">non (partition fixe)</option><option value="lecture">pendant la lecture</option><option value="continu">en continu</option></select>
      <label title="Le mouvement des notes qui n'en ont pas (menu Mouvement)">toutes les notes <select data-k="aall"><option value="">— seulement leur mouvement —</option><option value="souffle">Souffle (respiration légère)</option>${TMN_MOV.map(G => '<optgroup label="' + G.g + '">' + G.items.map(([k, l]) => `<option value="${k}">${l}</option>`).join('') + '</optgroup>').join('')}</select></label>
      <label>intensité <input type="range" data-k="aamp" min="0" max="3" step=".05" value="1"></label>
      <label title="Un saut et une pulsation au moment où la note sonne"><input type="checkbox" data-k="areact"> réaction à l'attaque</label>
    </div>
    <div class="tm-staff"><canvas class="tm-cv" tabindex="0"></canvas></div>
    <div class="tm-foot"><span class="tm-st"></span><span class="tm-hint">Clic sur une portée : une note (Maj : accord) · clic sur une note : la choisir, glisser : la monter / descendre · lettres A…G, ↑ ↓ (Maj : octave), ← →, ⌫, R, Espace</span></div>
    <div class="tm-rs" title="Redimensionner"></div>`;
  host.appendChild(el); TMNE.el = el;
  el.querySelector('.tm-h').addEventListener('pointerdown', e => {
    if (TMNE.docked || e.target.closest('button,input,select')) return;
    const r0 = { x: el.offsetLeft, y: el.offsetTop }, x0 = e.clientX, y0 = e.clientY; stageRaise('tmn');
    const mv = ev => { TMNE.pos.x = Math.max(0, r0.x + ev.clientX - x0); TMNE.pos.y = Math.max(0, r0.y + ev.clientY - y0); tmnEdLayout(); };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  });
  el.querySelector('.tm-rs').addEventListener('pointerdown', e => {
    if (TMNE.docked) return; e.stopPropagation(); const w0 = el.offsetWidth, h0 = el.offsetHeight, x0 = e.clientX, y0 = e.clientY;
    const mv = ev => { TMNE.pos.w = Math.max(520, w0 + ev.clientX - x0); TMNE.pos.h = Math.max(340, h0 + ev.clientY - y0); tmnEdLayout(); };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  });
  el.addEventListener('pointerdown', () => { if (!TMNE.docked) stageRaise('tmn'); });
  el.querySelector('.tm-name').addEventListener('input', e => { if (TMNE.item) { TMNE.item.name = e.target.value || 'TMN'; tmnCat(); stageTabsRender(); } });
  el.addEventListener('change', tmnEdField); el.addEventListener('input', e => { if (e.target.type === 'range') tmnEdField(e); });
  el.addEventListener('click', tmnEdClick);
  const cv = el.querySelector('.tm-cv');
  cv.addEventListener('pointerdown', tmnEdDown);
  cv.addEventListener('wheel', e => {   // Alt + wheel on a note whose head is a sign: its size
    if (!e.altKey || !TMNE.layout) return;
    const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, S = tmnStaffAt(y);
    const h = S.heads.find(h => Math.abs(h.x - x) < S.g * 2.5 && Math.abs(h.y - y) < S.g * 2.5); if (!h) return;
    const ev = tmnT().parts[S.p].ev[h.i]; if (!ev || !ev.sign) return;
    e.preventDefault(); TMNE.part = S.p; TMNE.sel = h.i;
    ev.sign.sz = Math.max(.2, Math.min(6, (ev.sign.sz || 1) * Math.exp(-e.deltaY * .002))); tmnEdSync(); tmnEdRender();
  }, { passive: false });
  el.addEventListener('keydown', e => { if (e.target.matches('input:not([type=range]):not([type=checkbox]),select,textarea')) return; tmnEdKey(e); });
  new ResizeObserver(() => tmnEdRender()).observe(el.querySelector('.tm-staff'));
  tmnEdOutputs();
}
function tmnEdLayout() {
  const el = TMNE.el; el.classList.toggle('max', TMNE.docked);
  if (!TMNE.docked) {
    const b = document.getElementById('board'), bw = b.clientWidth, bh = b.clientHeight;
    const P = TMNE.pos || (TMNE.pos = { x: Math.round(bw * .05), y: 14, w: Math.min(980, Math.round(bw * .9)), h: Math.min(620, Math.round(bh * .85)) });
    Object.assign(el.style, { left: P.x + 'px', top: P.y + 'px', width: P.w + 'px', height: P.h + 'px' });
  } else Object.assign(el.style, { left: '', top: '', width: '', height: '' });
}
function tmnEdOpen(u) {
  if (!TMNE.el) tmnEdBuild();
  tmnNorm(u.tmn);
  if (TMNE.item !== u) { tmnEdStop(); TMNE.undo = []; TMNE.redo = []; TMNE.part = 0; TMNE.sel = u.tmn.parts[0].ev.length - 1; TMNE.ins = null; }
  TMNE.item = u; edHidden.tmn = false; tmnEdLayout(); tmnEdSync(); stageSync('tmn'); tmnEdRender();
  setTimeout(() => { tmnEdRender(); TMNE.el.querySelector('.tm-cv').focus(); }, 0);
}
function tmnEdClose() { tmnEdStop(); TMNE.item = null; stageSync(); }
function tmnEdSync() {
  const u = TMNE.item, T = tmnT(), P = tmnP(), q = k => TMNE.el.querySelector(`[data-k="${k}"]`), e = P.ev[TMNE.sel];
  TMNE.el.querySelector('.tm-name').value = u.name;
  q('sys').value = T.sys;
  q('part').innerHTML = T.parts.map((p, i) => `<option value="${i}">${i + 1}${p.name ? ' · ' + p.name : ''}</option>`).join(''); q('part').value = TMNE.part;
  TMNE.el.querySelector('.tm-partl').style.display = T.parts.length > 1 ? '' : 'none';
  q('clef').value = P.clef; q('key').value = T.key; q('mn').value = T.meter[0]; q('md').value = T.meter[1]; q('bars').value = T.bars || 0;
  q('tmode').value = T.tempo.mode; q('bpm').value = T.tempo.bpm; q('bpm').disabled = T.tempo.mode !== 'propre'; q('play').value = T.play;
  q('prog').value = P.prog ?? T.prog; q('vel').value = T.vel || 90; q('out').value = TMNA.out; q('mute').checked = TMN_MUTE.all;
  TMNE.el.querySelectorAll('[data-cur]').forEach(b => b.classList.toggle('on', !!T.curs[b.dataset.cur]));
  TMNE.el.querySelector('[data-a="defile"]').classList.toggle('on', !!T.defile);
  TMNE.el.querySelectorAll('[data-dur]').forEach(b => b.classList.toggle('on', +b.dataset.dur === TMNE.dur));
  TMNE.el.querySelector('[data-a="dot"]').classList.toggle('on', TMNE.dot);
  TMNE.el.querySelectorAll('[data-acc]').forEach(b => b.classList.toggle('on', TMNE.acc != null && !TMNE.accQ && +b.dataset.acc === TMNE.acc));
  TMNE.el.querySelectorAll('[data-q]').forEach(b => b.classList.toggle('on', TMNE.accQ === +b.dataset.q && TMNE.acc === +b.dataset.qa));
  // the selected event
  const has = !!(e && !e.rest);
  TMNE.el.querySelectorAll('[data-head]').forEach(b => b.classList.toggle('on', has && (e.head || '') === b.dataset.head));
  q('nu').value = has ? e.nu || '' : ''; TMNE.el.querySelector('[data-a="gliss"]').classList.toggle('on', has && !!e.gliss); TMNE.el.querySelector('[data-a="ferm"]').classList.toggle('on', has && !!e.ferm);
  q('cluster').value = has ? e.cluster || 0 : 0;
  const og = TMNE.el.querySelector('[data-ops]'); og.innerHTML = (projOps || []).map(o => `<option value="op:${o.id}">◇ ${o.nom || o.type}</option>`).join('');
  q('mv').value = has && e.mv ? e.mv.k : ''; q('mamp').value = has && e.mv ? e.mv.amp ?? 3 : 3; q('mper').value = has && e.mv ? e.mv.per ?? 2 : 2; q('msnd').checked = !(has && e.mv && e.mv.snd === false);
  q('amode').value = T.anim.mode; q('aall').value = T.anim.all || ''; q('aamp').value = T.anim.amp ?? 1; q('areact').checked = T.anim.react !== false;
  q('ssz').value = e && e.sign ? e.sign.sz || 1 : 1; q('ssz').disabled = !(e && e.sign); TMNE.el.querySelector('[data-a="sdel"]').disabled = !(e && e.sign);
  q('tex').value = e && e.tex ? e.tex.k : ''; q('tdens').value = e && e.tex ? e.tex.dens ?? .5 : .5;
  for (const k of ['mamp', 'mper']) q(k).disabled = !(has && e.mv); q('tdens').disabled = !(e && e.tex);
  ['bars', 'bpm', 'vel', 'cluster', 'mamp', 'mper', 'tdens', 'aamp', 'ssz'].forEach(k => { try { scrubRefresh(q(k)); } catch (er) {} });
  tmnEdStatus();
}
function tmnEdStatus() {
  const T = tmnT(), V = tmnV(), e = V.ev[TMNE.sel], st = TMNE.el.querySelector('.tm-st'), M = tmnMeas(T), len = tmnLen(T);
  const dn = e ? (TMN_DUR.find(D => Math.abs(D[0] - e.d) < 1e-6) || TMN_DUR.find(D => Math.abs(D[0] * 1.5 - e.d) < 1e-6)) : null;
  st.textContent = (len / M) + ' mes. · ' + (T.parts.length > 1 ? 'portée ' + (TMNE.part + 1) + (tmnP().name ? ' (' + tmnP().name + ')' : '') + ' · ' : '') + V.ev.length + ' év.' +
    (e ? ' · ' + (e.rest ? 'silence' : e.n.map(n => tmnName(V, n)).join(' + ')) + ', ' + (dn ? dn[1].toLowerCase() + (Math.abs(dn[0] - e.d) > 1e-6 ? ' pointée' : '') : e.d + ' noire(s)') + (e.mv && TMN_MOVK[e.mv.k] ? ' · ' + TMN_MOVK[e.mv.k].l.toLowerCase() : '') + (e.tex ? ' · ' + e.tex.k : '') : '') + ' · ' + (tmnPort() ? tmnPort().name : 'synthé intégré');
}
function tmnPush() { TMNE.undo.push(JSON.stringify(TMNE.item.tmn)); if (TMNE.undo.length > 100) TMNE.undo.shift(); TMNE.redo = []; }
function tmnUndo(redo) { const A = redo ? TMNE.redo : TMNE.undo, B = redo ? TMNE.undo : TMNE.redo; if (!A.length) return; B.push(JSON.stringify(TMNE.item.tmn)); TMNE.item.tmn = JSON.parse(A.pop()); TMNE.part = Math.min(TMNE.part, TMNE.item.tmn.parts.length - 1); TMNE.sel = Math.min(TMNE.sel, tmnP().ev.length - 1); tmnChanged(); }
function tmnChanged() { tmnEdSync(); tmnEdRender(); tmnCat(); }
function tmnCat() { try { bUSTi(); } catch (e) {} }
/** Changes a field of the selected event (with an undo step), if there is one. */
function tmnEv(fn) { const e = tmnP().ev[TMNE.sel]; if (!e) return false; tmnPush(); fn(e); tmnChanged(); return true; }
function tmnEdField(e) {
  const k = e.target.dataset.k; if (!k || !TMNE.item) return;
  const T = tmnT(), P = tmnP(), v = e.target.type === 'checkbox' ? e.target.checked : e.target.value, ev = P.ev[TMNE.sel];
  if (k === 'out') { TMNA.out = v; try { localStorage.setItem('tmn-out', v); } catch (er) {} uiL.filter(u => u.tmn).forEach(tmnProgram); tmnEdStatus(); return; }
  if (k === 'mute') { TMN_MUTE.all = v; return; }
  if (k === 'part') { TMNE.part = +v; TMNE.sel = tmnP().ev.length - 1; tmnEdSync(); tmnEdRender(); return; }
  if (e.type === 'input' && e.target.type === 'range') {   // live values: no undo step per pixel
    if (k === 'bpm') T.tempo.bpm = +v; else if (k === 'vel') T.vel = +v; else if (k === 'bars') { T.bars = +v; tmnCat(); }
    else if (k === 'cluster') { if (ev && !ev.rest) ev.cluster = +v || 0; }
    else if (k === 'mamp' || k === 'mper') { if (ev && ev.mv) ev.mv[k === 'mamp' ? 'amp' : 'per'] = +v; }
    else if (k === 'tdens') { if (ev && ev.tex) ev.tex.dens = +v; }
    else if (k === 'aamp') T.anim.amp = +v;
    else if (k === 'ssz') { if (ev && ev.sign) ev.sign.sz = +v; }
    tmnEdRender(); tmnEdStatus(); return;
  }
  if (e.target.type === 'range') return;   // 'change' after the 'input' above
  tmnPush();
  if (k === 'clef') {   // the notes keep their names and move by octaves so that they stay around the new staff
    const d = 7 * Math.round(((TMN_CLEFS[v] || TMN_CLEFS.G2).b - (TMN_CLEFS[P.clef] || TMN_CLEFS.G2).b) / 7);
    if (P.clef !== 'perc' && v !== 'perc') P.ev.forEach(x => x.n.forEach(n => { n.s += d; }));
    P.clef = v;
  } else if (k === 'key') { T.key = +v; T.parts.forEach(Q => Q.ev.forEach(x => x.n.forEach(n => { if (!n.show) n.a = tmnKeyAlter(T.key, tmnLetter(n.s)); }))); }
  else if (k === 'sys') {   // the new staves of the system; the notes already written stay (staff by staff, in order)
    const old = T.parts; T.sys = v; T.parts = (TMN_SYS[v] || TMN_SYS.solo).parts(Object.assign({}, old[0], { name: '' }));
    T.parts.forEach((P, i) => { if (i && old[i] && old[i].ev.length) P.ev = old[i].ev; });
    TMNE.part = 0; TMNP.delete(TMNE.item.id); tmnProgram(TMNE.item);
  }
  else if (k === 'mn') T.meter[0] = +v; else if (k === 'md') T.meter[1] = +v;
  else if (k === 'tmode') { T.tempo.mode = v; TMNP.delete(TMNE.item.id); } else if (k === 'play') { T.play = v; TMNP.delete(TMNE.item.id); }
  else if (k === 'prog') { P.prog = +v; tmnProgram(TMNE.item); tmnPreview([{ s: 32, a: 0 }]); }
  else if (k === 'nu') { if (ev) ev.nu = v || undefined; }
  else if (k === 'mv') { if (ev && !ev.rest) { if (!v) delete ev.mv; else ev.mv = Object.assign({ amp: 3, per: 2 }, ev.mv || {}, { k: v }); } }
  else if (k === 'msnd') { if (ev && ev.mv) ev.mv.snd = v; }
  else if (k === 'amode') T.anim.mode = v; else if (k === 'aall') T.anim.all = v; else if (k === 'areact') T.anim.react = v;
  else if (k === 'tex') { if (ev) { if (!v) delete ev.tex; else ev.tex = Object.assign({ dens: .5 }, ev.tex || {}, { k: v }); } }
  tmnChanged();
}
function tmnEdClick(e) {
  const b = e.target.closest('button'); if (!b || !TMNE.item) return;
  const T = tmnT(), ev = tmnP().ev[TMNE.sel], a = b.dataset.a;
  if (b.dataset.dur) { TMNE.dur = +b.dataset.dur; if (ev) { tmnPush(); ev.d = TMNE.dur * (TMNE.dot ? 1.5 : 1); } tmnChanged(); }
  else if (b.dataset.acc != null || b.dataset.q != null) {
    const acc = b.dataset.q != null ? +b.dataset.qa : +b.dataset.acc, q = b.dataset.q != null ? +b.dataset.q : 0;
    const same = TMNE.acc === acc && TMNE.accQ === q; TMNE.acc = same ? null : acc; TMNE.accQ = same ? 0 : q;
    if (ev && !ev.rest && ev.n[TMNE.selNote]) { tmnPush(); const n = ev.n[TMNE.selNote]; n.a = acc; n.q = q || undefined; n.show = true; tmnPreview([n]); }
    tmnChanged();
  }
  else if (b.dataset.head != null) tmnEv(x => { x.head = b.dataset.head || undefined; });
  else if (b.dataset.cur) { tmnPush(); T.curs[b.dataset.cur] = !T.curs[b.dataset.cur]; tmnChanged(); }
  else if (a === 'defile') { tmnPush(); T.defile = !T.defile; tmnChanged(); }
  else if (a === 'sdel') tmnEv(x => { delete x.sign; });
  else if (a === 'gliss') tmnEv(x => { x.gliss = !x.gliss || undefined; });
  else if (a === 'ferm') tmnEv(x => { x.ferm = !x.ferm || undefined; });
  else if (a === 'dot') { TMNE.dot = !TMNE.dot; if (ev) { tmnPush(); const base = TMN_DUR.find(D => Math.abs(D[0] - ev.d) < 1e-6 || Math.abs(D[0] * 1.5 - ev.d) < 1e-6); if (base) ev.d = base[0] * (TMNE.dot ? 1.5 : 1); } tmnChanged(); }
  else if (a === 'rest') { tmnPush(); tmnInsert({ d: TMNE.dur * (TMNE.dot ? 1.5 : 1), rest: true, n: [] }); tmnChanged(); }
  else if (a === 'del') tmnDel();
  else if (a === 'undo') tmnUndo(false); else if (a === 'redo') tmnUndo(true);
  else if (a === 'play') TMNE.playing ? tmnEdStop() : tmnEdPlay();
  else if (a === 'dock') { TMNE.docked = !TMNE.docked; tmnEdLayout(); stageSync('tmn'); tmnEdRender(); }
  else if (a === 'retract') stageRetract('tmn');
  else if (a === 'close') tmnEdClose();
  else if (a === 'midi') tmnMidiInit().then(m => { tmnEdOutputs(); if (!m) uiAlert('Web MIDI indisponible (Chrome ou Edge). Le synthé intégré reste disponible.'); else if (!m.outputs.size) uiAlert('Aucune sortie MIDI. Sur Mac : lancer SimpleSynth (sons DLS d\'Apple) ou activer le bus IAC (Configuration audio et MIDI) vers GarageBand / Logic. Sur Windows : « Microsoft GS Wavetable Synth » apparaît d\'office.'); });
}
function tmnEdOutputs() {
  if (!TMNE.el) return; const s = TMNE.el.querySelector('[data-k="out"]');
  s.innerHTML = '<option value="synth">Synthé intégré (aperçu)</option>' + (TMNA.midi ? [...TMNA.midi.outputs.values()].map(o => `<option value="${o.id}">${o.name}</option>`).join('') : '');
  if (TMNA.out !== 'synth' && !(TMNA.midi && TMNA.midi.outputs.get(TMNA.out)) && !TMNA.midi) s.innerHTML += `<option value="${TMNA.out}">(sortie MIDI enregistrée)</option>`;
  s.value = TMNA.out;
  if (TMNA.midi && TMNA.out === 'synth' && !localStorage.getItem('tmn-out')) { const gs = [...TMNA.midi.outputs.values()].find(o => /GS Wavetable|SimpleSynth|DLS/i.test(o.name)); if (gs) { TMNA.out = gs.id; s.value = gs.id; } }
}
if (localStorage.getItem('tmn-out') && localStorage.getItem('tmn-out') !== 'synth') tmnMidiInit();
function tmnPreview(notes) { const u = TMNE.item; if (!u || !notes) return; tmnProgram(u); const ch = tmnChannel(u, TMNE.part), V = tmnV(); for (const n of notes) tmnNote(tmnP().prog ?? u.tmn.prog, ch, tmnMidi(V, n), u.tmn.vel || 90, 0, .45, { cents: (n.q || 0) * 50 }); }
function tmnEdPlay() { TMNE.playing = true; TMNE.clock = 0; TMNE.upTo = 0; tmnProgram(TMNE.item); tmnAudio(); const b = TMNE.el.querySelector('.tm-play'); b.textContent = '■ Arrêter'; b.classList.add('on'); }
function tmnEdStop() { TMNE.playing = false; if (TMNE.el) { const b = TMNE.el.querySelector('.tm-play'); b.textContent = '▶ Écouter'; b.classList.remove('on'); } tmnEdRender(); }
function tmnEdTick(dt) {
  if (!TMNE.item || !TMNE.el || !stageVisible('tmn')) { if (TMNE.playing && !TMNE.item) TMNE.playing = false; return; }
  const T = tmnT();
  if (TMNE.playing) {
    const u = TMNE.item, len = tmnLen(T), loop = T.play === 'boucle', look = TMN_LOOK * tmnBpm(T) / 60;
    TMNE.clock += dt * tmnBpm(T) / 60;
    tmnSchedule(u, TMNE.upTo, TMNE.clock + look, TMNE.clock, loop, 0); TMNE.upTo = TMNE.clock + look;
    TMNE.local = loop ? TMNE.clock % len : TMNE.clock;
    if (!loop && TMNE.clock > len) tmnEdStop();
  }
  if (TMNE.playing || (T.anim && T.anim.mode === 'continu') || T.parts.some(P => P.ev.some(e => e.mv || e.sign || e.tex))) tmnEdRender();
}
/** Editor drawing: one system with all the parts, scrolled if needed; one empty bar more at the end, to write on. */
function tmnEdRender() {
  if (!TMNE.item || !TMNE.el || !stageVisible('tmn')) return;
  const T = tmnT(), box = TMNE.el.querySelector('.tm-staff'), cv = box.querySelector('.tm-cv'), dpr = devicePixelRatio || 1, np = T.parts.length;
  const g = Math.max(6, Math.min(np > 1 ? 14 : 18, (box.clientHeight - 10) / (np * TMN_STAFF + 5))), minD = Math.min(1, ...T.parts.flatMap(P => P.ev.map(e => e.d)).filter(d => d > 0)), u = Math.max(3.6 * g, Math.min(12 * g, 2.6 * g / minD)), M = tmnMeas(T), nm = Math.round(tmnLen(T) / M) + 1;   // short values get room
  const names = np > 1 ? 3 * g : 0, W = Math.max(box.clientWidth - 2, names + 1.4 * g + tmnHeader(T, g, true) + nm * M * u + 3 * g), H = Math.max(box.clientHeight - 2, (np * TMN_STAFF + 4) * g);
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px'; }
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
  const ins = TMNE.ins != null ? TMNE.ins : tmnP().ev.reduce((s, e) => s + e.d, 0);
  const y0 = Math.max(3 * g, (H - ((np - 1) * TMN_STAFF + 4) * g) / 2);
  TMNE.layout = tmnScore(c, T, g, y0, g, u, 0, nm, { ink: '#e6e6e6', meter: true, part: TMNE.part, sel: TMNE.sel, selNote: TMNE.selNote, local: TMNE.playing ? TMNE.local : null, insBeat: ins, beat: gBeat, time: performance.now() / 1000, bpm: tmnBpm(T), signHead: tmnSignHead, showActive: true });
}
function tmnStaffAt(y) { const L = TMNE.layout; let best = L.staves[0]; for (const s of L.staves) if (Math.abs((s.y + s.bot) / 2 - y) < Math.abs((best.y + best.bot) / 2 - y)) best = s; return best; }
const tmnStepAt = (S, y) => Math.round(S.cb + (S.bot - y) / (S.g / 2));
function tmnEdDown(e) {
  const T = tmnT(), L = TMNE.layout; if (!L) return;
  const r = e.currentTarget.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  e.currentTarget.focus();
  const S = tmnStaffAt(y);
  if (S.p !== TMNE.part) { TMNE.part = S.p; TMNE.sel = Math.min(TMNE.sel, tmnP().ev.length - 1); }
  const P = tmnP(), V = tmnV();
  const hit = S.heads.find(h => Math.abs(h.x - x) < S.g * .9 && Math.abs(h.y - y) < S.g * .7);
  if (hit && !e.shiftKey) {   // select, then drag to change the pitch
    TMNE.sel = hit.i; TMNE.selNote = Math.max(0, hit.j); TMNE.ins = null; tmnEdSync(); tmnEdRender();
    const ev = P.ev[hit.i]; if (ev.rest) return;
    const n = ev.n[TMNE.selNote], s0 = n.s, y0 = y; let pushed = false;
    tmnPreview([n]);
    const mv = m => { const ds = Math.round((y0 - (m.clientY - r.top)) / (S.g / 2)); if (n.s !== s0 + ds) { if (!pushed) { tmnPush(); pushed = true; } n.s = s0 + ds; if (!n.show) n.a = tmnKeyAlter(T.key, tmnLetter(n.s)); tmnPreview([n]); tmnEdSync(); tmnEdRender(); } };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); tmnCat(); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
    return;
  }
  const s = tmnStepAt(S, y); if (s < S.cb - 14 || s > S.cb + 22) { tmnEdSync(); tmnEdRender(); return; }
  const n = { s, a: TMNE.acc != null ? TMNE.acc : tmnKeyAlter(T.key, tmnLetter(s)) }; if (TMNE.acc != null) n.show = true; if (TMNE.accQ) n.q = TMNE.accQ;
  tmnPush();
  if (e.shiftKey && P.ev[TMNE.sel] && !P.ev[TMNE.sel].rest) { P.ev[TMNE.sel].n.push(n); P.ev[TMNE.sel].n.sort((p, q) => p.s - q.s); TMNE.selNote = P.ev[TMNE.sel].n.indexOf(n); }
  else tmnInsert({ d: TMNE.dur * (TMNE.dot ? 1.5 : 1), n: [n] });
  tmnPreview([n]);
  tmnChanged();
}
/** Inserts an event after the selection (or at the end) of the active staff and selects it. */
function tmnInsert(ev) { const E = tmnP().ev, at = TMNE.sel >= 0 && TMNE.sel < E.length - 1 && TMNE.ins == null ? TMNE.sel + 1 : E.length; E.splice(at, 0, ev); TMNE.sel = at; TMNE.selNote = 0; TMNE.ins = null; }
function tmnDel() { const E = tmnP().ev; if (TMNE.sel < 0 || !E[TMNE.sel]) return; tmnPush(); const ev = E[TMNE.sel]; if (ev.n.length > 1) { ev.n.splice(TMNE.selNote, 1); TMNE.selNote = 0; } else { E.splice(TMNE.sel, 1); TMNE.sel = Math.min(TMNE.sel, E.length - 1); } tmnChanged(); }
function tmnEdKey(e) {
  const T = tmnT(), E = tmnP().ev, ev = E[TMNE.sel], k = e.key;
  if ((e.metaKey || e.ctrlKey) && k.toLowerCase() === 'z') { e.preventDefault(); e.stopPropagation(); tmnUndo(e.shiftKey); return; }   // the undo of the editor, not the player's
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const durK = { '1': 4, '2': 2, '4': 1, '8': .5, '6': .25, '3': .125 };
  let used = true;
  if (durK[k]) { TMNE.dur = durK[k]; if (ev) { tmnPush(); ev.d = TMNE.dur * (TMNE.dot ? 1.5 : 1); } tmnChanged(); }
  else if (k === '.') TMNE.el.querySelector('[data-a="dot"]').click();
  else if (/^[a-gA-G]$/.test(k)) {   // a note by its letter, the nearest to the previous one
    const L = 'CDEFGAB'.indexOf(k.toUpperCase()), prev = (ev && !ev.rest && ev.n[0]) ? ev.n[0].s : (TMN_CLEFS[tmnP().clef] || TMN_CLEFS.G2).b + 2;
    let s = Math.floor(prev / 7) * 7 + L; if (s - prev > 3) s -= 7; if (prev - s > 3) s += 7;
    const n = { s, a: TMNE.acc != null ? TMNE.acc : tmnKeyAlter(T.key, L) }; if (TMNE.accQ) n.q = TMNE.accQ; tmnPush(); tmnInsert({ d: TMNE.dur * (TMNE.dot ? 1.5 : 1), n: [n] }); tmnPreview([n]); tmnChanged();
  }
  else if (k === 'r' || k === 'R') { tmnPush(); tmnInsert({ d: TMNE.dur * (TMNE.dot ? 1.5 : 1), rest: true, n: [] }); tmnChanged(); }
  else if ((k === 'ArrowUp' || k === 'ArrowDown') && ev && !ev.rest) { tmnPush(); const n = ev.n[TMNE.selNote]; n.s += (k === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 7 : 1); if (!n.show) n.a = tmnKeyAlter(T.key, tmnLetter(n.s)); tmnPreview([n]); tmnChanged(); }
  else if (k === 'ArrowLeft' || k === 'ArrowRight') { TMNE.sel = Math.max(0, Math.min(E.length - 1, TMNE.sel + (k === 'ArrowLeft' ? -1 : 1))); TMNE.selNote = 0; TMNE.ins = null; if (E[TMNE.sel] && !E[TMNE.sel].rest) tmnPreview(E[TMNE.sel].n); tmnEdSync(); tmnEdRender(); }
  else if (k === 'Backspace' || k === 'Delete') tmnDel();
  else if (k === '+' || k === '-' || k === '=') { if (ev && !ev.rest) { tmnPush(); const n = ev.n[TMNE.selNote]; n.a = Math.max(-2, Math.min(2, k === '=' ? 0 : n.a + (k === '+' ? 1 : -1))); n.show = true; tmnPreview([n]); tmnChanged(); } }
  else if ((k === '[' || k === ']') && ev && ev.sign) { tmnPush(); ev.sign.sz = Math.max(.2, Math.min(6, (ev.sign.sz || 1) * (k === ']' ? 1.15 : 1 / 1.15))); tmnChanged(); }
  else if (k === ' ') TMNE.playing ? tmnEdStop() : tmnEdPlay();
  else if (k === 'Escape') stageRetract('tmn');
  else used = false;
  if (used) { e.preventDefault(); e.stopPropagation(); }
}
/** A sign of the catalogue let go on a staff of the editor: it becomes the head of the nearest event (or of a new note). */
function tmnDropSign(item, cx, cy) {
  if (!TMNE.item || !TMNE.el || !stageVisible('tmn') || !TMNE.layout) return false;
  const cv = TMNE.el.querySelector('.tm-cv'), box = TMNE.el.querySelector('.tm-staff').getBoundingClientRect(), r = cv.getBoundingClientRect();
  if (cx < box.left || cx > box.right || cy < box.top || cy > box.bottom) return false;
  if (item.type === 'usti' && uiL.find(u => u.id === item.id && u.tmn)) return false;
  const x = cx - r.left, y = cy - r.top, S = tmnStaffAt(y); TMNE.part = S.p;
  const P = tmnP();
  let best = null; for (const h of S.heads) { const d = Math.abs(h.x - x); if (!best || d < best.d) best = { d, h }; }
  tmnPush();
  let ev;
  if (best && best.d < S.g * 2) ev = P.ev[best.h.i];
  else { tmnInsert({ d: TMNE.dur, n: [{ s: tmnStepAt(S, y), a: 0 }] }); ev = P.ev[TMNE.sel]; }
  if (ev.rest) { ev.rest = false; ev.n = [{ s: tmnStepAt(S, y), a: 0 }]; }
  ev.sign = { type: item.type, id: item.id }; if (!ev.mv) ev.mv = { k: 'en-flottement', amp: 2, per: 2 };
  TMNE.sel = P.ev.indexOf(ev); tmnChanged(); flashTmn('Le signe « ' + (item.name || '') + ' » devient la tête de la note');
  return true;
}
function flashTmn(t) { try { kbToast(t); } catch (e) {} }
let tmnPtr = { x: 0, y: 0 };
addEventListener('pointermove', e => { tmnPtr = { x: e.clientX, y: e.clientY }; }, true);


/* ---------- catalogue tab ---------- */
(function () {
  const tabs = document.querySelector('.cat-tabs'), ref = document.getElementById('ctb-ustc');
  const t = document.createElement('div'); t.className = 'ctb'; t.id = 'ctb-tmn'; t.title = 'TMN : petits blocs de partition (clé, armure, notes, altérations), à glisser sur le board, en boucle ou une fois'; t.innerHTML = '♫ TMN';
  tabs.insertBefore(t, ref.nextSibling);
  const pane = document.createElement('div'); pane.className = 'cat-pane'; pane.id = 'pane-tmn';
  pane.innerHTML = '<div class="pane-top" style="display:flex;gap:4px"><div class="add-btn" id="tmn-new" style="flex:1" title="Un bloc de partition neuf (s\'ouvre dans l\'éditeur TMN)">+ Nouveau TMN</div></div><div class="ps"><div class="proc-grid" id="tmn-grid"></div></div><div style="padding:4px 6px;font-size:max(8px, calc(7px * var(--ts, 1)));color:rgba(255,255,255,.45);line-height:1.4">Double-clic : écrire dans l\'éditeur TMN (un onglet du board). Glisser sur le board : le bloc s\'affiche avec son curseur et sonne (en boucle ou une fois, réglage dans l\'éditeur).</div>';
  document.getElementById('pane-u2').after(pane);
  const all = ['proc', 'anim', 'dl', 'u2', 'ustc', 'tmn'];
  t.addEventListener('click', () => { bUSTi(); all.forEach(x => { document.getElementById('ctb-' + x).classList.toggle('on', x === 'tmn'); document.getElementById('pane-' + x).classList.toggle('on', x === 'tmn'); }); });
  all.slice(0, 5).forEach(x => document.getElementById('ctb-' + x).addEventListener('click', () => { t.classList.remove('on'); pane.classList.remove('on'); }));
  document.getElementById('tmn-new').addEventListener('click', () => { const u = tmnNew(); uiL.push(u); bUSTi(); tmnEdOpen(u); });
  document.getElementById('tmn-grid').addEventListener('dblclick', e => { const p = e.target.closest('.pi'); if (!p) return; const u = uiL.find(x => x.id === p.dataset.id); if (u && u.tmn) tmnEdOpen(u); });
})();

// graph (SECTION 90): every TMN is a node — tempo, velocity, instrument, play mode — for MIDI / OSC / the operators
UST.graph.adapter('tmn', () => uiL.filter(u => u.tmn).map(u => ({ id: 'tmn:' + u.id, label: '♫ ' + u.name, params: {
  bpm: UST.P.fn('Tempo propre', () => u.tmn.tempo.bpm, v => { u.tmn.tempo.bpm = v; }, 20, 300, 1, { unit: 'bpm' }),
  tempo: UST.P.pick('Tempo', [{ value: 'global', label: 'global' }, { value: 'propre', label: 'propre' }], () => u.tmn.tempo.mode, v => { u.tmn.tempo.mode = v; TMNP.delete(u.id); }),
  vel: UST.P.fn('Vélocité', () => u.tmn.vel || 90, v => { u.tmn.vel = v; }, 1, 127, 1),
  prog: UST.P.fn('Instrument (GM, 1re portée)', () => tmnNorm(u.tmn).parts[0].prog ?? u.tmn.prog, v => { u.tmn.parts[0].prog = v; tmnProgram(u); }, 0, 127, 1),
  play: UST.P.pick('Lecture', [{ value: 'boucle', label: 'en boucle' }, { value: 'once', label: 'une fois' }], () => u.tmn.play, v => { u.tmn.play = v; TMNP.delete(u.id); }),
  cursor: UST.P.bool('Curseur (ligne)', () => !!tmnNorm(u.tmn).curs.ligne, v => { tmnNorm(u.tmn).curs.ligne = v; }),
  defile: UST.P.bool('Défilement', () => !!tmnNorm(u.tmn).defile, v => { u.tmn.defile = v; }),
  amode: UST.P.pick('Notes animées', [{ value: 'off', label: 'non' }, { value: 'lecture', label: 'pendant la lecture' }, { value: 'continu', label: 'en continu' }], () => tmnNorm(u.tmn).anim.mode, v => { u.tmn.anim.mode = v; }),
  aamp: UST.P.fn('Intensité de l\'animation', () => tmnNorm(u.tmn).anim.amp ?? 1, v => { u.tmn.anim.amp = v; }, 0, 3, .05),
  restart: { label: 'Rejouer depuis le début', type: 'trigger', get: () => 0, set: () => TMNP.delete(u.id) },
} })));
edHidden.tmn = false;
window.TMN_READY = true;
