/* ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
 * 🟪 SECTION 21 — TMN: small blocks of musical notation (v122, first version for a demo)
 *
 * In the spirit of bach / cage (Max) and of OpenMusic's « voice » boxes: a TMN is a short score — one staff, a clef, a key
 * signature, a metre, a sequence of events (notes, chords, rests) — written in its editor and dropped on the board like a sign.
 * On the board it is drawn as a score with an animated cursor (can be switched off) and it SOUNDS, in a loop (aligned on the
 * global bars) or once (from the moment it appears), on the global tempo or on its own.
 *
 * Data: a TMN is an item of uiL (like USTi / USTp.2: catalogue, drag & drop, board, project file for free) with u.tmn =
 *   { v: 1, clef: 'G2'|'G2-8'|'F4'|'C1'|'C3'|'C4'|'perc', key: -7…7 (flats < 0 < sharps), meter: [n, den],
 *     tempo: { mode: 'global'|'propre', bpm }, prog: GM program 0…127, vel: 1…127, play: 'boucle'|'once', cursor: bool,
 *     ev: [ { d: duration in quarter notes, rest: bool, n: [ { s: diatonic step (C4 = 28), a: alteration −2…2 } ],
 *             dyn?: { op: operator id | '', amp: diatonic steps, per: beats } } ] }
 *   Times are cumulative (event i starts where i−1 ends): writing is sequential, as in a notation program.
 * Sound: the built-in synth (Web Audio, a small GM-like palette by family: an aperçu, not a sampler) or any Web MIDI output:
 *   on Windows « Microsoft GS Wavetable Synth » (the GM synth of the PC); on a Mac the DLS synth of the system is not a MIDI port —
 *   use SimpleSynth (free, it plays the Apple DLS GM sounds and appears as a port), GarageBand / Logic through the IAC bus…
 * Experimental « note dynamique »: an event can oscillate on the staff, driven by an operator of the project bank (◇) or by its
 *   own LFO; its head can be a sign of the catalogue (USTp, USTa, USTi, USTp.2) dropped on the staff of the editor.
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

// ---------- pitch helpers
const tmnLetter = s => ((s % 7) + 7) % 7, tmnOct = s => Math.floor(s / 7);   // C4 = step 28 → octave 4
function tmnKeyAlter(key, letter) { if (key > 0) return TMN_SHARPS.slice(0, key).includes(letter) ? 1 : 0; if (key < 0) return TMN_FLATS.slice(0, -key).includes(letter) ? -1 : 0; return 0; }
function tmnMidi(T, n, ds) {
  const s = n.s + (ds || 0);
  if (T.clef === 'perc') return tmnDrum(s);
  const a = ds ? tmnKeyAlter(T.key, tmnLetter(s)) : n.a;
  return 12 * (tmnOct(s) + 1) + TMN_SEMI[tmnLetter(s)] + a;
}
function tmnDrum(s) { const m = { 29: 36, 30: 35, 31: 36, 32: 41, 33: 43, 34: 45, 35: 38, 36: 47, 37: 48, 38: 50, 39: 42, 40: 49, 41: 46, 42: 51 }; return m[s] ?? Math.max(35, Math.min(81, 36 + s - 31)); }
function tmnName(T, n) { const l = tmnLetter(n.s); return T.clef === 'perc' ? 'perc ' + tmnDrum(n.s) : 'do ré mi fa sol la si'.split(' ')[l] + ['♭♭', '♭', '', '♯', 'x'][n.a + 2] + tmnOct(n.s); }

// ---------- model
function tmnNew(name) {
  return { id: 'i' + Date.now() + Math.random().toString(36).slice(2, 6), name: name || 'TMN ' + (uiL.filter(u => u.tmn).length + 1), frames: [], fps: 25, playT: 0, cvs: [],
    tmn: { v: 1, clef: 'G2', key: 0, meter: [4, 4], tempo: { mode: 'global', bpm: 90 }, prog: 0, vel: 90, play: 'boucle', cursor: true,
      ev: [{ d: 1, n: [{ s: 32, a: 0 }] }, { d: 1, n: [{ s: 33, a: 0 }] }, { d: 1, n: [{ s: 34, a: 0 }] }, { d: 1, n: [{ s: 35, a: 0 }] }] } };
}
const tmnMeas = T => T.meter[0] * 4 / T.meter[1];   // quarter notes per bar
function tmnTimes(T) { let t = 0; return T.ev.map(e => { const a = t; t += e.d; return a; }); }
function tmnLen(T) { const L = T.ev.reduce((s, e) => s + e.d, 0), m = tmnMeas(T); return Math.max(m, Math.ceil(L / m - 1e-6) * m); }
function tmnBpm(T) { return T.tempo.mode === 'propre' ? T.tempo.bpm : bpm; }
/** Offset (in diatonic steps, fractional) of a dynamic event at the time of the player. */
function tmnDynOffset(e, beat) {
  if (!e.dyn) return 0;
  let v;
  const o = e.dyn.op && (projOps || []).find(x => x.id === e.dyn.op);
  if (o) { try { v = PROJ_OPS.value(o); } catch (err) { v = .5; } }
  else v = .5 + .5 * Math.sin(2 * Math.PI * beat / Math.max(.25, e.dyn.per || 2));
  return (v * 2 - 1) * (e.dyn.amp ?? 3);
}

// ---------- drawing
function tmnHeader(T, g, withMeter) { return 3.8 * g + Math.abs(T.key) * 1.05 * g + (withMeter ? 2.4 * g : 0) + .8 * g; }
/** Draws one system (staff) of the measures [m0, m1) at (x, y = top line) with gap g and unit u (pixels per quarter note).
 *  Returns hit-test data: { x0, u, y, g, bot, heads: [{ i (event), j (note), x, y }] }. */
function tmnSystem(c, T, x, y, g, u, m0, m1, o) {
  const ink = o.ink || '#eee', C = TMN_CLEFS[T.clef] || TMN_CLEFS.G2, bot = y + 4 * g, M = tmnMeas(T), times = tmnTimes(T);
  const stepY = s => bot - (s - C.b) * g / 2;
  const hx = tmnHeader(T, g, o.meter), x0 = x + hx, xEnd = x0 + (m1 - m0) * M * u;
  c.save(); c.strokeStyle = ink; c.fillStyle = ink; c.lineWidth = Math.max(.6, g * .09);
  for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(x, y + i * g); c.lineTo(xEnd, y + i * g); c.stroke(); }
  // clef: the glyph is fitted by its measured box (the music fonts of Mac, Windows and Linux place it differently)
  tmnClef(c, T.clef, x + .25 * g, y, g);
  // key signature
  const ks = T.key > 0 ? TMN_SHARPS : TMN_FLATS, ksStep = T.key > 0 ? [38, 35, 39, 36, 33, 37, 34] : [34, 37, 33, 36, 32, 35, 31];
  c.font = 2.1 * g + 'px ' + TMN_FONT;
  for (let k = 0; k < Math.abs(T.key) && T.clef !== 'perc'; k++) {
    let s = ksStep[k] - 7 * Math.round((30 - C.b) / 7); while (s > C.b + 8) s -= 7; while (s < C.b - 1) s += 7;
    c.fillText(T.key > 0 ? '♯' : '♭', x + 3.7 * g + k * 1.05 * g, stepY(s) + .7 * g);
  }
  if (o.meter) { c.font = 'bold ' + 2.3 * g + 'px Georgia,serif'; c.textAlign = 'center'; const mx = x + hx - 1.5 * g; c.fillText(T.meter[0], mx, y + 1.85 * g); c.fillText(T.meter[1], mx, y + 3.85 * g); c.textAlign = 'left'; }
  // bar lines
  for (let m = m0; m <= m1; m++) { const bx = x0 + (m - m0) * M * u; if (m === m0) continue; c.beginPath(); c.moveTo(bx, y); c.lineTo(bx, bot); c.stroke(); }
  if (m1 * M >= tmnLen(T) - 1e-6) { c.fillRect(xEnd - .35 * g, y, .35 * g, 4 * g); c.beginPath(); c.moveTo(xEnd - .8 * g, y); c.lineTo(xEnd - .8 * g, bot); c.stroke(); }
  const heads = [];
  // events
  T.ev.forEach((e, i) => {
    const t = times[i]; if (t < m0 * M - 1e-6 || t >= m1 * M - 1e-6) return;
    const ex = x0 + (t - m0 * M) * u + .9 * g, sel = o.sel === i, col = sel ? '#ffd166' : ink;
    c.fillStyle = col; c.strokeStyle = col;
    const base = TMN_DUR.reduce((b, D) => (e.d >= D[0] * .99 && D[0] > b ? D[0] : b), 0) || .125, dotted = e.d > base * 1.2;
    if (e.rest || !e.n.length) { tmnRest(c, base, ex, y, g); if (dotted) { c.beginPath(); c.arc(ex + 1.5 * g, y + 1.5 * g, .17 * g, 0, 7); c.fill(); } heads.push({ i, j: -1, x: ex, y: y + 2 * g }); return; }
    const off = o.dyn ? tmnDynOffset(e, o.beat || 0) : 0;
    const steps = e.n.map(n => n.s + off), lo = Math.min(...steps), hi = Math.max(...steps), up = (lo + hi) / 2 < C.b + 4;
    // ledger lines
    c.lineWidth = Math.max(.6, g * .09);
    for (const s of steps) { for (let L = C.b - 2; L >= s - .01; L -= 2) { c.beginPath(); c.moveTo(ex - .75 * g, stepY(L)); c.lineTo(ex + .75 * g, stepY(L)); c.stroke(); } for (let L = C.b + 10; L <= s + .01; L += 2) { c.beginPath(); c.moveTo(ex - .75 * g, stepY(L)); c.lineTo(ex + .75 * g, stepY(L)); c.stroke(); } }
    e.n.forEach((n, j) => {
      const s = n.s + off, hy = stepY(s);
      if (e.sign && o.signHead) o.signHead(c, e.sign, ex, hy, g * 3.4);
      else { c.save(); c.translate(ex, hy); c.rotate(-.35); c.beginPath(); c.ellipse(0, 0, .62 * g, .42 * g, 0, 0, 7); if (base >= 2) { c.lineWidth = .18 * g; c.stroke(); } else c.fill(); c.restore(); }
      if (o.selNote === j && sel) { c.save(); c.strokeStyle = '#ffd166'; c.lineWidth = 1; c.strokeRect(ex - g, hy - .7 * g, 2 * g, 1.4 * g); c.restore(); }
      const ka = tmnKeyAlter(T.key, tmnLetter(n.s));
      if (T.clef !== 'perc' && (n.a !== ka || n.show)) { c.font = 1.9 * g + 'px ' + TMN_FONT; c.textAlign = 'right'; c.fillText(['♭♭', '♭', '♮', '♯', '×'][n.a + 2], ex - .85 * g, hy + .65 * g); c.textAlign = 'left'; }
      if (dotted) { c.beginPath(); c.arc(ex + 1.05 * g, hy - (Math.round(s) % 2 === C.b % 2 ? .5 * g : 0), .17 * g, 0, 7); c.fill(); }
      heads.push({ i, j, x: ex, y: hy });
    });
    if (e.dyn) { c.save(); c.globalAlpha = .45; c.lineWidth = Math.max(.5, g * .08); c.beginPath(); const A = (e.dyn.amp ?? 3) * g / 2, y0 = stepY((lo + hi) / 2 - off); for (let k = -6; k <= 6; k++) { const yy = y0 - Math.sin(k / 2) * A; k === -6 ? c.moveTo(ex + k * .12 * g + 1.6 * g, yy) : c.lineTo(ex + k * .12 * g + 1.6 * g, yy); } c.stroke(); c.restore(); }
    if (base < 4 && !e.sign) {   // stem + flags
      const sx = up ? ex + .55 * g : ex - .55 * g, y1 = stepY(up ? lo : hi), y2 = up ? stepY(hi) - 3.4 * g : stepY(lo) + 3.4 * g;
      c.lineWidth = Math.max(.7, g * .11); c.beginPath(); c.moveTo(sx, y1); c.lineTo(sx, y2); c.stroke();
      const nf = base <= .125 ? 3 : base <= .25 ? 2 : base <= .5 ? 1 : 0;
      for (let f = 0; f < nf; f++) { const fy = y2 + (up ? 1 : -1) * f * .75 * g; c.beginPath(); c.moveTo(sx, fy); c.bezierCurveTo(sx + .3 * g, fy + (up ? 1 : -1) * .9 * g, sx + 1.3 * g, fy + (up ? 1 : -1) * 1.2 * g, sx + .9 * g, fy + (up ? 1 : -1) * 2.3 * g); c.lineWidth = Math.max(.7, g * .16); c.stroke(); }
    }
  });
  // cursor
  if (o.cursorBeat != null && o.cursorBeat >= m0 * M && o.cursorBeat <= m1 * M) {
    const cx = x0 + (o.cursorBeat - m0 * M) * u + .3 * g;
    c.save(); c.strokeStyle = o.cursorColor || 'rgba(120,200,255,.95)'; c.lineWidth = Math.max(1.2, g * .2); c.shadowColor = c.strokeStyle; c.shadowBlur = g * .8;
    c.beginPath(); c.moveTo(cx, y - 1.2 * g); c.lineTo(cx, bot + 1.2 * g); c.stroke(); c.restore();
  }
  // insertion point (editor)
  if (o.insBeat != null && o.insBeat >= m0 * M - 1e-6 && o.insBeat <= m1 * M + 1e-6) { const ix = x0 + (o.insBeat - m0 * M) * u + .9 * g; c.save(); c.strokeStyle = 'rgba(255,209,102,.6)'; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(ix, y - 2 * g); c.lineTo(ix, bot + 2 * g); c.stroke(); c.restore(); }
  c.restore();
  return { x0, u, y, g, bot, cb: C.b, heads, m0, m1 };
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
/** The whole score in a W×H box, wrapped in systems so that it fills a square as well as possible (board, thumbnails). */
function tmnDraw(c, W, H, T, o) {
  const M = tmnMeas(T), nm = Math.max(1, Math.round(tmnLen(T) / M));
  let best = null;
  for (let L = 1; L <= Math.min(6, nm); L++) {
    const per = Math.ceil(nm / L), bodyU = per * M * 3.4 + 1;   // in units of g (3.4 g per quarter)
    const wg = tmnHeader(T, 1, true) + bodyU + .6, hg = L * 9 + 1, g = Math.min(W / wg, H / hg);
    if (!best || g > best.g) best = { L, per, g };
  }
  const { L, per, g } = best, u = 3.4 * g, sysH = 9 * g, top = (H - L * sysH) / 2 + 2.5 * g;
  for (let l = 0; l < L; l++) {
    const m0 = l * per, m1 = Math.min(nm, m0 + per); if (m0 >= m1) break;
    tmnSystem(c, T, .3 * g, top + l * sysH, g, u, m0, m1, Object.assign({}, o, { meter: l === 0 }));
  }
}

// ---------- the dA hook: a TMN on a board point / in the catalogue (called by dA, SECTION 7)
function tmnDrawItem(ctx, s, u, color) {
  const T = u.tmn, P = TMNP.get(u.id), onBoard = !!P && P.on;
  tmnDraw(ctx, s, s, T, { ink: color || '#f2f2f2', cursorBeat: T.cursor !== false && onBoard && P.local != null ? P.local : (TMNE.item === u && TMNE.playing && T.cursor !== false ? TMNE.local : null), dyn: true, beat: gBeat, signHead: tmnSignHead });
}
/** Draws a sign of the catalogue as a note head (experimental). */
function tmnSignHead(c, sg, x, y, sz) {
  const cv = tmnSignCanvas(sg); if (!cv) { c.beginPath(); c.arc(x, y, sz / 3, 0, 7); c.fill(); return; }
  c.drawImage(cv, x - sz / 2, y - sz / 2, sz, sz);
}
const TMN_SIGN_CV = new Map();
function tmnSignCanvas(sg) {
  let cv = TMN_SIGN_CV.get(sg.type + sg.id); if (!cv) { cv = document.createElement('canvas'); cv.width = cv.height = 64; TMN_SIGN_CV.set(sg.type + sg.id, cv); }
  const g = cv.getContext('2d');
  try {
    if (sg.type === 'proc') { const u = uL.find(x => x.id === sg.id); if (!u) return null; dU(g, 64, u.t, u, {}); }
    else { const u = (sg.type === 'anim' ? uaL : uiL).find(x => x.id === sg.id); if (!u) return null; dA(g, 64, u, {}); }
  } catch (e) { return null; }
  return cv;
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
/** Plays one note. when = seconds from now; dur in seconds. ch: MIDI channel (9 = drums). */
function tmnNote(prog, ch, midi, vel, when, dur) {
  const port = tmnPort();
  if (port) {
    const t = performance.now() + when * 1000;
    port.send([0x90 | ch, midi & 127, vel & 127], t); port.send([0x80 | ch, midi & 127, 0], t + Math.max(30, dur * 1000 - 8));
    return;
  }
  const A = tmnAudio(), t0 = A.currentTime + Math.max(0, when), v = Math.pow(vel / 127, 1.5) * .55;
  if (ch === 9) return tmnDrumSynth(A, midi, v, t0);
  const fam = prog >> 3, f = 440 * Math.pow(2, (midi - 69) / 12), out = A.createGain(); out.connect(TMNA.master);
  const env = out.gain, P = TMN_SYN[fam] || TMN_SYN[0], rel = P.r, end = t0 + dur;
  env.setValueAtTime(0, t0); env.linearRampToValueAtTime(v * P.lv, t0 + P.a);
  if (P.dec) env.setTargetAtTime(v * P.lv * P.s, t0 + P.a, P.dec); 
  env.setValueAtTime(env.value, end); env.cancelScheduledValues(end); env.setTargetAtTime(0, end, rel);
  let node = out;
  if (P.lp) { const lp = A.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(Math.min(16000, f * P.lp), t0); if (P.lpEnv) { lp.frequency.setValueAtTime(Math.min(16000, f * P.lp * P.lpEnv), t0); lp.frequency.setTargetAtTime(f * P.lp, t0 + .01, .12); } lp.Q.value = P.q || .7; lp.connect(out); node = lp; }
  for (const [type, mul, gain, det] of P.osc) {
    const o = A.createOscillator(), gg = A.createGain(); o.type = type; o.frequency.value = f * mul; if (det) o.detune.value = det; gg.gain.value = gain;
    if (P.vib) { const l = A.createOscillator(), lg = A.createGain(); l.frequency.value = 5.2; lg.gain.value = f * mul * .006; l.connect(lg); lg.connect(o.frequency); l.start(t0 + .15); l.stop(end + rel * 5); }
    o.connect(gg); gg.connect(node); o.start(t0); o.stop(end + rel * 6);
  }
  if (P.noise) { const n = A.createBufferSource(), ng = A.createGain(), bp = A.createBiquadFilter(); n.buffer = TMNA.noise; bp.type = 'bandpass'; bp.frequency.value = f * 2; ng.gain.setValueAtTime(P.noise, t0); ng.gain.setTargetAtTime(P.noise * .3, t0, .05); n.connect(bp); bp.connect(ng); ng.connect(out); n.start(t0); n.stop(end + .2); }
}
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
function tmnProgram(u) {
  const port = tmnPort(); if (!port) return;
  const ch = tmnChannel(u); if (ch !== 9) port.send([0xC0 | ch, u.tmn.prog & 127]);
}
function tmnChannel(u) { if (u.tmn.clef === 'perc') return 9; const k = uiL.filter(x => x.tmn).indexOf(u); const c = k % 15; return c >= 9 ? c + 1 : c; }
/** Schedules the events of u whose (absolute) beat falls in [b0, b1) — loop: repeated every len — the clock being at beat `now`. */
function tmnSchedule(u, b0, b1, now, loop, origin) {
  const T = u.tmn, times = tmnTimes(T), len = tmnLen(T), spb = 60 / Math.max(1, tmnBpm(T)), ch = tmnChannel(u);
  const k0 = loop ? Math.floor((b0 - origin) / len) : 0, k1 = loop ? Math.floor((b1 - origin) / len) : 0;
  for (let k = k0; k <= k1; k++) {
    T.ev.forEach((e, i) => {
      if (e.rest || !e.n.length) return;
      const at = origin + k * len + times[i]; if (at < b0 || at >= b1) return;
      const ds = e.dyn ? Math.round(tmnDynOffset(e, at)) : 0;
      for (const n of e.n) tmnNote(T.prog, ch, tmnMidi(T, n, ds), T.vel || 90, Math.max(0, (at - now) * spb) + .03, e.d * spb * .95);
    });
  }
}

/* ---------- playback on the board: every TMN shown on a board point plays (once per item, whatever the number of points) ---------- */
const TMNP = new Map();   // item id → { on, origin (beat), upTo (beat), local (beat in the score), abs (own clock) }
const TMN_LOOK = .12;     // seconds of look-ahead
function tmnTick(dt) {
  const now = performance.now();
  for (const u of uiL) {
    if (!u.tmn) continue;
    const shown = !TMN_MUTE.all && u.cvs.some(c => c.isConnected && c.classList.contains('ust-canvas') && c.offsetParent !== null);
    let P = TMNP.get(u.id);
    if (!shown) { if (P) { P.on = false; P.local = null; } continue; }
    const T = u.tmn, len = tmnLen(T), own = T.tempo.mode === 'propre';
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
const TMN_MUTE = { all: false };

/* ═══════════════════════ THE EDITOR (floating window; double-click a TMN in the catalogue) ═══════════════════════ */
const TMNE = { item: null, el: null, sel: -1, selNote: 0, ins: null, dur: 1, dot: false, acc: null, rest: false, playing: false, local: 0, upTo: 0, clock: 0, undo: [], redo: [], x: null, y: 80, layout: null };
function tmnEdBuild() {
  const el = document.createElement('div'); el.id = 'tmn-ed'; el.className = 'tmn-ed'; el.style.display = 'none';
  const gm = TMN_GM.map((n, i) => (i % 8 === 0 ? (i ? '</optgroup>' : '') + '<optgroup label="' + TMN_FAM[i >> 3] + '">' : '') + '<option value="' + i + '">' + (i + 1) + ' · ' + n + '</option>').join('') + '</optgroup>';
  el.innerHTML = `<div class="tm-h"><span class="tm-t">♫ TMN</span><input class="tm-name" title="Nom"><span class="tm-sp"></span>
      <button class="toggle-btn tm-play" data-a="play" title="Écouter (Espace)">▶ Écouter</button>
      <span class="tm-x" title="Fermer">×</span></div>
    <div class="tm-bar">
      <label>Clé <select data-k="clef">${Object.entries(TMN_CLEFS).map(([k, c]) => `<option value="${k}">${c.l}</option>`).join('')}</select></label>
      <label>Armure <select data-k="key">${[-7, -6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7].map(k => `<option value="${k}">${k ? Math.abs(k) + (k < 0 ? ' ♭' : ' ♯') : 'aucune'}</option>`).join('')}</select></label>
      <label>Mesure <select data-k="mn">${[1, 2, 3, 4, 5, 6, 7, 9, 12].map(k => `<option>${k}</option>`).join('')}</select> / <select data-k="md"><option>2</option><option>4</option><option>8</option><option>16</option></select></label>
      <label>Tempo <select data-k="tmode"><option value="global">global (player)</option><option value="propre">propre</option></select> <input type="range" data-k="bpm" min="20" max="300" step="1" value="90"></label>
      <label>Lecture <select data-k="play"><option value="boucle">en boucle</option><option value="once">une fois</option></select></label>
      <label title="Le curseur de lecture animé, sur le board et ici"><input type="checkbox" data-k="cursor"> Curseur</label>
    </div>
    <div class="tm-bar">
      <label>Instrument <select data-k="prog">${gm}</select></label>
      <label>Vélocité <input type="range" data-k="vel" min="1" max="127" step="1" value="90"></label>
      <label title="Synthé intégré : un aperçu (familles GM). Pour les sons GM du système : Windows « Microsoft GS Wavetable Synth » ; Mac : SimpleSynth (sons DLS d'Apple) ou GarageBand / Logic via le bus IAC.">Sortie <select data-k="out"><option value="synth">Synthé intégré (aperçu)</option></select></label>
      <button class="toggle-btn" data-a="midi" title="Chercher les sorties MIDI (Web MIDI)">MIDI…</button>
      <label title="Couper le son de tous les TMN du board"><input type="checkbox" data-k="mute"> Muet (board)</label>
    </div>
    <div class="tm-pal">
      ${TMN_DUR.map(([d, l]) => `<button class="toggle-btn" data-dur="${d}" title="${l} (touche ${({ 4: 1, 2: 2, 1: 4, .5: 8, .25: 6, .125: 3 })[d]})">${l}</button>`).join('')}
      <button class="toggle-btn" data-a="dot" title="Pointée (touche .)">·</button><span class="tm-sep"></span>
      <button class="toggle-btn" data-acc="-2" title="Double bémol">♭♭</button><button class="toggle-btn" data-acc="-1" title="Bémol (touche -)">♭</button><button class="toggle-btn" data-acc="0" title="Bécarre (touche =)">♮</button><button class="toggle-btn" data-acc="1" title="Dièse (touche +)">♯</button><button class="toggle-btn" data-acc="2" title="Double dièse">×</button><span class="tm-sep"></span>
      <button class="toggle-btn" data-a="rest" title="Ajouter un silence de la durée choisie (touche R)">Silence</button>
      <button class="toggle-btn" data-a="del" title="Supprimer l'événement sélectionné (⌫)">Suppr.</button>
      <button class="toggle-btn" data-a="undo" title="Annuler (Cmd+Z)">↶</button><button class="toggle-btn" data-a="redo" title="Rétablir (Cmd+Maj+Z)">↷</button>
    </div>
    <div class="tm-staff"><canvas class="tm-cv" tabindex="0"></canvas></div>
    <div class="tm-dyn"><b>Expérimental</b> note dynamique : <select data-k="dop"><option value="">— fixe —</option></select>
      amplitude <input type="range" data-k="damp" min="0" max="12" step="1" value="3"> période <input type="range" data-k="dper" min=".25" max="16" step=".25" value="2"> <span class="tm-hint">· glisser un USTp / USTa / USTi / USTp.2 du catalogue sur une note : il devient sa tête</span></div>
    <div class="tm-foot"><span class="tm-st"></span><span class="tm-hint">Clic sur la portée : une note (Maj : accord) · clic sur une note : la choisir, glisser : la monter / descendre · lettres A…G, ↑ ↓, ← →, ⌫, Espace</span></div>`;
  document.body.appendChild(el); TMNE.el = el;
  el.querySelector('.tm-h').addEventListener('pointerdown', e => {
    if (e.target.closest('button,input,select,.tm-x')) return;
    const r = el.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
    const mv = ev => { TMNE.x = Math.max(0, Math.min(innerWidth - 120, ev.clientX - dx)); TMNE.y = Math.max(0, Math.min(innerHeight - 40, ev.clientY - dy)); tmnEdPlace(); };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  });
  el.querySelector('.tm-x').onclick = () => tmnEdClose();
  el.querySelector('.tm-name').addEventListener('input', e => { if (TMNE.item) { TMNE.item.name = e.target.value || 'TMN'; tmnCat(); } });
  el.addEventListener('change', tmnEdField); el.addEventListener('input', e => { if (e.target.type === 'range') tmnEdField(e); });
  el.addEventListener('click', tmnEdClick);
  const cv = el.querySelector('.tm-cv');
  cv.addEventListener('pointerdown', tmnEdDown);
  el.addEventListener('keydown', e => { if (e.target.matches('input,select,textarea')) return; tmnEdKey(e); });   // keys work wherever the focus is in the editor (except the fields)
  new ResizeObserver(() => tmnEdRender()).observe(el.querySelector('.tm-staff'));
  tmnEdOutputs();
}
function tmnEdPlace() { const el = TMNE.el; if (TMNE.x == null) TMNE.x = Math.max(10, (innerWidth - 820) / 2); el.style.left = TMNE.x + 'px'; el.style.top = TMNE.y + 'px'; }
function tmnEdOpen(u) {
  if (!TMNE.el) tmnEdBuild();
  if (TMNE.item !== u) { tmnEdStop(); TMNE.undo = []; TMNE.redo = []; TMNE.sel = u.tmn.ev.length - 1; TMNE.ins = null; }
  TMNE.item = u; TMNE.el.style.display = 'flex'; tmnEdPlace(); tmnEdSync(); tmnEdRender();
  setTimeout(() => TMNE.el.querySelector('.tm-cv').focus(), 0);
}
function tmnEdClose() { tmnEdStop(); if (TMNE.el) TMNE.el.style.display = 'none'; TMNE.item = null; }
function tmnEdSync() {
  const u = TMNE.item, T = u.tmn, q = k => TMNE.el.querySelector(`[data-k="${k}"]`);
  TMNE.el.querySelector('.tm-name').value = u.name;
  q('clef').value = T.clef; q('key').value = T.key; q('mn').value = T.meter[0]; q('md').value = T.meter[1];
  q('tmode').value = T.tempo.mode; q('bpm').value = T.tempo.bpm; q('bpm').disabled = T.tempo.mode !== 'propre'; q('play').value = T.play; q('cursor').checked = T.cursor !== false;
  q('prog').value = T.prog; q('vel').value = T.vel || 90; q('out').value = TMNA.out; q('mute').checked = TMN_MUTE.all;
  [q('bpm'), q('vel')].forEach(x => { try { scrubRefresh(x); } catch (e) {} });
  TMNE.el.querySelectorAll('[data-dur]').forEach(b => b.classList.toggle('on', +b.dataset.dur === TMNE.dur));
  TMNE.el.querySelector('[data-a="dot"]').classList.toggle('on', TMNE.dot);
  TMNE.el.querySelector('[data-a="rest"]').classList.toggle('on', TMNE.rest);
  TMNE.el.querySelectorAll('[data-acc]').forEach(b => b.classList.toggle('on', TMNE.acc != null && +b.dataset.acc === TMNE.acc));
  const e = T.ev[TMNE.sel], dop = q('dop');
  dop.innerHTML = '<option value="">— fixe —</option><option value="lfo">oscille (LFO propre)</option>' + (projOps || []).map(o => `<option value="${o.id}">◇ ${o.nom || o.type}</option>`).join('');
  dop.value = e && e.dyn ? (e.dyn.op || 'lfo') : ''; q('damp').value = e && e.dyn ? e.dyn.amp : 3; q('dper').value = e && e.dyn ? e.dyn.per : 2;
  [q('damp'), q('dper')].forEach(x => { x.disabled = !(e && e.dyn); try { scrubRefresh(x); } catch (er) {} });
  tmnEdStatus();
}
function tmnEdStatus() {
  const T = TMNE.item.tmn, e = T.ev[TMNE.sel], st = TMNE.el.querySelector('.tm-st');
  const M = tmnMeas(T), len = tmnLen(T);
  st.textContent = (len / M) + ' mesure(s) · ' + T.ev.length + ' événement(s)' + (e ? ' · sélection : ' + (e.rest ? 'silence' : e.n.map(n => tmnName(T, n)).join(' + ')) + ', ' + (TMN_DUR.find(D => Math.abs(D[0] - e.d) < 1e-6) || TMN_DUR.find(D => Math.abs(D[0] * 1.5 - e.d) < 1e-6) || [, e.d + ' noire(s)'])[1].toLowerCase() + (TMN_DUR.find(D => Math.abs(D[0] * 1.5 - e.d) < 1e-6) ? ' pointée' : '') : '') + ' · sortie : ' + (tmnPort() ? tmnPort().name : 'synthé intégré');
}
function tmnPush() { TMNE.undo.push(JSON.stringify(TMNE.item.tmn)); if (TMNE.undo.length > 100) TMNE.undo.shift(); TMNE.redo = []; }
function tmnUndo(redo) { const A = redo ? TMNE.redo : TMNE.undo, B = redo ? TMNE.undo : TMNE.redo; if (!A.length) return; B.push(JSON.stringify(TMNE.item.tmn)); TMNE.item.tmn = JSON.parse(A.pop()); TMNE.sel = Math.min(TMNE.sel, TMNE.item.tmn.ev.length - 1); tmnChanged(); }
function tmnChanged() { tmnEdSync(); tmnEdRender(); tmnCat(); }
function tmnCat() { try { bUSTi(); } catch (e) {} }
function tmnEdField(e) {
  const k = e.target.dataset.k; if (!k || !TMNE.item) return;
  const T = TMNE.item.tmn, v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
  if (k === 'out') { TMNA.out = v; try { localStorage.setItem('tmn-out', v); } catch (er) {} uiL.filter(u => u.tmn).forEach(tmnProgram); tmnEdStatus(); return; }
  if (k === 'mute') { TMN_MUTE.all = v; return; }
  if (e.type === 'input' && e.target.type === 'range') {   // live values: no undo step per pixel
    if (k === 'bpm') T.tempo.bpm = +v; else if (k === 'vel') T.vel = +v;
    else if (k === 'damp' || k === 'dper') { const ev = T.ev[TMNE.sel]; if (ev && ev.dyn) ev.dyn[k === 'damp' ? 'amp' : 'per'] = +v; }
    tmnEdRender(); return;
  }
  tmnPush();
  if (k === 'clef') {   // the notes keep their names and move by octaves so that they stay around the new staff
    const d = 7 * Math.round(((TMN_CLEFS[v] || TMN_CLEFS.G2).b - (TMN_CLEFS[T.clef] || TMN_CLEFS.G2).b) / 7);
    if (T.clef !== 'perc' && v !== 'perc') T.ev.forEach(e => e.n.forEach(n => { n.s += d; }));
    T.clef = v;
  } else if (k === 'key') { T.key = +v; T.ev.forEach(e => e.n.forEach(n => { if (!n.show) n.a = tmnKeyAlter(T.key, tmnLetter(n.s)); })); }   // the notes follow the new key signature (except the written accidentals) else if (k === 'mn') T.meter[0] = +v; else if (k === 'md') T.meter[1] = +v;
  else if (k === 'tmode') T.tempo.mode = v; else if (k === 'play') { T.play = v; TMNP.delete(TMNE.item.id); } else if (k === 'cursor') T.cursor = v;
  else if (k === 'prog') { T.prog = +v; tmnProgram(TMNE.item); tmnPreview([{ s: 32, a: 0 }]); }
  else if (k === 'dop') { const ev = T.ev[TMNE.sel]; if (ev && !ev.rest) { if (!v) delete ev.dyn; else ev.dyn = Object.assign({ amp: 3, per: 2 }, ev.dyn || {}, { op: v === 'lfo' ? '' : v }); } }
  else if (k === 'key') {}
  tmnChanged();
}
function tmnEdClick(e) {
  const b = e.target.closest('button'); if (!b || !TMNE.item) return;
  const T = TMNE.item.tmn, ev = T.ev[TMNE.sel];
  if (b.dataset.dur) { TMNE.dur = +b.dataset.dur; if (ev) { tmnPush(); ev.d = TMNE.dur * (TMNE.dot ? 1.5 : 1); } tmnChanged(); }
  else if (b.dataset.acc != null) { const a = +b.dataset.acc; TMNE.acc = TMNE.acc === a ? null : a; if (ev && !ev.rest && ev.n[TMNE.selNote]) { tmnPush(); ev.n[TMNE.selNote].a = a; ev.n[TMNE.selNote].show = true; tmnPreview([ev.n[TMNE.selNote]]); } tmnChanged(); }
  else if (b.dataset.a === 'dot') { TMNE.dot = !TMNE.dot; if (ev) { tmnPush(); const base = TMN_DUR.find(D => Math.abs(D[0] - ev.d) < 1e-6 || Math.abs(D[0] * 1.5 - ev.d) < 1e-6); if (base) ev.d = base[0] * (TMNE.dot ? 1.5 : 1); } tmnChanged(); }
  else if (b.dataset.a === 'rest') { tmnPush(); tmnInsert({ d: TMNE.dur * (TMNE.dot ? 1.5 : 1), rest: true, n: [] }); tmnChanged(); }   // a rest of the current duration after the selection
  else if (b.dataset.a === 'del') tmnDel();
  else if (b.dataset.a === 'undo') tmnUndo(false); else if (b.dataset.a === 'redo') tmnUndo(true);
  else if (b.dataset.a === 'play') TMNE.playing ? tmnEdStop() : tmnEdPlay();
  else if (b.dataset.a === 'midi') tmnMidiInit().then(m => { tmnEdOutputs(); if (!m) uiAlert('Web MIDI indisponible (Chrome ou Edge). Le synthé intégré reste disponible.'); else if (!m.outputs.size) uiAlert('Aucune sortie MIDI. Sur Mac : lancer SimpleSynth (sons DLS d\'Apple) ou activer le bus IAC (Configuration audio et MIDI) vers GarageBand / Logic. Sur Windows : « Microsoft GS Wavetable Synth » apparaît d\'office.'); });
}
function tmnEdOutputs() {
  if (!TMNE.el) return; const s = TMNE.el.querySelector('[data-k="out"]');
  s.innerHTML = '<option value="synth">Synthé intégré (aperçu)</option>' + (TMNA.midi ? [...TMNA.midi.outputs.values()].map(o => `<option value="${o.id}">${o.name}</option>`).join('') : '');
  if (TMNA.out !== 'synth' && !(TMNA.midi && TMNA.midi.outputs.get(TMNA.out))) { if (!TMNA.midi) s.innerHTML += `<option value="${TMNA.out}">(sortie MIDI enregistrée)</option>`; }
  s.value = TMNA.out;
  if (TMNA.midi && TMNA.out === 'synth' && !localStorage.getItem('tmn-out')) { const gs = [...TMNA.midi.outputs.values()].find(o => /GS Wavetable|SimpleSynth|DLS/i.test(o.name)); if (gs) { TMNA.out = gs.id; s.value = gs.id; } }
}
if (localStorage.getItem('tmn-out') && localStorage.getItem('tmn-out') !== 'synth') tmnMidiInit();
function tmnPreview(notes) { const u = TMNE.item; if (!u || !notes) return; tmnProgram(u); const ch = tmnChannel(u); for (const n of notes) tmnNote(u.tmn.prog, ch, tmnMidi(u.tmn, n), u.tmn.vel || 90, 0, .45); }
function tmnEdPlay() { TMNE.playing = true; TMNE.clock = 0; TMNE.upTo = 0; tmnProgram(TMNE.item); tmnAudio(); const b = TMNE.el.querySelector('.tm-play'); b.textContent = '■ Arrêter'; b.classList.add('on'); }
function tmnEdStop() { TMNE.playing = false; if (TMNE.el) { const b = TMNE.el.querySelector('.tm-play'); b.textContent = '▶ Écouter'; b.classList.remove('on'); } tmnEdRender(); }
function tmnEdTick(dt) {
  if (!TMNE.item || !TMNE.el || TMNE.el.style.display === 'none') return;
  if (TMNE.playing) {
    const u = TMNE.item, T = u.tmn, len = tmnLen(T), loop = T.play === 'boucle', look = TMN_LOOK * tmnBpm(T) / 60;
    TMNE.clock += dt * tmnBpm(T) / 60;
    tmnSchedule(u, TMNE.upTo, TMNE.clock + look, TMNE.clock, loop, 0); TMNE.upTo = TMNE.clock + look;
    TMNE.local = loop ? TMNE.clock % len : TMNE.clock;
    if (!loop && TMNE.clock > len) tmnEdStop();
  }
  if (TMNE.playing || TMNE.item.tmn.ev.some(e => e.dyn || e.sign)) tmnEdRender();
}
/** Editor drawing: one system, scrolled horizontally if needed. */
function tmnEdRender() {
  if (!TMNE.item || !TMNE.el || TMNE.el.style.display === 'none') return;
  const T = TMNE.item.tmn, box = TMNE.el.querySelector('.tm-staff'), cv = box.querySelector('.tm-cv'), dpr = devicePixelRatio || 1;
  const g = Math.max(9, Math.min(14, (box.clientHeight - 10) / 14)), u = 3.6 * g, M = tmnMeas(T), nm = Math.round(tmnLen(T) / M) + 1;   // one empty bar more, to write on
  const W = Math.max(box.clientWidth - 2, tmnHeader(T, g, true) + nm * M * u + 3 * g), H = Math.max(150, box.clientHeight - 2);
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px'; }
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
  const ins = TMNE.ins != null ? TMNE.ins : T.ev.reduce((s, e) => s + e.d, 0);
  const Tx = Object.assign({}, T, { ev: T.ev });
  const L = tmnSystem(c, Tx, g, (H - 4 * g) / 2, g, u, 0, nm, { ink: '#e6e6e6', meter: true, sel: TMNE.sel, selNote: TMNE.selNote, cursorBeat: TMNE.playing && T.cursor !== false ? TMNE.local : null, insBeat: ins, dyn: true, beat: gBeat, signHead: tmnSignHead });
  // the empty bar after the end is drawn by tmnSystem with the final double bar at len: draw the extra bar lightly
  TMNE.layout = L;
}
function tmnStepAt(y) { const L = TMNE.layout; return Math.round(L.cb + (L.bot - y) / (L.g / 2)); }
function tmnEdDown(e) {
  const T = TMNE.item.tmn, L = TMNE.layout; if (!L) return;
  const r = e.currentTarget.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  e.currentTarget.focus();
  const hit = L.heads.find(h => Math.abs(h.x - x) < L.g * .9 && Math.abs(h.y - y) < L.g * .7);
  if (hit && !e.shiftKey) {   // select, then drag to change the pitch
    TMNE.sel = hit.i; TMNE.selNote = Math.max(0, hit.j); TMNE.ins = null; tmnEdSync(); tmnEdRender();
    const ev = T.ev[hit.i]; if (ev.rest) return;
    const n = ev.n[TMNE.selNote], s0 = n.s, y0 = y; let pushed = false;
    tmnPreview([n]);
    const mv = m => { const ds = Math.round((y0 - (m.clientY - r.top)) / (L.g / 2)); if (n.s !== s0 + ds) { if (!pushed) { tmnPush(); pushed = true; } n.s = s0 + ds; if (!n.show) n.a = tmnKeyAlter(T.key, tmnLetter(n.s)); tmnPreview([n]); tmnEdSync(); tmnEdRender(); } };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); tmnCat(); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
    return;
  }
  const s = tmnStepAt(y); if (s < L.cb - 14 || s > L.cb + 22) return;
  const a = TMNE.acc != null ? TMNE.acc : tmnKeyAlter(T.key, tmnLetter(s)), n = { s, a }; if (TMNE.acc != null) n.show = true;
  tmnPush();
  if (e.shiftKey && T.ev[TMNE.sel] && !T.ev[TMNE.sel].rest) { T.ev[TMNE.sel].n.push(n); T.ev[TMNE.sel].n.sort((p, q) => p.s - q.s); TMNE.selNote = T.ev[TMNE.sel].n.indexOf(n); }
  else tmnInsert({ d: TMNE.dur * (TMNE.dot ? 1.5 : 1), rest: TMNE.rest, n: TMNE.rest ? [] : [n] });
  if (!TMNE.rest) tmnPreview([n]);
  tmnChanged();
}
/** Inserts an event after the selection (or at the end) and selects it. */
function tmnInsert(ev) { const T = TMNE.item.tmn, at = TMNE.sel >= 0 && TMNE.sel < T.ev.length - 1 && TMNE.ins == null ? TMNE.sel + 1 : T.ev.length; T.ev.splice(at, 0, ev); TMNE.sel = at; TMNE.selNote = 0; TMNE.ins = null; }
function tmnDel() { const T = TMNE.item.tmn; if (TMNE.sel < 0 || !T.ev[TMNE.sel]) return; tmnPush(); const ev = T.ev[TMNE.sel]; if (ev.n.length > 1) { ev.n.splice(TMNE.selNote, 1); TMNE.selNote = 0; } else { T.ev.splice(TMNE.sel, 1); TMNE.sel = Math.min(TMNE.sel, T.ev.length - 1); } tmnChanged(); }
function tmnEdKey(e) {
  const T = TMNE.item.tmn, ev = T.ev[TMNE.sel], k = e.key;
  if ((e.metaKey || e.ctrlKey) && k.toLowerCase() === 'z') { e.preventDefault(); e.stopPropagation(); tmnUndo(e.shiftKey); return; }   // the undo of the editor, not the player's
  if (e.metaKey || e.ctrlKey) return;
  const durK = { '1': 4, '2': 2, '4': 1, '8': .5, '6': .25, '3': .125 };
  let used = true;
  if (durK[k]) { TMNE.dur = durK[k]; if (ev) { tmnPush(); ev.d = TMNE.dur * (TMNE.dot ? 1.5 : 1); } tmnChanged(); }
  else if (k === '.') { TMNE.el.querySelector('[data-a="dot"]').click(); }
  else if (/^[a-gA-G]$/.test(k)) {   // a note by its letter, the nearest to the previous one
    const L = 'CDEFGAB'.indexOf(k.toUpperCase()), prev = (ev && !ev.rest && ev.n[0]) ? ev.n[0].s : 32;
    let s = Math.floor(prev / 7) * 7 + L; if (s - prev > 3) s -= 7; if (prev - s > 3) s += 7;
    const n = { s, a: TMNE.acc != null ? TMNE.acc : tmnKeyAlter(T.key, L) }; tmnPush(); tmnInsert({ d: TMNE.dur * (TMNE.dot ? 1.5 : 1), n: [n] }); tmnPreview([n]); tmnChanged();
  }
  else if (k === 'r' || k === 'R') { tmnPush(); tmnInsert({ d: TMNE.dur * (TMNE.dot ? 1.5 : 1), rest: true, n: [] }); tmnChanged(); }
  else if ((k === 'ArrowUp' || k === 'ArrowDown') && ev && !ev.rest) { tmnPush(); const n = ev.n[TMNE.selNote]; n.s += (k === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 7 : 1); if (!n.show) n.a = tmnKeyAlter(T.key, tmnLetter(n.s)); tmnPreview([n]); tmnChanged(); }
  else if (k === 'ArrowLeft' || k === 'ArrowRight') { TMNE.sel = Math.max(0, Math.min(T.ev.length - 1, TMNE.sel + (k === 'ArrowLeft' ? -1 : 1))); TMNE.selNote = 0; TMNE.ins = null; if (T.ev[TMNE.sel] && !T.ev[TMNE.sel].rest) tmnPreview(T.ev[TMNE.sel].n); tmnEdSync(); tmnEdRender(); }
  else if (k === 'Backspace' || k === 'Delete') tmnDel();
  else if (k === '+' || k === '-' || k === '=') { const a = k === '+' ? 1 : k === '-' ? -1 : 0; if (ev && !ev.rest) { tmnPush(); const n = ev.n[TMNE.selNote]; n.a = Math.max(-2, Math.min(2, k === '=' ? 0 : n.a + a)); n.show = true; tmnPreview([n]); tmnChanged(); } }
  else if (k === ' ') TMNE.playing ? tmnEdStop() : tmnEdPlay();
  else if (k === 'Escape') tmnEdClose();
  else used = false;
  if (used) { e.preventDefault(); e.stopPropagation(); }
}
/** A sign of the catalogue let go on the staff of the editor: it becomes the head of the nearest event (experimental). */
function tmnDropSign(item, cx, cy) {
  if (!TMNE.item || !TMNE.el || TMNE.el.style.display === 'none') return false;
  const cv = TMNE.el.querySelector('.tm-cv'), r = cv.getBoundingClientRect();
  if (cx < r.left || cx > r.right || cy < r.top || cy > r.bottom || !TMNE.layout) return false;
  const T = TMNE.item.tmn, x = cx - r.left, y = cy - r.top, L = TMNE.layout;
  if (item.type === 'tmn' || (item.type === 'usti' && uiL.find(u => u.id === item.id && u.tmn))) return false;
  let best = null; for (const h of L.heads) { const d = Math.abs(h.x - x); if (!best || d < best.d) best = { d, h }; }
  tmnPush();
  let ev;
  if (best && best.d < L.g * 2) ev = T.ev[best.h.i];
  else { tmnInsert({ d: TMNE.dur, n: [{ s: tmnStepAt(y), a: 0 }] }); ev = T.ev[TMNE.sel]; }
  if (ev.rest) { ev.rest = false; ev.n = [{ s: tmnStepAt(y), a: 0 }]; }
  ev.sign = { type: item.type, id: item.id }; if (!ev.dyn) ev.dyn = { op: '', amp: 3, per: 2 };
  TMNE.sel = T.ev.indexOf(ev); tmnChanged();
  return true;
}
let tmnPtr = { x: 0, y: 0 };
addEventListener('pointermove', e => { tmnPtr = { x: e.clientX, y: e.clientY }; }, true);

/* ---------- catalogue tab ---------- */
(function () {
  const tabs = document.querySelector('.cat-tabs'), ref = document.getElementById('ctb-ustc');
  const t = document.createElement('div'); t.className = 'ctb'; t.id = 'ctb-tmn'; t.title = 'TMN : petits blocs de partition (clé, armure, notes, altérations), à glisser sur le board, en boucle ou une fois'; t.innerHTML = '♫ TMN';
  tabs.insertBefore(t, ref.nextSibling);
  const pane = document.createElement('div'); pane.className = 'cat-pane'; pane.id = 'pane-tmn';
  pane.innerHTML = '<div class="pane-top" style="display:flex;gap:4px"><div class="add-btn" id="tmn-new" style="flex:1" title="Un bloc de partition neuf (s\'ouvre dans l\'éditeur TMN)">+ Nouveau TMN</div></div><div class="ps"><div class="proc-grid" id="tmn-grid"></div></div><div style="padding:4px 6px;font-size:max(8px, calc(7px * var(--ts, 1)));color:rgba(255,255,255,.45);line-height:1.4">Double-clic : écrire dans l\'éditeur TMN. Glisser sur le board : le bloc s\'affiche avec son curseur et sonne (en boucle ou une fois, réglage dans l\'éditeur).</div>';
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
  prog: UST.P.fn('Instrument (GM)', () => u.tmn.prog, v => { u.tmn.prog = v; tmnProgram(u); }, 0, 127, 1),
  play: UST.P.pick('Lecture', [{ value: 'boucle', label: 'en boucle' }, { value: 'once', label: 'une fois' }], () => u.tmn.play, v => { u.tmn.play = v; TMNP.delete(u.id); }),
  cursor: UST.P.bool('Curseur', () => u.tmn.cursor !== false, v => { u.tmn.cursor = v; }),
  restart: { label: 'Rejouer depuis le début', type: 'trigger', get: () => 0, set: () => TMNP.delete(u.id) },
} })));
window.TMN_READY = true;
