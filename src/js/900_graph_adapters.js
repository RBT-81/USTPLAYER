/* ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
 * 🟦 SECTION 90 — GRAPH ADAPTERS (v120): the player plugged into UST.graph (src/js/005_core_graph.js)
 *
 * One adapter per family of nodes. Each param reads / writes the REAL data of the player (no copy) and calls the refresh
 * the player already uses after a change made with the mouse. Writes coming from outside the UI (MIDI, OSC, tablet…)
 * refresh the panels later (throttled), so a fader at 60 messages/s does not rebuild the interface 60 times a second.
 *
 *   kind        id                 params
 *   transport   transport          bpm
 *   op          op:<id>            per, rep, ph, horloge + those of its type (forme, largeur, A D S R, courbe, grain, glisse)
 *   fx          fx:<id>            on + every param of FXT[type].p (menus become 'enum')
 *   plane       plane:<index>      vis, opa, blend
 *   point       point:<index>      size, rot, opa          (the points of the active plane that hold something)
 *
 * To add a family: UST.graph.adapter('kind', () => [ { id, label, params: { key: UST.P.num(...) } } ]) — see docs/GRAPH.md.
 * ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════ */

/** Runs fn at most once every ms milliseconds (the last call wins): refreshes after outside writes. */
function grThrottle(fn, ms) {
  let t = 0, due = false;
  return function () {
    if (t) { due = true; return; }
    fn();
    t = setTimeout(function tick() { t = 0; if (due) { due = false; fn(); t = setTimeout(tick, ms); } }, ms);
  };
}
const grUI = src => src && src !== 'ui';   // true = the write did not come from the player's own controls

// ---- transport
UST.graph.adapter('transport', () => [{
  id: 'transport', label: 'Transport',
  params: { bpm: UST.P.fn('Tempo (BPM)', () => bpm, v => sBPM(v), 20, 300, .1, { unit: 'bpm' }) },
}]);

// ---- operators (the project bank, shared with USTp.1 and USTp.2)
const grOpsSync = grThrottle(() => {
  const g = typeof genWin === 'function' && genWin(), w2 = typeof u2Win === 'function' && u2Win();
  try { if (g && g.GEN.banque) g.GEN.banque(projOps); } catch (e) {}
  try { if (w2) w2.USTP2.banque(projOps); } catch (e) {}
}, 250);
function grOpParams(o) {
  const set = k => v => { o[k] = v; grOpsSync(); };
  const P = {
    horloge: UST.P.pick('Horloge', [{ value: 'signe', label: 'Cycle du signe' }, { value: 'tempo', label: 'Tempo' }, { value: 'sec', label: 'Secondes' }], () => o.horloge || 'signe', set('horloge')),
    rep: UST.P.fn('Répétitions / cycle', () => o.rep ?? 1, set('rep'), 1, 32, 1),
    per: UST.P.fn('Période', () => o.per ?? 1, set('per'), .0625, 64, .0625, { unit: o.horloge === 'sec' ? 's' : 'temps' }),
    ph: UST.P.fn('Phase', () => o.ph ?? 0, set('ph'), 0, 1, .01),
  };
  if (o.type === 'lfo') {
    P.forme = UST.P.pick('Forme', Object.entries(USTOps.FORMES).map(([value, label]) => ({ value, label })), () => o.forme || 'sin', set('forme'));
    P.largeur = UST.P.fn('Largeur (carré)', () => o.largeur ?? .5, set('largeur'), .01, .99, .01);
  }
  if (o.type === 'adsr') for (const [k, l, d] of [['A', 'Attaque', .2], ['D', 'Déclin', .15], ['S', 'Maintien', .75], ['R', 'Relâche', .25]]) P[k] = UST.P.fn(l, () => o[k] ?? d, set(k), 0, 1, .01);
  if (o.type === 'adsr' || o.type === 'rampe') P.courbe = UST.P.fn('Courbe', () => o.courbe ?? 0, set('courbe'), -1, 1, .01);
  if (o.type === 'bruit') P.grain = UST.P.fn('Grain', () => o.grain ?? 3, set('grain'), 1, 16, 1);
  if (o.type === 'pas') P.glisse = UST.P.fn('Glissé', () => o.glisse ?? 0, set('glisse'), 0, 1, .01);
  return P;
}
UST.graph.adapter('op', () => (projOps || []).map(o => ({ id: 'op:' + o.id, label: '◇ ' + (o.nom || o.type), color: o.col, params: grOpParams(o) })));

// ---- FX (the bank: one instance can sit in several chains)
const grFxUI = grThrottle(() => { try { fxUI(); } catch (e) {} }, 200);
UST.graph.adapter('fx', () => FXB.map(f => {
  const T = FXT[f.type], params = {
    on: UST.P.bool('Actif', () => !!f.on, v => { f.on = v; fxChanged(true); grFxUI(); }),
  };
  for (const k in T.p) {
    const d = T.p[k], get = () => (f.p[k] == null ? d[0] : f.p[k]), set = (v, src) => { f.p[k] = v; fxChanged(true); if (grUI(src)) grFxUI(); };
    params[k] = d[5] ? UST.P.pick(d[4], d[5].map((label, j) => ({ value: d[1] + j * d[3], label })), get, set) : UST.P.fn(d[4], get, set, d[1], d[2], d[3]);
  }
  return { id: 'fx:' + f.id, label: 'FX ' + (f.name === T.l ? T.l : f.name + ' — ' + T.l), params };
}));

// ---- planes
const grPlUI = grThrottle(() => { try { plBoardStyle(); plUI(); } catch (e) {} }, 150);
UST.graph.adapter('plane', () => PL.list.map((p, k) => ({
  id: 'plane:' + k, label: p.name === 'Plan ' + (k + 1) ? p.name : 'Plan ' + (k + 1) + ' — ' + p.name,
  params: {
    vis: UST.P.bool('Visible', () => !!p.vis, v => { p.vis = v; grPlUI(); }),
    opa: UST.P.fn('Opacité', () => p.opa, v => { p.opa = v; grPlUI(); }, 0, 100, 1, { unit: '%' }),
    blend: UST.P.pick('Fusion', BLENDS.map(b => ({ value: b[0], label: b[1] })), () => p.blend || 'normal', v => { p.blend = v; grPlUI(); }),
  },
})));

// ---- points of the active plane that hold something
const grPtUI = grThrottle(() => { try { bPTs(); } catch (e) {} }, 120);
UST.graph.adapter('point', () => Object.keys(asgn).filter(i => asgn[i] && asgn[i].params).map(i => {
  const a = () => asgn[i] || { params: {} }, set = k => v => { a().params[k] = v; grPtUI(); };
  return { id: 'point:' + i, label: 'Point ' + (+i + 1) + ' — ' + (asgn[i].name || asgn[i].type), params: {
    size: UST.P.fn('Taille', () => a().params.size ?? 100, set('size'), 10, 300, 1, { unit: '%' }),
    rot: UST.P.fn('Rotation', () => a().params.rot ?? 0, set('rot'), 0, 360, 1, { unit: '°' }),
    opa: UST.P.fn('Opacité', () => a().params.opa ?? 100, set('opa'), 0, 100, 1, { unit: '%' }),
  } };
}));

// ---- live USTp.2 signs (v121): their physics, live
UST.graph.adapter('u2live', () => uiL.filter(u => u.live && U2LIVE.get(u.id) && U2LIVE.get(u.id).win).map(u => {
  const w = U2LIVE.get(u.id).win, cur = k => { try { const q = w.USTP2.liveParams().find(x => x.k === k); return q ? q.v : 0; } catch (e) { return 0; } }, params = {};
  let list = []; try { list = w.USTP2.liveParams(); } catch (e) {}
  for (const q of list) {
    const set = v => { try { w.USTP2.liveSet(q.k, v); } catch (e) {} };
    if (q.type === 'trigger') params[q.k] = { label: q.label, type: 'trigger', get: () => 0, set };
    else if (q.type === 'bool') params[q.k] = UST.P.bool(q.label, () => !!cur(q.k), set);
    else params[q.k] = UST.P.fn(q.label, () => cur(q.k), set, q.min, q.max, q.step);
  }
  return { id: 'u2live:' + u.id, label: '◈ ' + u.name, params };
}));

/** Per frame (main loop, SECTION 12): the params linked at the graph level follow their operator of the project bank. */
graphTick = function () {
  if (!Object.keys(UST.graph.links()).length) return;
  UST.graph.tick((L, base) => { const o = PROJ_OPS.find(L.op); return o ? USTOps.module(PROJ_OPS.linkEff(L), base, PROJ_OPS.value(o)) : null; });
};
