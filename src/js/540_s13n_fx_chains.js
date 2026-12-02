/* ════════════════════════════════════════════════════════════════════════════
 * 🧭 SECTION 13n — FX CHAINS (bank + chains at 4 levels, list / nodes)   (new in v101)
 *
 * Like the operators: an FX lives ONCE in the bank (FXB) and chains only point to it, so a setting changed once acts
 * everywhere it is used (⧉ makes an independent copy). Chains, applied in this order:
 *   USTp (u.fx, travels with the sign everywhere)  →  point (asgn[i].fx)  →  plane (PL.list[k].fx)  →  master (FXM).
 * Kinds of FX:
 *   general  — SVG filters (Niveaux, Teinte / Sat. / Lum., Lum. / Contraste, Flou, Inversion, Colorisation, Seuil, Halo):
 *              CSS filter on the board, canvas filter in the output windows (same SVG filter, defined in each document);
 *   developed — drawn with the sign (Particules, Tremblé, Déformation): summed over the chains of the item;
 *   composite — Rémanence (trails): plane and master only (output; not shown on the board).
 * Every numeric setting can be driven by an OPERATOR of the project's bank (LFO, ADSR… « ◇ »): value ± depth × operator, on a
 * one-bar clock. The old « Master FX » sliders become the master chain (an old project is converted).
 * Edit panel: column « FX » — level (Master / Plan / Point / USTp), view Liste or Nœuds, « + FX » (new, or reuse from the bank).
 * ════════════════════════════════════════════════════════════════════════════ */
var FX_BUILD = 0;   // v103: bumped by every rebuild of the board / new plane layer (the FX are re-applied)
var FXB = [], FXM = [], FX_VER = 1, FX_LV = 'master', FX_VIEW = 'liste', FX_SEL = null;
const FXT = {
  levels: { l: 'Niveaux', g: 'gen', p: { inb: [0, 0, 1, .01, 'Entrée noir'], inw: [1, 0, 1, .01, 'Entrée blanc'], gam: [1, .1, 4, .01, 'Gamma'], gR: [1, .1, 4, .01, 'Gamma R'], gG: [1, .1, 4, .01, 'Gamma V'], gB: [1, .1, 4, .01, 'Gamma B'], outb: [0, 0, 1, .01, 'Sortie noir'], outw: [1, 0, 1, .01, 'Sortie blanc'], mix: [100, 0, 100, 1, 'Mix %'] } },
  hsl: { l: 'Teinte / Sat. / Lum.', g: 'gen', p: { hue: [0, -180, 180, 1, 'Teinte °'], sat: [100, 0, 300, 1, 'Saturation %'], lum: [0, -100, 100, 1, 'Luminosité'], mix: [100, 0, 100, 1, 'Mix %'] } },
  bc: { l: 'Lum. / Contraste', g: 'gen', p: { bri: [0, -100, 100, 1, 'Luminosité'], con: [0, -100, 100, 1, 'Contraste'], mix: [100, 0, 100, 1, 'Mix %'] } },
  blur: { l: 'Flou', g: 'gen', p: { r: [4, 0, 60, .5, 'Rayon px'], aniso: [0, -100, 100, 1, 'Direction (V ↔ H)'], mix: [100, 0, 100, 1, 'Mix %'] } },
  invert: { l: 'Inversion', g: 'gen', p: { amt: [100, 0, 100, 1, 'Quantité %'] } },
  colorize: { l: 'Colorisation', g: 'gen', p: { amt: [100, 0, 100, 1, 'Quantité %'] }, c: { col: '#ff8800' } },
  threshold: { l: 'Seuil', g: 'gen', p: { th: [50, 1, 99, 1, 'Seuil %'], soft: [0, 0, 50, 1, 'Douceur %'], mix: [100, 0, 100, 1, 'Mix %'] } },
  lumakey: { l: 'Luma key', g: 'gen', p: { th: [20, 0, 100, 1, 'Seuil %'], soft: [10, 1, 100, 1, 'Douceur %'], inv: [0, 0, 1, 1, 'Garder', ['Les clairs', 'Les sombres']] } },
  chromakey: { l: 'Chroma key', g: 'gen', p: { tol: [40, 1, 100, 1, 'Tolérance %'], soft: [15, 1, 100, 1, 'Douceur %'] }, c: { col: '#00ff00' } },
  halo: { l: 'Halo', g: 'gen', p: { r: [12, 0, 80, .5, 'Rayon px'], int: [1.5, 0, 5, .05, 'Intensité'], mix: [100, 0, 100, 1, 'Mix %'] }, c: { col: '#ffffff' } },
  rgbsplit: { l: 'Duplication chromatique', g: 'gen', p: { dist: [6, 0, 80, .5, 'Écart px'], ang: [0, -180, 180, 1, 'Angle °'], jit: [0, 0, 40, .5, 'Vibration px'], mix: [100, 0, 100, 1, 'Mix %'] } },
  grain: { l: 'Grain', g: 'gen', p: { amt: [20, 0, 100, 1, 'Quantité %'], size: [1.5, .5, 8, .1, 'Taille'], col: [0, 0, 1, 1, 'Teinte', ['Mono', 'Couleur']], anim: [1, 0, 1, 1, 'Animation', ['Fixe', 'Animé']], fps: [12, 1, 30, 1, 'Images/s'], mix: [100, 0, 100, 1, 'Mix %'] } },
  particles: { l: 'Particules', g: 'dev', p: { dens: [20, 0, 100, 1, 'Densité'], size: [1.5, .2, 10, .1, 'Taille'], spread: [1, .1, 4, .05, 'Dispersion'] }, c: { col: '#ffffff' } },
  tremble: { l: 'Tremblé', g: 'dev', p: { amp: [2, 0, 20, .1, 'Amplitude'] } },
  deform: { l: 'Déformation', g: 'dev', p: { amt: [4, 0, 50, .5, 'Quantité'] } },
  texture: { l: 'Texture', g: 'gen', p: { pat: [0, 0, 11, 1, 'Motif', ['Trame à points', 'Rayures', 'Damier', 'Grille de points', 'Bruit / papier', 'Décor (collines)', 'Dégradé', 'Stries RGB (glitch)', 'Lignes de flux', 'Bruit fractal', 'Bruit RVB', 'Gravure (tailles-douces)']], scl: [100, 10, 400, 1, 'Échelle %'], dens: [60, 1, 100, 1, 'Densité (trame)'], dot: [2, .1, 10, .1, 'Taille du point'], per: [16, 2, 120, 1, 'Période px'], ang: [45, 0, 180, 1, 'Angle °'], seed: [1, 1, 999, 1, 'Graine'], ground: [0, 0, 1, 1, 'Fond du motif', ['Transparent', 'Couleur 2']], mode: [0, 0, 1, 1, 'Mode', ['Remplir', 'Multiplier']], mix: [100, 0, 100, 1, 'Mix %'] }, c: { col: '#ffffff', col2: '#000000' } },   // v113
  trails: { l: 'Rémanence', g: 'comp', p: { decay: [85, 0, 98, 1, 'Persistance %'], zoom: [0, -5, 5, .1, 'Zoom %/image'], rot: [0, -10, 10, .1, 'Rotation °/image'], dx: [0, -20, 20, .5, 'Décalage X'], dy: [0, -20, 20, .5, 'Décalage Y'], hue: [0, -30, 30, 1, 'Teinte °/image'], add: [0, 0, 1, 1, 'Fusion', ['Normal', 'Addition']] } },
  delay: { l: 'Écho / delay', g: 'comp', p: { n: [3, 1, 8, 1, 'Copies'], t: [.5, .0625, 4, .0625, 'Retard (temps)'], op: [60, 0, 100, 1, 'Opacité des échos %'], dx: [0, -100, 100, 1, 'Décalage X / copie'], dy: [0, -100, 100, 1, 'Décalage Y / copie'], scl: [100, 50, 150, 1, 'Échelle % / copie'], hue: [0, -180, 180, 1, 'Teinte ° / copie'], add: [0, 0, 1, 1, 'Fusion', ['Normal', 'Addition']] } },
  mosaic: { l: 'Mosaïque', g: 'comp', p: { size: [12, 2, 120, 1, 'Taille px'] } },
  mirror: { l: 'Miroir / kaléido', g: 'comp', p: { mode: [0, 0, 4, 1, 'Mode', ['Gauche → droite', 'Droite → gauche', 'Haut → bas', 'Bas → haut', 'Kaléido 4']] } },
  strobe: { l: 'Stroboscope', g: 'comp', p: { rate: [1, .125, 4, .125, 'Cadence (temps)'], duty: [50, 5, 95, 1, 'Allumé %'], shape: [0, 0, 1, 1, 'Forme', ['Coupure', 'Flash + fondu']] } }
};
const FXG = { gen: 'Général', dev: 'Développés', comp: 'Composition (plan / master)' };
function fxNew(type) {
  const T = FXT[type], fx = { id: 'fx' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), type, name: T.l, on: true, p: {}, c: {}, mod: {} };
  for (const k in T.p) fx.p[k] = T.p[k][0];
  for (const k in (T.c || {})) fx.c[k] = T.c[k];
  FXB.push(fx);
  FX_VER++;
  return fx;
}
const fxById = id => FXB.find(f => f.id === id);
/* ---- operator modulation ---- */
let fxOpT = -1, fxOpC = {};
/** v120: the project's operators, evaluated by the shared module. « signe » = one bar here (an FX has no sign cycle). */
const PROJ_OPS = USTOps.evaluator(() => projOps || [], () => ({ t01: (gBeat / Math.max(1, sTimeSigNum)) % 1, sec: gT, bpm }));
function fxOpVal(id) {
  if (fxOpT !== gT) { fxOpT = gT; fxOpC = {}; }
  if (id in fxOpC) return fxOpC[id];
  let v = .5;
  try { const o = (projOps || []).find(x => x.id === id); if (o) v = PROJ_OPS.value(o); } catch (e) {}   // v120: shared operators (no need of the generator)
  v = Math.max(0, Math.min(1, +v || 0));
  fxOpC[id] = v;
  return v;
}
function fxV(fx, k) {
  const d = FXT[fx.type].p[k], b = fx.p[k] == null ? d[0] : +fx.p[k], m = fx.mod && fx.mod[k];
  if (!m || !m.op) return b;
  const v = b + (m.amt == null ? .5 : m.amt) * (2 * fxOpVal(m.op) - 1) * (d[2] - d[1]) / 2;
  return Math.max(d[1], Math.min(d[2], v));
}
const fxModulated = () => FXB.some(f => f.on && ((f.mod && Object.values(f.mod).some(m => m && m.op)) || (f.type === 'grain' && fxV(f, 'anim') >= .5) || (f.type === 'rgbsplit' && fxV(f, 'jit') > 0)));   // v110: animated FX too
/* ---- chains ---- */
function fxList(ids) { return (ids || []).map(fxById).filter(f => f && f.on); }
function fxItemOf(a) {
  if (!a) return null;
  if (a.type === 'anim') return uaL.find(x => x.id === a.id) || null;
  if (a.type === 'usti') return uiL.find(x => x.id === a.id) || null;
  if (a.type === 'ustc') return null;
  return uL.find(x => x.id === a.id) || null;
}
function fxItemChain(a) {
  if (!a) return [];
  const u = fxItemOf(a);
  return fxList((u && u.fx) || []).concat(fxList(a.fx));
}
/** Developed FX of the item at point i of the live plane (board canvases). */
function fxGi(i) {
  if (typeof FXB === 'undefined' || !FXB || !PL) return mFx;
  return fxItemG(asgn[i], PL.list[PL.cur]);
}
/** Developed FX of an item = its chains + its plane's + master (summed), in the shape of the old master FX object. */
function fxDev(list, base) {
  const g = Object.assign({ vib: 0, deform: 0, particles: 0, pSize: 1.5, pSpread: 1, pColor: '#fff' }, base || {});
  list.forEach(f => {
    if (f.type === 'tremble') g.vib += fxV(f, 'amp');
    else if (f.type === 'deform') g.deform += fxV(f, 'amt');
    else if (f.type === 'particles') { g.particles = Math.max(g.particles, fxV(f, 'dens')); g.pSize = fxV(f, 'size'); g.pSpread = fxV(f, 'spread'); g.pColor = f.c.col || '#fff'; }
  });
  return g;
}
let fxMasterG = null;
function fxItemG(a, plane) {
  return fxDev(fxItemChain(a).concat(fxList(plane && plane.fx)), fxMasterG || (fxMasterG = fxDev(fxList(FXM))));
}
/* ---- SVG filters (general FX), one set per document ---- */
const fxDocs = new WeakMap();
const r3 = v => Math.round(v * 1000) / 1000;
/* ===== v110 — FX « pro » : new effects and more settings =====
   General (sign / point / plane / master, board and outputs): Duplication chromatique (RGB split), Grain, plus a « Mix % »
   (dry / wet) on every general FX, per-channel gamma in Niveaux, direction in Flou, softness in Seuil.
   Composition (plane / master, in the outputs): Écho / delay (copies in time, synced to the tempo), Rémanence with
   feedback (zoom, rotation, offset, hue drift, addition), Mosaïque, Miroir / kaléido, Stroboscope.
   A parameter may carry a list of labels (6th item) : it is then a menu instead of a slider. */
const FX_HX = c => String(c || '#ffffff').match(/\w\w/g).map(x => parseInt(x, 16) / 255);
const FX_JT = [[.3, -.8], [-.9, .2], [.6, .7], [-.4, -.5], [1, .1], [-.2, .9], [.8, -.3], [-.7, -.9]];
/** A pseudo-random offset that changes 25 times a second (8 states: the filters stay cached). */
function fxJq() { const n = Math.floor((typeof gT === 'number' ? gT : 0) * 25); return FX_JT[(((n * 5) % 8) + 8) % 8]; }
function fxMix(f) { return FXT[f.type].p.mix ? Math.max(0, Math.min(1, fxV(f, 'mix') / 100)) : 1; }
function fxGrainSeed(f) { return fxV(f, 'anim') >= .5 ? ((Math.floor((typeof gT === 'number' ? gT : 0) * fxV(f, 'fps')) % 24) + 24) % 24 : 0; }
function fxRgbOff(f, scl) {
  const dd = fxV(f, 'dist') * scl, an = fxV(f, 'ang') * Math.PI / 180, j = fxV(f, 'jit') * scl, q = j ? fxJq() : [0, 0];
  return [Math.cos(an) * dd + q[0] * j, Math.sin(an) * dd + q[1] * j];
}
function fxBlurXY(f, scl) {
  const s = fxV(f, 'r') / 2 * scl * fxMix(f), A = (fxV(f, 'aniso') || 0) / 100;
  return [s * (1 + (A > 0 ? 3 * A : .9 * A)), s * (1 + (A < 0 ? -3 * A : -.9 * A))];
}
function fxSmooth(e0, e1, x) { if (e1 <= e0) return x >= e0 ? 1 : 0; const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); }
function fxPrims(list, scl) {
  let h = '', n = 0, last = 'SourceGraphic';
  const out = () => 'r' + (++n);
  list.forEach(f => {
    const v = k => fxV(f, k), pre = last;
    if (f.type === 'levels') {
      const inb = v('inb'), inw = Math.max(inb + .01, v('inw')), gm = v('gam'), ob = v('outb'), ow = v('outw');
      const tab = gc => { const tv = []; for (let i = 0; i <= 16; i++) { const x = i / 16; let y = Math.max(0, Math.min(1, (x - inb) / (inw - inb))); y = Math.pow(y, 1 / (gm * gc)); tv.push(r3(ob + y * (ow - ob))); } return tv.join(' '); };
      const o = out();
      h += '<feComponentTransfer in="' + last + '" result="' + o + '"><feFuncR type="table" tableValues="' + tab(v('gR')) + '"/><feFuncG type="table" tableValues="' + tab(v('gG')) + '"/><feFuncB type="table" tableValues="' + tab(v('gB')) + '"/></feComponentTransfer>';
      last = o;
    } else if (f.type === 'hsl') {
      let o = out();
      h += '<feColorMatrix in="' + last + '" type="hueRotate" values="' + r3(v('hue')) + '" result="' + o + '"/>';
      last = o; o = out();
      h += '<feColorMatrix in="' + last + '" type="saturate" values="' + r3(v('sat') / 100) + '" result="' + o + '"/>';
      last = o;
      const L = v('lum') / 100;
      if (L) { o = out(); h += '<feComponentTransfer in="' + last + '" result="' + o + '"><feFuncR type="linear" slope="1" intercept="' + r3(L) + '"/><feFuncG type="linear" slope="1" intercept="' + r3(L) + '"/><feFuncB type="linear" slope="1" intercept="' + r3(L) + '"/></feComponentTransfer>'; last = o; }
    } else if (f.type === 'bc') {
      const b = v('bri') / 100, c = v('con') / 100, sl = c >= 0 ? 1 + c * 3 : 1 + c, ic = .5 - .5 * sl + b, o = out(), fn = '" type="linear" slope="' + r3(sl) + '" intercept="' + r3(ic) + '"/>';
      h += '<feComponentTransfer in="' + last + '" result="' + o + '"><feFuncR' + fn + '<feFuncG' + fn + '<feFuncB' + fn + '</feComponentTransfer>';
      last = o;
    } else if (f.type === 'blur') {
      const s = v('r') / 2 * scl, A = (v('aniso') || 0) / 100, o = out();
      h += '<feGaussianBlur in="' + last + '" stdDeviation="' + r3(s * (1 + (A > 0 ? 3 * A : .9 * A))) + ' ' + r3(s * (1 + (A < 0 ? -3 * A : -.9 * A))) + '" result="' + o + '"/>';
      last = o;
    } else if (f.type === 'invert') {
      const a = v('amt') / 100, o = out(), fn = '" type="table" tableValues="' + r3(a) + ' ' + r3(1 - a) + '"/>';
      h += '<feComponentTransfer in="' + last + '" result="' + o + '"><feFuncR' + fn + '<feFuncG' + fn + '<feFuncB' + fn + '</feComponentTransfer>';
      last = o;
    } else if (f.type === 'colorize') {
      const t = v('amt') / 100, c = FX_HX(f.c.col || '#ff8800'), Y = [.2126, .7152, .0722], M = [];
      for (let r = 0; r < 3; r++) { for (let k = 0; k < 3; k++) M.push(r3((1 - t) * (r === k ? 1 : 0) + t * c[r] * Y[k])); M.push(0, 0); }
      M.push(0, 0, 0, 1, 0);
      const o = out();
      h += '<feColorMatrix in="' + last + '" type="matrix" values="' + M.join(' ') + '" result="' + o + '"/>';
      last = o;
    } else if (f.type === 'threshold') {
      const th = v('th') / 100, sf = (v('soft') || 0) / 100, tv = [];
      for (let i = 0; i < 32; i++) tv.push(r3(fxSmooth(th - sf, th + sf, (i + .5) / 32)));
      let o = out();
      h += '<feColorMatrix in="' + last + '" type="saturate" values="0" result="' + o + '"/>';
      last = o; o = out();
      const fn = '" type="' + (sf ? 'table' : 'discrete') + '" tableValues="' + tv.join(' ') + '"/>';
      h += '<feComponentTransfer in="' + last + '" result="' + o + '"><feFuncR' + fn + '<feFuncG' + fn + '<feFuncB' + fn + '</feComponentTransfer>';
      last = o;
    } else if (f.type === 'lumakey' || f.type === 'chromakey') {
      let row;
      const k = 100 / Math.max(1, v('soft'));
      if (f.type === 'lumakey') {
        const th = v('th') / 100, s = v('inv') >= .5 ? -1 : 1;
        row = [s * k * .2126, s * k * .7152, s * k * .0722, 0, -s * k * th];
        if (s < 0) row[4] = k * th;
      } else {
        const c = FX_HX(f.c.col || '#00ff00'), m = (c[0] + c[1] + c[2]) / 3, d = c.map(x => x - m), n2 = d.reduce((a, x) => a + x * x, 0) || 1e-6, cn = d.map(x => x / n2), tol = v('tol') / 100;
        row = [-k * cn[0], -k * cn[1], -k * cn[2], 0, k * tol];
      }
      const mk = out(), o = out();
      h += '<feColorMatrix in="' + last + '" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ' + row.map(r3).join(' ') + '" result="' + mk + '"/>' +
        '<feComposite in="' + last + '" in2="' + mk + '" operator="in" result="' + o + '"/>';
      last = o;
    } else if (f.type === 'halo') {
      const bl = out(), fl = out(), cm = out(), am = out(), o = out(), col = f.c.col || '#ffffff';
      h += '<feGaussianBlur in="' + last + '" stdDeviation="' + r3(v('r') / 2 * scl) + '" result="' + bl + '"/>' +
        '<feFlood flood-color="' + col + '" result="' + fl + '"/><feComposite in="' + fl + '" in2="' + bl + '" operator="in" result="' + cm + '"/>' +
        '<feComponentTransfer in="' + cm + '" result="' + am + '"><feFuncA type="linear" slope="' + r3(v('int')) + '"/></feComponentTransfer>' +
        '<feMerge result="' + o + '"><feMergeNode in="' + am + '"/><feMergeNode in="' + last + '"/></feMerge>';
      last = o;
    } else if (f.type === 'rgbsplit') {   // v110: red one way, blue the other, green in place, screened together
      const d = fxRgbOff(f, scl), R = out(), Ro = out(), G = out(), B = out(), Bo = out(), m1 = out(), o = out();
      h += '<feColorMatrix in="' + last + '" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="' + R + '"/>' +
        '<feOffset in="' + R + '" dx="' + r3(d[0]) + '" dy="' + r3(d[1]) + '" result="' + Ro + '"/>' +
        '<feColorMatrix in="' + last + '" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="' + G + '"/>' +
        '<feColorMatrix in="' + last + '" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="' + B + '"/>' +
        '<feOffset in="' + B + '" dx="' + r3(-d[0]) + '" dy="' + r3(-d[1]) + '" result="' + Bo + '"/>' +
        '<feBlend in="' + Ro + '" in2="' + G + '" mode="screen" result="' + m1 + '"/><feBlend in="' + m1 + '" in2="' + Bo + '" mode="screen" result="' + o + '"/>';
      last = o;
    } else if (f.type === 'grain') {   // v110: fractal noise added to the image, kept inside its alpha
      const amt = v('amt') / 100, sz = Math.max(.3, v('size') * scl), colr = v('col') >= .5, nz = out(), n2 = out(), a = out(), o = out();
      h += '<feTurbulence type="fractalNoise" baseFrequency="' + r3(.9 / sz) + '" numOctaves="2" seed="' + fxGrainSeed(f) + '" result="' + nz + '"/>' +
        '<feColorMatrix in="' + nz + '" type="matrix" values="' + (colr ? '1 0 0 0 0  0 1 0 0 0  0 0 1 0 0' : '.33 .33 .33 0 0  .33 .33 .33 0 0  .33 .33 .33 0 0') + '  0 0 0 0 1" result="' + n2 + '"/>' +
        '<feComposite in="' + last + '" in2="' + n2 + '" operator="arithmetic" k1="0" k2="1" k3="' + r3(amt * 2) + '" k4="' + r3(-amt) + '" result="' + a + '"/>' +
        '<feComposite in="' + a + '" in2="' + last + '" operator="in" result="' + o + '"/>';
      last = o;
    }
    const mx = fxMix(f);
    if (mx < 1 && last !== pre) {   // v110: dry / wet
      const o = out();
      h += '<feComposite in="' + last + '" in2="' + pre + '" operator="arithmetic" k1="0" k2="' + r3(mx) + '" k3="' + r3(1 - mx) + '" k4="0" result="' + o + '"/>';
      last = o;
    }
  });
  return h;
}
/** The filter of a chain: standard filter functions where they exist (blur, hue-rotate, saturate, brightness, contrast, invert,
 *  drop-shadow), an SVG filter url() for the others. « Mix » moves the standard ones towards neutral. */
/** v106: 'url(#…)' of an SVG filter (only the FX that have no standard filter function) — general FX in `list`, at scale `scl`, defined in document `doc` ('' if none). */
function fxFilterUrl(doc, list, scl) {
  const L = list.filter(f => FXT[f.type].g === 'gen');
  if (!L.length || !doc) return '';
  const prims = fxPrims(L, scl || 1), key = prims;
  let D = fxDocs.get(doc);
  if (!D || !D.defs.isConnected) {
    let sv = doc.getElementById('fx-defs');
    if (!sv) {
      sv = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
      sv.id = 'fx-defs';
      sv.setAttribute('width', '0'); sv.setAttribute('height', '0');
      sv.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
      sv.innerHTML = '<defs></defs>';
      (doc.body || doc.documentElement).appendChild(sv);
    }
    D = { defs: sv.firstChild, map: new Map(), n: 0 };
    fxDocs.set(doc, D);
  }
  let id = D.map.get(key);
  if (!id) {
    id = 'fxf' + (++D.n);
    const fe = doc.createElementNS('http://www.w3.org/2000/svg', 'filter');
    fe.id = id;
    fe.setAttribute('x', '-60%'); fe.setAttribute('y', '-60%'); fe.setAttribute('width', '220%'); fe.setAttribute('height', '220%');
    fe.setAttribute('color-interpolation-filters', 'sRGB');
    fe.innerHTML = prims;
    D.defs.appendChild(fe);
    D.map.set(key, id);
    if (D.map.size > 96) { const k0 = D.map.keys().next().value, i0 = D.map.get(k0); D.map.delete(k0); doc.getElementById(i0)?.remove(); }
  }
  return 'url(#' + id + ')';
}
/** v106: the filter of a chain = standard filter functions (blur, hue-rotate, saturate, brightness, contrast, invert, drop-shadow)
 *  in order, with an SVG filter url() only for Niveaux, Colorisation and Seuil. */
function fxFilter(doc, list, scl, noUrl) {
  const L = list.filter(f => FXT[f.type].g === 'gen' && !(noUrl && FX_PIX[f.type]));
  if (!L.length || !doc) return '';
  scl = scl || 1;
  const parts = [], f2 = v => Math.round(v * 100) / 100;
  L.forEach(f => {
    const v = k => fxV(f, k), m = fxMix(f);
    if (f.type === 'blur') {
      if (!v('aniso') || noUrl) parts.push('blur(' + f2(v('r') / 2 * scl * m) + 'px)');
      else { const u = fxFilterUrl(doc, [f], scl); if (u) parts.push(u); }
    }
    else if (f.type === 'hsl') { parts.push('hue-rotate(' + f2(v('hue') * m) + 'deg)', 'saturate(' + f2(100 + (v('sat') - 100) * m) + '%)'); if (v('lum')) parts.push('brightness(' + f2(100 + v('lum') * m) + '%)'); }
    else if (f.type === 'bc') { const c = v('con') * m; parts.push('brightness(' + f2(100 + v('bri') * m) + '%)', 'contrast(' + f2(100 + (c > 0 ? c * 3 : c)) + '%)'); }
    else if (f.type === 'invert') parts.push('invert(' + f2(v('amt') * m) + '%)');
    else if (f.type === 'halo') {
      const r = f2(v('r') / 2 * scl), it = v('int') * m, col = FX_HX(f.c.col).map(x => Math.round(x * 255)), n = Math.max(1, Math.min(3, Math.ceil(it)));
      if (it > 0) for (let j = 0; j < n; j++) parts.push('drop-shadow(0 0 ' + r + 'px rgba(' + col.join(',') + ',' + f2(Math.min(1, it / n)) + '))');
    } else { const u = fxFilterUrl(doc, [f], scl); if (u) parts.push(u); }
  });
  return parts.join(' ');
}
/* v108 — FX in canvases, every browser. Some browsers apply the standard filter functions to a canvas but not an SVG filter
   (url) — Firefox in some setups. A test at start-up checks it; when the SVG filter is not applied, the FX that need one
   (Niveaux, Colorisation, Seuil, Luma key, Chroma key) are computed in software on the pixels: for a sign, in a small canvas
   around it; for a plane / master, on the plane's layer. The board's live signs keep CSS filters (they work everywhere). */
var FX_URL_OK = true;
const FX_PIX = { levels: 1, colorize: 1, threshold: 1, lumakey: 1, chromakey: 1, rgbsplit: 1, grain: 1 };
function fxUrlTest() {
  try {
    const c = document.createElement('canvas');
    c.width = c.height = 4;
    c.style.cssText = 'position:fixed;left:-20px;top:-20px;width:4px;height:4px;pointer-events:none';
    document.body.appendChild(c);
    const url = fxFilterUrl(document, [{ type: 'colorize', on: true, p: { amt: 100 }, c: { col: '#00ff00' }, mod: {} }], 1), x = c.getContext('2d');
    x.filter = url;
    x.fillStyle = '#ffffff';   // white -> green through the colorize filter
    x.fillRect(0, 0, 4, 4);
    const d = x.getImageData(1, 1, 1, 1).data;
    c.remove();
    return d[1] > 150 && d[0] < 100;
  } catch (e) { return false; }
}
setTimeout(() => { FX_URL_OK = !FX_CANVAS_FILTER ? false : fxUrlTest(); if (!FX_URL_OK) console.info('UST Player : filtres SVG non appliqués aux canvas par ce navigateur — calcul logiciel'); }, 300);
/** Software version of the SVG-filter FX, on ImageData (straight alpha, values 0..255). */
function fxPixApply(img, list) {
  const d = img.data, n = d.length, W = img.width, H = img.height;
  list.forEach(f => {
    if (!FX_PIX[f.type]) return;
    const v = k => fxV(f, k), mx = fxMix(f), pre = mx < 1 ? new Uint8ClampedArray(d) : null;
    if (f.type === 'levels') {
      const inb = v('inb'), inw = Math.max(inb + .01, v('inw')), gm = v('gam'), ob = v('outb'), ow = v('outw');
      const tab = gc => { const L = new Uint8ClampedArray(256); for (let i = 0; i < 256; i++) { let y = Math.max(0, Math.min(1, (i / 255 - inb) / (inw - inb))); y = Math.pow(y, 1 / (gm * gc)); L[i] = Math.round((ob + y * (ow - ob)) * 255); } return L; };
      const LR = tab(v('gR')), LG = tab(v('gG')), LB = tab(v('gB'));
      for (let i = 0; i < n; i += 4) { d[i] = LR[d[i]]; d[i + 1] = LG[d[i + 1]]; d[i + 2] = LB[d[i + 2]]; }
    } else if (f.type === 'colorize') {
      const t = v('amt') / 100, c = FX_HX(f.c.col || '#ff8800');
      for (let i = 0; i < n; i += 4) { const Y = .2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2]; d[i] = (1 - t) * d[i] + t * c[0] * Y; d[i + 1] = (1 - t) * d[i + 1] + t * c[1] * Y; d[i + 2] = (1 - t) * d[i + 2] + t * c[2] * Y; }
    } else if (f.type === 'threshold') {
      const th = v('th') / 100, sf = (v('soft') || 0) / 100, L = new Uint8ClampedArray(256);
      for (let i = 0; i < 256; i++) L[i] = Math.round(fxSmooth(th - sf, th + sf, i / 255) * 255);
      for (let i = 0; i < n; i += 4) { const g = L[Math.round((d[i] + d[i + 1] + d[i + 2]) / 3)]; d[i] = d[i + 1] = d[i + 2] = g; }
    } else if (f.type === 'lumakey') {
      const k = 100 / Math.max(1, v('soft')), th = v('th') / 100, inv = v('inv') >= .5;
      for (let i = 0; i < n; i += 4) { const Y = (.2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2]) / 255; const m = Math.max(0, Math.min(1, inv ? k * (th - Y) : k * (Y - th))); d[i + 3] *= m; }
    } else if (f.type === 'chromakey') {
      const k = 100 / Math.max(1, v('soft')), tol = v('tol') / 100, c = FX_HX(f.c.col || '#00ff00'), m0 = (c[0] + c[1] + c[2]) / 3, dd = c.map(x => x - m0), n2 = dd.reduce((s, x) => s + x * x, 0) || 1e-6, cn = dd.map(x => x / n2 / 255);
      for (let i = 0; i < n; i += 4) { const key = cn[0] * d[i] + cn[1] * d[i + 1] + cn[2] * d[i + 2]; d[i + 3] *= Math.max(0, Math.min(1, k * (tol - key))); }
    } else if (f.type === 'rgbsplit') {
      const o = fxRgbOff(f, 1), dx = Math.round(o[0]), dy = Math.round(o[1]), s = new Uint8ClampedArray(d);
      const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? -1 : (y * W + x) * 4;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4, ir = at(x - dx, y - dy), ib = at(x + dx, y + dy);
        const ar = ir < 0 ? 0 : s[ir + 3] / 255, ag = s[i + 3] / 255, ab = ib < 0 ? 0 : s[ib + 3] / 255;
        const A = 1 - (1 - ar) * (1 - ag) * (1 - ab);
        if (A <= 0) { d[i + 3] = 0; continue; }
        d[i] = (ir < 0 ? 0 : s[ir] * ar) / A; d[i + 1] = s[i + 1] * ag / A; d[i + 2] = (ib < 0 ? 0 : s[ib + 2] * ab) / A; d[i + 3] = A * 255;
      }
    } else if (f.type === 'grain') {
      const amt = v('amt') / 100 * 255, sz = Math.max(1, Math.round(v('size'))), seed = fxGrainSeed(f) + 1, colr = v('col') >= .5;
      const hs = (x, y, s) => { const q = Math.sin(x * 12.9898 + y * 78.233 + s * 37.719) * 43758.5453; return q - Math.floor(q) - .5; };
      for (let y = 0; y < H; y++) { const by = Math.floor(y / sz); for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        if (!d[i + 3]) continue;
        const bx = Math.floor(x / sz), g = hs(bx, by, seed) * amt;
        if (colr) { d[i] += g; d[i + 1] += hs(bx, by, seed + 7) * amt; d[i + 2] += hs(bx, by, seed + 13) * amt; }
        else { d[i] += g; d[i + 1] += g; d[i + 2] += g; }
      } }
    }
    if (pre) for (let i = 0; i < n; i++) d[i] = pre[i] + (d[i] - pre[i]) * mx;
  });
  return img;
}
const fxPixC = new WeakMap();
function fxPixCanvas(doc, S, slot) {
  let m = fxPixC.get(doc);
  if (!m) { m = {}; fxPixC.set(doc, m); }
  let c = m[slot];
  if (!c) { c = m[slot] = doc.createElement('canvas'); }
  if (c.width < S || c.height < S) { c.width = Math.max(c.width, S); c.height = Math.max(c.height, S); }
  return c;
}
/** Draws one item: core(c2) draws it centred at (0,0) of c2, already rotated. FX of the item (sign / point), developed FX
 *  (item + plane + master). SVG-filter FX in software when the browser does not apply them to canvases. */
function fxItemDraw(ctx, a, P, scl, cx, cy, rot, alpha, comp, half, core) {
  const svF = mFx, doc = ctx.canvas.ownerDocument || document;
  mFx = fxItemG(a, P);
  try {
    const chain = fxItemChain(a), pix = !FX_URL_OK && chain.some(f => FX_PIX[f.type]);
    if (!pix) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.globalCompositeOperation = comp;
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      if (FX_CANVAS_FILTER) { const fl = fxFilter(doc, chain, scl, !FX_URL_OK); if (fl) ctx.filter = fl; }
      try { core(ctx); } finally { ctx.restore(); }
      return;
    }
    const H = Math.min(1500, Math.ceil(half + 8)), S = 2 * H, t = fxPixCanvas(doc, S, 'item'), x = t.getContext('2d', { willReadFrequently: true });
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.filter = 'none';
    x.clearRect(0, 0, S, S);
    x.save();
    x.translate(H, H);
    x.rotate(rot);
    if (FX_CANVAS_FILTER) { const fl = fxFilter(doc, chain, scl, true); if (fl) x.filter = fl; }
    try { core(x); } finally { x.restore(); }
    x.putImageData(fxPixApply(x.getImageData(0, 0, S, S), chain), 0, 0);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.globalCompositeOperation = comp;
    ctx.drawImage(t, 0, 0, S, S, cx - H, cy - H, S, S);
    ctx.restore();
  } finally { mFx = svF; }
}

const FX_CANVAS_FILTER = (() => { try { const c = document.createElement('canvas').getContext('2d'); return 'filter' in c; } catch (e) { return false; } })();
/* ---- output: hooks used by plLiveDraw / plStateDraw / scenePaint ---- */
/** Before drawing item a (plane P) into ctx at scale scl: canvas filter and developed FX. Returns the previous mFx (to restore). */
function fxItemBegin(ctx, a, P, scl) {
  const sv = mFx;
  mFx = fxItemG(a, P);
  if (FX_CANVAS_FILTER) { const fl = fxFilter(ctx.canvas.ownerDocument || document, fxItemChain(a), scl); if (fl) ctx.filter = fl; }
  return sv;
}
function fxPlaneList(P) { return fxList(P && P.fx); }
function fxNeedsOff(list) { return list.some(f => FXT[f.type].g === 'gen' || FXT[f.type].g === 'comp'); }
/* ---- composition FX (plane / master layer, outputs) ---- */
const fxCompS = new WeakMap();
function fxCompState(doc, key, outId) {
  let m = fxCompS.get(doc);
  if (!m) { m = new Map(); fxCompS.set(doc, m); }
  let k = m.get(key);
  if (!k) { k = new Map(); m.set(key, k); }
  let st = k.get(outId);
  if (!st) { st = { doc, c: {} }; k.set(outId, st); }
  return st;
}
function fxScr(st, name, w, h) {
  let c = st.c[name];
  if (!c) c = st.c[name] = st.doc.createElement('canvas');
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  return c;
}
const fxBeatSec = () => 60 / Math.max(1, typeof bpm === 'number' ? bpm : 120);
const FX_COMP = {
  trails(src, f, st, W, H, scl) {   // persistence + video feedback
    const t = fxScr(st, 'tr' + f.id, W, H), x = t.getContext('2d'), v = k => fxV(f, k);
    const zm = v('zoom') / 100, rot = v('rot') * Math.PI / 180, dx = v('dx') * scl, dy = v('dy') * scl, hue = v('hue');
    x.setTransform(1, 0, 0, 1, 0, 0);
    if (zm || rot || dx || dy || hue) {
      const tmp = fxScr(st, 'trt' + f.id, W, H), y = tmp.getContext('2d');
      y.setTransform(1, 0, 0, 1, 0, 0); y.clearRect(0, 0, W, H); y.drawImage(t, 0, 0);
      x.clearRect(0, 0, W, H);
      x.save(); x.translate(W / 2 + dx, H / 2 + dy); x.rotate(rot); x.scale(1 + zm, 1 + zm); x.translate(-W / 2, -H / 2);
      if (hue && FX_CANVAS_FILTER) x.filter = 'hue-rotate(' + hue + 'deg)';
      x.drawImage(tmp, 0, 0); x.restore();
    }
    x.save(); x.globalCompositeOperation = 'destination-out'; x.fillStyle = 'rgba(0,0,0,' + (1 - v('decay') / 100).toFixed(3) + ')'; x.fillRect(0, 0, W, H);
    x.globalCompositeOperation = v('add') >= .5 ? 'lighter' : 'source-over'; x.drawImage(src, 0, 0); x.restore();
    return t;
  },
  delay(src, f, st, W, H, scl) {   // echoes of the layer, n copies spaced by a delay in beats
    const v = k => fxV(f, k), N = Math.round(v('n')), dl = Math.max(.01, v('t') * fxBeatSec()), tot = N * dl, now = typeof gT === 'number' ? gT : 0;
    const D = st['dl' + f.id] || (st['dl' + f.id] = { fr: [], pool: [], last: -1e9 });
    const hw = Math.max(1, Math.ceil(W / 2)), hh = Math.max(1, Math.ceil(H / 2)), CAP = 32, step = Math.max(1 / 60, tot / CAP);
    if (now < D.last || (D.fr.length && (D.fr[0].c.width !== hw || D.fr[0].c.height !== hh))) { D.fr.forEach(e => D.pool.push(e.c)); D.fr = []; D.last = -1e9; }
    if (now - D.last >= step - 1e-6) {
      while (D.fr.length && (D.fr.length >= CAP || now - D.fr[0].t > tot + step)) D.pool.push(D.fr.shift().c);
      let c = D.pool.pop();
      if (!c) c = st.doc.createElement('canvas');
      if (c.width !== hw || c.height !== hh) { c.width = hw; c.height = hh; }
      const y = c.getContext('2d'); y.setTransform(1, 0, 0, 1, 0, 0); y.clearRect(0, 0, hw, hh); y.drawImage(src, 0, 0, W, H, 0, 0, hw, hh);
      D.fr.push({ t: now, c }); D.last = now;
    }
    const o = fxScr(st, 'dlo' + f.id, W, H), x = o.getContext('2d'), op = v('op') / 100, add = v('add') >= .5, sc = v('scl') / 100;
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H);
    for (let k = N; k >= 1; k--) {
      const tg = now - k * dl;
      let e = null;
      for (let i = D.fr.length - 1; i >= 0; i--) if (D.fr[i].t <= tg + 1e-6) { e = D.fr[i]; break; }
      if (!e) continue;
      x.save();
      x.globalAlpha = Math.pow(op, k);
      x.globalCompositeOperation = add ? 'lighter' : 'source-over';
      const s = Math.pow(sc, k);
      x.translate(W / 2 + k * v('dx') * scl, H / 2 + k * v('dy') * scl); x.scale(s, s); x.translate(-W / 2, -H / 2);
      if (v('hue') && FX_CANVAS_FILTER) x.filter = 'hue-rotate(' + (k * v('hue')) + 'deg)';
      x.drawImage(e.c, 0, 0, hw, hh, 0, 0, W, H);
      x.restore();
    }
    x.globalAlpha = 1; x.globalCompositeOperation = add ? 'lighter' : 'source-over'; x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-over';
    return o;
  },
  mosaic(src, f, st, W, H, scl) {
    const s = Math.max(1, fxV(f, 'size') * scl), w = Math.max(1, Math.ceil(W / s)), h = Math.max(1, Math.ceil(H / s));
    const sm = fxScr(st, 'mzs' + f.id, w, h), a = sm.getContext('2d');
    a.setTransform(1, 0, 0, 1, 0, 0); a.clearRect(0, 0, w, h); a.imageSmoothingEnabled = true; a.drawImage(src, 0, 0, W, H, 0, 0, w, h);
    const o = fxScr(st, 'mzo' + f.id, W, H), x = o.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H); x.imageSmoothingEnabled = false; x.drawImage(sm, 0, 0, w, h, 0, 0, w * s, h * s); x.imageSmoothingEnabled = true;
    return o;
  },
  mirror(src, f, st, W, H) {
    const md = Math.round(fxV(f, 'mode')), o = fxScr(st, 'mr' + f.id, W, H), x = o.getContext('2d'), w2 = W / 2, h2 = H / 2;
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H);
    const half = (sx, sy, sw, sh, dx, dy, fx, fy) => { x.save(); x.translate(dx + (fx < 0 ? sw : 0), dy + (fy < 0 ? sh : 0)); x.scale(fx, fy); x.drawImage(src, sx, sy, sw, sh, 0, 0, sw, sh); x.restore(); };
    if (md === 0) { half(0, 0, w2, H, 0, 0, 1, 1); half(0, 0, w2, H, w2, 0, -1, 1); }
    else if (md === 1) { half(w2, 0, w2, H, w2, 0, 1, 1); half(w2, 0, w2, H, 0, 0, -1, 1); }
    else if (md === 2) { half(0, 0, W, h2, 0, 0, 1, 1); half(0, 0, W, h2, 0, h2, 1, -1); }
    else if (md === 3) { half(0, h2, W, h2, 0, h2, 1, 1); half(0, h2, W, h2, 0, 0, 1, -1); }
    else { half(0, 0, w2, h2, 0, 0, 1, 1); half(0, 0, w2, h2, w2, 0, -1, 1); half(0, 0, w2, h2, 0, h2, 1, -1); half(0, 0, w2, h2, w2, h2, -1, -1); }
    return o;
  },
  strobe(src, f, st, W, H) {   // on / off (or fade) synced to the beat
    const v = k => fxV(f, k), ph = ((((typeof gBeat === 'number' ? gBeat : 0) / Math.max(.03, v('rate'))) % 1) + 1) % 1, du = v('duty') / 100;
    const a = ph < du ? 1 : (v('shape') >= .5 ? Math.max(0, 1 - (ph - du) / Math.max(.01, 1 - du)) : 0);   // Fondu: flash, then fades out
    if (a >= .999) return src;
    const o = fxScr(st, 'sb' + f.id, W, H), x = o.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H);
    if (a > .001) { x.globalAlpha = a; x.drawImage(src, 0, 0); x.globalAlpha = 1; }
    return o;
  }
};
/** The plane / master composite: the composition FX in chain order (each one draws into its own canvas), then the
 *  general FX — software for the SVG-filter ones when the browser does not apply SVG filters to canvases — returned as a filter. */
function fxComposite(off, list, key, scl, outId) {
  const doc = off.ownerDocument || document, W = off.width, H = off.height, st = fxCompState(doc, key, outId || '');
  let src = off;
  list.forEach(f => { const fn = FXT[f.type].g === 'comp' && FX_COMP[f.type]; if (fn) { try { src = fn(src, f, st, W, H, scl || 1) || src; } catch (e) {} } });
  if (!FX_URL_OK && list.some(f => FX_PIX[f.type])) {
    const ps = window.PERF_READY ? perfPixScale() : 1, pw = Math.max(1, Math.round(src.width * ps)), ph = Math.max(1, Math.round(src.height * ps));   // v126: pixels in software at a reduced size
    const t2 = fxPixCanvas(doc, Math.max(src.width, src.height), 'comp'), x2 = t2.getContext('2d', { willReadFrequently: true });
    x2.setTransform(1, 0, 0, 1, 0, 0); x2.clearRect(0, 0, t2.width, t2.height); x2.drawImage(src, 0, 0, pw, ph);
    x2.putImageData(fxPixApply(x2.getImageData(0, 0, pw, ph), list), 0, 0);
    const c3 = fxPixCanvas(doc, 1, 'comp' + src.width + 'x' + src.height);
    if (c3.width !== src.width || c3.height !== src.height) { c3.width = src.width; c3.height = src.height; }
    const x3 = c3.getContext('2d'); x3.clearRect(0, 0, c3.width, c3.height); x3.drawImage(t2, 0, 0, pw, ph, 0, 0, src.width, src.height);
    src = c3;
  }
  return { src, filter: FX_CANVAS_FILTER ? fxFilter(doc, list, scl, !FX_URL_OK) : '' };
}
/* ---- board: CSS filters on item canvases (or their SVG copies) and plane layers ---- */
let fxBoardK = '';
function fxBoardTick(force) {
  const oa = getOA();
  if (!oa || !PL) return;
  const P = PL.list[PL.cur], pm = fxList(P.fx).concat(fxList(FXM));
  const k = FX_VER + '|' + FX_BUILD + '|' + PL.cur + '|' + (fxModulated() ? Math.round(gT * 25) : '');
  if (!force && k === fxBoardK) return;
  fxBoardK = k;
  fxMasterG = null;
  mFx = Object.assign(mFx, fxDev(fxList(FXM)));   // the master developed FX for the parts that read mFx (USTc…)
  oa.querySelectorAll('.ust-canvas').forEach(c => {
    const a = asgn[c.dataset.i];
    if (!a) return;
    const fl = fxFilter(document, fxItemChain(a).concat(pm), 1);
    const u = (a.type === 'proc' || !a.type) && uL.find(x => x.id === a.id);
    if ((u && u.gen) || a.type === 'ustc') c._fxCss = fl;  // v105: USTc individuals draw in SVG too
    else if (c.style.filter !== fl && c.style.filter !== 'opacity(0)') c.style.filter = fl;
  });
  if (typeof ucWsvg !== 'undefined' && ucWsvg && ucWsvg.isConnected) {  // v106: the ecosystem's resources layer (live board)
    const fl = fxFilter(document, fxList(P.fx).concat(fxList(FXM)), 1);
    if (ucWsvg.style.filter !== fl) ucWsvg.style.filter = fl;
    ucWsvg.style.opacity = String(P.vis ? P.opa / 100 : 0);
    ucWsvg.style.mixBlendMode = P.blend && P.blend !== 'normal' ? blCss(P.blend) : '';
  }
  oa.querySelectorAll('canvas.pl-layer').forEach(c => {
    const fl = fxFilter(document, fxList(c._pl && c._pl.fx).concat(fxList(FXM)), 1);
    if (c.style.filter !== fl) c.style.filter = fl;
  });
}
/* ---- migration of the old master FX sliders ---- */
function fxMigrateMaster() {
  if (FXM.length) return;
  const m = mFx || {};
  if ((m.vib || 0) > 0) { const f = fxNew('tremble'); f.p.amp = m.vib; FXM.push(f.id); }
  if ((m.deform || 0) > 0) { const f = fxNew('deform'); f.p.amt = m.deform; FXM.push(f.id); }
  if ((m.particles || 0) > 0) { const f = fxNew('particles'); f.p.dens = m.particles; f.p.size = m.pSize || 1.5; f.p.spread = m.pSpread || 1; f.c.col = m.pColor || '#ffffff'; FXM.push(f.id); }
}
/* ---- UI ---- */
function fxTarget() {
  if (FX_LV === 'master') return { ids: FXM, set: v => { FXM = v; }, label: 'Master (toute la sortie)' };
  if (FX_LV === 'plane') { const P = PL.list[PL.cur]; return { ids: P.fx || [], set: v => { P.fx = v; }, label: 'Plan « ' + P.name + ' »' }; }
  const T = (mSel.size ? [...mSel] : (sPT !== null ? [sPT] : [])).filter(i => asgn[i]);
  if (FX_LV === 'point') {
    if (!T.length) return { none: 'Sélectionnez un point occupé' };
    return { ids: asgn[T[0]].fx || [], set: v => { T.forEach(i => { asgn[i].fx = v.slice(); }); }, label: T.length > 1 ? T.length + ' points' : 'Point ' + (T[0] + 1) + ' — ' + (asgn[T[0]].name || '') };
  }
  let u = T.length ? fxItemOf(asgn[T[0]]) : null;
  if (!u && catSel) u = catFind(catSel.type, catSel.id);
  if (!u) return { none: 'Sélectionnez un point occupé ou un signe du catalogue' };
  return { ids: u.fx || [], set: v => { u.fx = v; }, label: 'Signe « ' + u.name + ' » (partout où il est posé)' };
}
function fxUses(id) {
  let n = FXM.filter(x => x === id).length;
  PL.list.forEach(p => { n += (p.fx || []).filter(x => x === id).length; const A = p === PL.list[PL.cur] ? asgn : (p.st && p.st.asgn) || {}; for (const k in A) if (A[k] && A[k].fx) n += A[k].fx.filter(x => x === id).length; });
  uL.concat(uaL, uiL).forEach(u => { if (u.fx) n += u.fx.filter(x => x === id).length; });
  return n;
}
function fxChanged(light) {
  FX_VER++;
  fxMasterG = null;
  if (!light) fxUI();
  fxBoardTick(true);
}
function fxParamRow(f, k) {
  const d = FXT[f.type].p[k], m = (f.mod && f.mod[k]) || null, ops = projOps || [], val = f.p[k] == null ? d[0] : f.p[k];
  const ctl = d[5]   // v110: a list of labels = a menu
    ? '<select class="fx-enum" data-fxp="' + k + '">' + d[5].map((lb, j) => '<option value="' + (d[1] + j * d[3]) + '"' + (Math.round((+val - d[1]) / d[3]) === j ? ' selected' : '') + '>' + lb + '</option>').join('') + '</select>'
    : '<input type="range" min="' + d[1] + '" max="' + d[2] + '" step="' + d[3] + '" value="' + val + '" data-fxp="' + k + '"><span class="ev" data-fxv="' + k + '">' + (+val).toFixed(d[3] < 1 ? 2 : 0) + '</span>';
  return '<div class="fx-pr"><span class="sl" title="' + d[4] + '">' + d[4] + '</span>' + ctl +
    (d[5] ? '' : '<select class="fx-op' + (m && m.op ? ' on' : '') + '" data-fxop="' + k + '" title="Opérateur (LFO, ADSR…) de la banque du projet qui fait varier ce réglage"><option value="">◇</option>' + ops.map(o => '<option value="' + o.id + '"' + (m && m.op === o.id ? ' selected' : '') + '>◇ ' + String(o.nom || o.type).replace(/[<&]/g, '') + '</option>').join('') + '</select>' +
    (m && m.op ? '<input type="range" class="fx-amt" min="0" max="1" step=".01" value="' + (m.amt == null ? .5 : m.amt) + '" data-fxamt="' + k + '" title="Profondeur de la modulation">' : '')) + '</div>';
}
function fxCard(f, i, n) {
  const T = FXT[f.type], u = fxUses(f.id), open = FX_VIEW === 'liste' || FX_SEL === f.id;
  let h = '<div class="fx-card' + (f.on ? '' : ' off') + (FX_SEL === f.id ? ' sel' : '') + '" data-fx="' + f.id + '" data-i="' + i + '"><div class="fx-h"><span class="fx-grip" title="Glisser pour changer l\'ordre dans la chaîne (ou sur un onglet de niveau pour l\'y envoyer)">⠿</span><span class="fx-on" data-fxa="on" title="Activer / bypass">' + (f.on ? '●' : '○') + '</span>' +
    '<input class="fx-nm" value="' + String(f.name).replace(/"/g, '&quot;') + '" data-fxa="nm"><span class="fx-ty">' + T.l + '</span>' + (u > 1 ? '<span class="fx-sh" title="Utilisé à ' + u + ' endroits (une seule instance : un réglage agit partout)">×' + u + '</span>' : '') +
    '<span class="fx-b" data-fxa="mv" title="Déplacer vers un autre niveau (Master, Plan, Point, USTp) — ou glisser la carte sur un onglet de niveau">⇄</span><span class="fx-b" data-fxa="dup" title="Copie indépendante ici">⧉</span><span class="fx-b" data-fxa="up" title="Avant">▲</span><span class="fx-b" data-fxa="down" title="Après">▼</span><span class="fx-b fx-x" data-fxa="rm" title="Retirer de cette chaîne (reste dans la banque)">×</span></div>';
  if (open) {
    h += '<div class="fx-body">';
    for (const k in T.p) h += fxParamRow(f, k);
    for (const k in (T.c || {})) h += '<div class="fx-pr"><span class="sl">' + (k === 'col2' ? 'Couleur 2' : 'Couleur') + '</span><input type="color" value="' + (f.c[k] || '#ffffff') + '" data-fxc="' + k + '"></div>';
    if (T.g === 'comp') h += '<div class="rp-who">Composition : agit sur un plan ou le master, visible dans les sorties (fenêtre de sortie, snapshot) et sur le board avec « FX board ».</div>';
    if (T.g === 'gen' && !FX_CANVAS_FILTER) h += '<div class="rp-who">Ce navigateur ne sait pas filtrer les canvas : visible sur le board seulement.</div>';
    h += '</div>';
  }
  return h + '</div>';
}
function fxNodes(list) {
  let h = '<div class="fx-nodes"><div class="fx-flow"><span class="fx-nd io">Source</span>';
  list.forEach((f, i) => { h += '<span class="fx-wire" data-w="' + i + '" title="Lien — Maj + glisser un nœud ici : l\'insérer · clic droit : menu"></span><span class="fx-nd' + (f.on ? '' : ' off') + (FX_SEL === f.id ? ' sel' : '') + '" data-nd="' + f.id + '" data-i="' + i + '" title="Clic : réglages · glisser : changer l\'ordre · Maj + glisser sur un lien : l\'y insérer · double-clic : bypass">' + String(f.name).replace(/[<&]/g, '') + '<small>' + FXT[f.type].l + '</small></span>'; });
  h += '<span class="fx-wire" data-w="' + list.length + '" title="Lien — Maj + glisser un nœud ici : l\'insérer · clic droit : menu"></span><span class="fx-nd io">' + (FX_LV === 'master' ? 'Sortie' : FX_LV === 'plane' ? '→ master' : '→ plan') + '</span></div>';
  const free = FXB.filter(f => !list.includes(f));
  if (free.length) h += '<div class="fx-bank"><span class="fx-bk-t">Banque — glisser dans la chaîne :</span>' + free.map(f => '<span class="fx-nd bank" data-bk="' + f.id + '">' + String(f.name).replace(/[<&]/g, '') + '<small>' + FXT[f.type].l + ' · ×' + fxUses(f.id) + '</small></span>').join('') + '</div>';
  return h + '</div>';
}
function fxUI() {
  const box = document.getElementById('fx-chain');
  if (!box) return;
  document.querySelectorAll('[data-fxlv]').forEach(b => b.classList.toggle('on', b.dataset.fxlv === FX_LV));
  document.querySelectorAll('[data-fxview]').forEach(b => b.classList.toggle('on', b.dataset.fxview === FX_VIEW));
  const T = fxTarget(), who = document.getElementById('fx-who'), add = document.getElementById('fx-add');
  if (T.none) { box.innerHTML = '<div class="rp-who">' + T.none + '</div>'; who.textContent = ''; add.disabled = true; return; }
  add.disabled = false;
  who.textContent = T.label;
  const list = T.ids.map(fxById).filter(Boolean);
  let h = FX_VIEW === 'noeuds' ? fxNodes(list) : '';
  if (FX_VIEW === 'liste') h += list.length ? list.map((f, i) => fxCard(f, i, list.length)).join('') : '<div class="rp-who">Chaîne vide — « + FX » pour ajouter un effet, ou en reprendre un de la banque.</div>';
  else { const s = list.find(f => f.id === FX_SEL); if (s) h += fxCard(s, list.indexOf(s), list.length); }
  box.innerHTML = h;
  // + FX menu: types and bank
  add.innerHTML = '<option value="">+ FX…</option>' + Object.keys(FXG).map(g => '<optgroup label="' + FXG[g] + '">' + Object.keys(FXT).filter(t => FXT[t].g === g).map(t => '<option value="new:' + t + '">' + FXT[t].l + '</option>').join('') + '</optgroup>').join('') +
    (FXB.length ? '<optgroup label="Banque (réutiliser la même instance)">' + FXB.map(f => '<option value="bk:' + f.id + '">' + String(f.name).replace(/[<&]/g, '') + ' — ' + FXT[f.type].l + ' (×' + fxUses(f.id) + ')</option>').join('') + '</optgroup>' : '');
  add.value = '';
}
function fxSetChain(fn) {
  const T = fxTarget();
  if (T.none) return;
  const ids = T.ids.slice();
  fn(ids);
  T.set(ids);
  fxChanged();
}
document.getElementById('fx-add').addEventListener('change', function() {
  const v = this.value;
  if (!v) return;
  fxSetChain(ids => {
    if (v.startsWith('new:')) { const f = fxNew(v.slice(4)); fxInsAt(ids, f.id); FX_SEL = f.id; }
    else { const id = v.slice(3); fxInsAt(ids, id); FX_SEL = id; }
  });
});
document.querySelectorAll('[data-fxlv]').forEach(b => b.addEventListener('click', () => { FX_LV = b.dataset.fxlv; fxUI(); }));
document.querySelectorAll('[data-fxview]').forEach(b => b.addEventListener('click', () => { FX_VIEW = b.dataset.fxview; fxUI(); }));
const fxBox = document.getElementById('fx-chain');
fxBox.addEventListener('click', e => {
  const nd = e.target.closest('[data-nd]');
  if (nd && !fxBox._drag) { FX_SEL = FX_SEL === nd.dataset.nd ? null : nd.dataset.nd; fxUI(); return; }
  const b = e.target.closest('[data-fxa]'), card = e.target.closest('.fx-card');
  if (!b || !card) { if (card && !e.target.closest('input,select')) { FX_SEL = card.dataset.fx; } return; }
  const f = fxById(card.dataset.fx), i = +card.dataset.i, a = b.dataset.fxa;
  if (a === 'on') { f.on = !f.on; fxChanged(); }
  else if (a === 'rm') fxSetChain(ids => ids.splice(i, 1));
  else if (a === 'up' && i > 0) fxSetChain(ids => { [ids[i - 1], ids[i]] = [ids[i], ids[i - 1]]; });
  else if (a === 'down') fxSetChain(ids => { if (i < ids.length - 1) [ids[i + 1], ids[i]] = [ids[i], ids[i + 1]]; });
  else if (a === 'dup') fxSetChain(ids => { const c = JSON.parse(JSON.stringify(f)); c.id = 'fx' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); c.name = f.name + ' (copie)'; FXB.push(c); ids[i] = c.id; FX_SEL = c.id; });
});
fxBox.addEventListener('dblclick', e => {
  const nd = e.target.closest('[data-nd]');
  if (nd) { const f = fxById(nd.dataset.nd); if (f) { f.on = !f.on; fxChanged(); } }
});
fxBox.addEventListener('input', e => {
  const card = e.target.closest('.fx-card');
  if (!card) return;
  const f = fxById(card.dataset.fx), t = e.target;
  if (t.dataset.fxp) { f.p[t.dataset.fxp] = +t.value; const ev = card.querySelector('[data-fxv="' + t.dataset.fxp + '"]'); if (ev) ev.textContent = (+t.value).toFixed(+t.step < 1 ? 2 : 0); fxChanged(true); }
  else if (t.dataset.fxc) { f.c[t.dataset.fxc] = t.value; fxChanged(true); }
  else if (t.dataset.fxamt) { f.mod[t.dataset.fxamt].amt = +t.value; fxChanged(true); }
  else if (t.dataset.fxa === 'nm') { f.name = t.value; FX_VER++; }
});
fxBox.addEventListener('change', e => {
  const card = e.target.closest('.fx-card');
  if (!card) return;
  const f = fxById(card.dataset.fx), t = e.target;
  if (t.dataset.fxop != null) { f.mod = f.mod || {}; if (t.value) f.mod[t.dataset.fxop] = { op: t.value, amt: (f.mod[t.dataset.fxop] && f.mod[t.dataset.fxop].amt) || .5 }; else delete f.mod[t.dataset.fxop]; fxChanged(); }
  else if (t.dataset.fxa === 'nm') fxUI();
});
// nodes: drag to reorder, drag from the bank into the chain
fxBox.addEventListener('pointerdown', e => {
  const nd = e.target.closest('[data-nd],[data-bk]');
  if (!nd || e.button !== 0) return;
  const D = { el: nd, x0: e.clientX, y0: e.clientY, moved: false, id: nd.dataset.nd || nd.dataset.bk, bank: !!nd.dataset.bk };
  const mv = ev => {
    const dx = ev.clientX - D.x0, dy = ev.clientY - D.y0;
    if (!D.moved && Math.hypot(dx, dy) < 5) return;
    D.moved = true; fxBox._drag = true;
    nd.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; nd.style.zIndex = 9; nd.style.opacity = .85;
    const w = ev.shiftKey ? fxWireAt(ev.clientX, ev.clientY) : null;   // v116
    fxBox.querySelectorAll('.fx-wire.hot').forEach(x => { if (x !== w) x.classList.remove('hot'); });
    if (w) w.classList.add('hot');
  };
  const up = ev => {
    document.removeEventListener('pointermove', mv);
    document.removeEventListener('pointerup', up);
    setTimeout(() => { fxBox._drag = false; }, 0);
    if (!D.moved) return;
    if (typeof fxTabAt === 'function' && fxTabAt(ev.clientX, ev.clientY)) { nd.style.transform = ''; return; }  // v104: dropped on a level tab (handled there)
    const flow = fxBox.querySelector('.fx-flow'), nodes = [...flow.querySelectorAll('[data-nd]')].filter(x => x !== nd);
    let j = nodes.length;
    for (let k = 0; k < nodes.length; k++) { const r = nodes[k].getBoundingClientRect(); if (ev.clientX < r.left + r.width / 2) { j = k; break; } }
    const fr = flow.getBoundingClientRect();
    let inFlow = ev.clientY >= fr.top - 30 && ev.clientY <= fr.bottom + 30;
    fxBox.querySelectorAll('.fx-wire.hot').forEach(x => x.classList.remove('hot'));
    const wire = ev.shiftKey ? fxWireAt(ev.clientX, ev.clientY) : null;   // v116: Shift + drop on a link = insert exactly there
    if (wire) { const w = +wire.dataset.w, i0 = D.bank ? -1 : FX_ORDER_IDS().indexOf(D.id); j = i0 >= 0 && w > i0 ? w - 1 : w; inFlow = true; }
    fxSetChain(ids => {
      if (D.bank) { if (inFlow) { ids.splice(j, 0, D.id); FX_SEL = D.id; } return; }
      const i0 = ids.indexOf(D.id);
      if (i0 < 0) return;
      ids.splice(i0, 1);
      if (inFlow) ids.splice(Math.min(j, ids.length), 0, D.id);   // dropped away from the chain: removed from it (stays in the bank)
    });
  };
  document.addEventListener('pointermove', mv);
  document.addEventListener('pointerup', up);
});
// v103: the board's FX follow every rebuild (new canvases) at once
const _bPTs3 = bPTs;
bPTs = function() { _bPTs3(); FX_BUILD++; if (FXB && FXB.length) fxBoardTick(true); };
// the FX column follows the selection
const _rH3 = rH;
rH = function() { _rH3(); if (FX_LV === 'point' || FX_LV === 'ustp') fxUI(); };
/* point menu */
function pmFxRows(T, i) {
  const a = asgn[i], n = (a && a.fx || []).length, u = a && (a.type === 'proc' || !a.type) && uL.find(x => x.id === a.id), nu = u && u.fx ? u.fx.length : 0;
  return [{ label: 'FX du point… (' + n + ')', ic: '✦', act: () => { mSel = new Set(T); sPT = i; FX_LV = 'point'; if (!bO) tBot(); edMode(false); bPTs(); rH(); fxUI(); } },
    { label: 'FX du signe (partout)… (' + nu + ')', ic: '✧', dis: !u, act: () => { mSel = new Set(T); sPT = i; FX_LV = 'ustp'; if (!bO) tBot(); edMode(false); bPTs(); rH(); fxUI(); } }];
}
fxUI();

/* v104 — MOVING an FX from one level to another (master → point, point → plane…): button ⇄ of the card (or right-click on a
   node) = menu « Déplacer vers… / Ajouter aussi à… » ; or drag a card (by its header) or a node onto a level tab
   (Master / Plan / Point / USTp) = move, Alt = add there too (the same instance, shared). Point / USTp = the selection. */
const FX_LVN = { master: 'Master', plane: 'Plan', point: 'Point', ustp: 'USTp' };
/** Adds FX id at the end of the chain of level lv (each selected point for « point »). Returns a label, or null if impossible. */
function fxAppendTo(lv, id) {
  const add = arr => (arr || []).includes(id) ? arr : (arr || []).concat(id);
  if (lv === 'master') { FXM = add(FXM); return 'Master'; }
  if (lv === 'plane') { const P = PL.list[PL.cur]; P.fx = add(P.fx); return 'plan « ' + P.name + ' »'; }
  const T = (mSel.size ? [...mSel] : (sPT !== null ? [sPT] : [])).filter(i => asgn[i]);
  if (lv === 'point') {
    if (!T.length) { kbToast('Sélectionnez d\'abord le(s) point(s) qui doivent recevoir l\'effet'); return null; }
    T.forEach(i => { asgn[i].fx = add(asgn[i].fx); });
    return T.length > 1 ? T.length + ' points' : 'point ' + (T[0] + 1);
  }
  let u = T.length ? fxItemOf(asgn[T[0]]) : null;
  if (!u && catSel) u = catFind(catSel.type, catSel.id);
  if (!u) { kbToast('Sélectionnez un point occupé ou un signe du catalogue'); return null; }
  u.fx = add(u.fx);
  return 'signe « ' + u.name + ' »';
}
/** Sends FX id (at index i of the chain shown) to level lv; copy = keep it here too (same instance). */
function fxSendTo(id, i, lv, copy) {
  if (lv === FX_LV && lv !== 'point') return;
  const lab = fxAppendTo(lv, id);
  if (!lab) return;
  if (!copy && !(lv === FX_LV)) {
    const T = fxTarget();
    if (!T.none) { const ids = T.ids.slice(), k = i != null && ids[i] === id ? i : ids.indexOf(id); if (k >= 0) { ids.splice(k, 1); T.set(ids); } }
  }
  fxChanged();
  bPTs();
  kbToast((copy ? 'Ajouté aussi à ' : 'Déplacé vers ') + lab);
}
function fxMoveMenu(x, y, id, i) {
  const items = [];
  Object.keys(FX_LVN).forEach(lv => { if (lv !== FX_LV) items.push({ label: 'Déplacer vers ' + FX_LVN[lv] + (lv === 'point' || lv === 'ustp' ? ' (sélection)' : ''), action: () => fxSendTo(id, i, lv, false) }); });
  Object.keys(FX_LVN).forEach(lv => { if (lv !== FX_LV) items.push({ label: 'Ajouter aussi à ' + FX_LVN[lv] + ' (même instance)', action: () => fxSendTo(id, i, lv, true) }); });
  sCtxMenu(x, y, items);
}
fxBox.addEventListener('click', e => {
  const b = e.target.closest('[data-fxa="mv"]');
  if (!b) return;
  e.stopPropagation();
  const card = b.closest('.fx-card');
  fxMoveMenu(e.clientX, e.clientY, card.dataset.fx, +card.dataset.i);
}, true);
fxBox.addEventListener('contextmenu', e => {
  const n = e.target.closest('[data-nd]') || e.target.closest('.fx-card');
  if (!n) return;
  e.preventDefault();
  fxMoveMenu(e.clientX, e.clientY, n.dataset.nd || n.dataset.fx, +n.dataset.i);
});
/* drag a card / node onto a level tab */
function fxTabAt(x, y) {
  for (const b of document.querySelectorAll('[data-fxlv]')) { const r = b.getBoundingClientRect(); if (x >= r.left && x <= r.right && y >= r.top - 4 && y <= r.bottom + 4) return b; }
  return null;
}
fxBox.addEventListener('pointerdown', e => {
  if (e.button !== 0) return;
  const h = e.target.closest('.fx-h'), nd = e.target.closest('[data-nd]');
  if (!(h && !e.target.closest('input,select,.fx-b,.fx-on')) && !nd) return;
  const card = h ? h.closest('.fx-card') : null, id = card ? card.dataset.fx : nd.dataset.nd, i = +(card ? card.dataset.i : nd.dataset.i);
  const x0 = e.clientX, y0 = e.clientY;
  let gh = null, tab = null;
  const mv = ev => {
    if (!gh && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
    if (!gh && card) { gh = document.createElement('div'); gh.className = 'fx-drag-gh'; gh.textContent = (fxById(id) || {}).name || 'FX'; document.body.appendChild(gh); }
    if (gh) { gh.style.left = ev.clientX + 10 + 'px'; gh.style.top = ev.clientY + 6 + 'px'; }
    const t = fxTabAt(ev.clientX, ev.clientY);
    if (t !== tab) { if (tab) tab.classList.remove('drop'); tab = t; if (tab && tab.dataset.fxlv !== FX_LV) tab.classList.add('drop'); }
  };
  const up = ev => {
    document.removeEventListener('pointermove', mv, true);
    document.removeEventListener('pointerup', up, true);
    if (gh) gh.remove();
    if (tab) { tab.classList.remove('drop'); if (tab.dataset.fxlv !== FX_LV) { fxBox._drag = true; setTimeout(() => { fxBox._drag = false; }, 0); fxSendTo(id, i, tab.dataset.fxlv, ev.altKey); } }
  };
  document.addEventListener('pointermove', mv, true);
  document.addEventListener('pointerup', up, true);
});

