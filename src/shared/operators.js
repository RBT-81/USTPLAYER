/* ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
 * SHARED — OPERATORS (LFO, ADSR, ramp, noise, steps)
 *
 * ONE implementation, used by the player (FX modulation, the graph) and by USTp.2 (built into both by tools/build.py).
 * Data format = the one of the USTp sign generator (v0.56), so the project's bank (projOps) is understood everywhere:
 *   { id, type: 'lfo'|'adsr'|'rampe'|'bruit'|'pas', nom, col, horloge: 'signe'|'tempo'|'sec', rep, per, ph,
 *     lfo: forme ('sin'|'tri'|'carre'|'scie'|'scieInv'|'hasard'), largeur, lisse ; adsr: A D S R courbe ; rampe: courbe ;
 *     bruit: grain ; pas: N vals[] glisse ;  mods?: { param: link }   (a parameter driven by another operator) }
 * A LINK (what an operator does to a value): { op, m: 'plage'|'bip'|'add'|'mul', a, b, d, base?, lim?, mods? }
 *   plage: from a to b · bip: base ± d · add: base + d·v · mul: base × (1 − d + d·v)      (v = operator output, 0 … 1)
 * Pure functions, no DOM: usable in a worker, in Node, or in another interface.
 * ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════ */
var USTOps = (function () {
  'use strict';
  const TYPES = { lfo: 'LFO', adsr: 'ADSR', rampe: 'Rampe', bruit: 'Bruit', pas: 'Pas' };
  const FORMES = { sin: 'Sinus', tri: 'Triangle', carre: 'Carré', scie: 'Dent de scie ↗', scieInv: 'Dent de scie ↘', hasard: 'Hasard' };
  const MODES = [['plage', '↔ de … à'], ['bip', '± autour'], ['add', '+ ajoute'], ['mul', '× enveloppe']];
  const COLORS = ['#7fd4ff', '#ffb36b', '#b8f27a', '#f59ad8', '#ffe36b', '#a99bff', '#6bf0c8', '#ff8a8a'];
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
  function hash(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function loopNoise(t, s) { let v = 0; for (let k = 1; k <= 3; k++) v += Math.sin(2 * Math.PI * (k * t + hash(s * k + .5))) / k; return v / 1.5; }
  function ease(p, c) { p = p < 0 ? 0 : p > 1 ? 1 : p; c = c || 0; return c >= 0 ? 1 - Math.pow(1 - p, 1 + 3 * c) : Math.pow(p, 1 - 3 * c); }
  function seed(o) { let h = 0; const s = String(o.id || ''); for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 9973; return h + 1; }
  /** Position of operator o: t01 = position in the cycle of the sign (0 … 1), sec = seconds, bpm = tempo. */
  function phase(o, t01, sec, bpm) {
    const h = o.horloge || 'signe';
    if (h === 'signe') return t01 * Math.max(1, Math.round(o.rep || 1)) + (o.ph || 0);
    return (h === 'tempo' ? sec * (bpm || 120) / 60 / Math.max(.0625, o.per || 1) : sec / Math.max(.01, o.per || 1)) + (o.ph || 0);
  }
  /** The shape of operator o at position x (its period = 1): 0 … 1. */
  function forme(o, x) {
    const k = Math.floor(x), u = x - k, sd = seed(o);
    switch (o.type) {
      case 'adsr': {
        let A = clamp(o.A || 0, 0, 1), D = clamp(o.D || 0, 0, 1), R = clamp(o.R || 0, 0, 1);
        const S = clamp(o.S == null ? .7 : o.S, 0, 1), q = A + D + R; if (q > 1) { A /= q; D /= q; R /= q; }
        if (u < A) return ease(u / A, o.courbe);
        if (u < A + D) return 1 - (1 - S) * ease((u - A) / D, o.courbe);
        if (u < 1 - R) return S;
        return S * (1 - ease((u - 1 + R) / (R || 1), o.courbe));
      }
      case 'rampe': return ease(u, o.courbe);
      case 'bruit': return clamp(.5 + .55 * loopNoise(u * Math.max(1, Math.round(o.grain || 3)), sd), 0, 1);
      case 'pas': {
        const V = o.vals && o.vals.length ? o.vals.slice(0, Math.max(2, o.N || o.vals.length)) : [0, 1], N = V.length, f = u * N, i = Math.min(N - 1, Math.floor(f)), g = clamp(o.glisse || 0, 0, 1), r = f - i;
        let v = V[i] ?? 0;
        if (g > 0 && r > 1 - g) { const w = (r - 1 + g) / g; v = lerp(v, V[(i + 1) % N] ?? 0, w * w * (3 - 2 * w)); }
        return clamp(v, 0, 1);
      }
      default: {
        const fm = o.forme || 'sin';
        if (fm === 'tri') return 1 - Math.abs(2 * u - 1);
        if (fm === 'carre') return u < clamp(o.largeur == null ? .5 : o.largeur, .01, .99) ? 1 : 0;
        if (fm === 'scie') return u;
        if (fm === 'scieInv') return 1 - u;
        if (fm === 'hasard') { const a = hash(k * 7.13 + sd), b = hash((k + 1) * 7.13 + sd); return o.lisse ? lerp(a, b, u * u * (3 - 2 * u)) : a; }
        return .5 - .5 * Math.cos(2 * Math.PI * u);
      }
    }
  }
  /** What a link does to base value b, the operator giving v (0 … 1). */
  function module(m, b, v) {
    if (m.m === 'plage') { const a = m.a == null ? b : +m.a, z = m.b == null ? b : +m.b; return a + (z - a) * v; }
    const d = m.d == null ? 1 : +m.d;
    return m.m === 'add' ? b + d * v : m.m === 'bip' ? b + d * (2 * v - 1) : b * (1 - d + d * v);
  }
  /**
   * An evaluator over a bank: value(o) resolves the operators that drive other operators (o.mods) and the links that are
   * themselves driven (L.mods), without loops (depth ≤ 4). clock() returns { t01, sec, bpm }.
   */
  function evaluator(getBank, clock) {
    const find = id => (getBank() || []).find(o => o.id === id) || null;
    function eff(o, d) {
      d = d || 0; if (!o || !o.mods || d > 4) return o;
      const e = Object.assign({}, o);
      for (const k in o.mods) { const L = o.mods[k], q = find(L.op); if (!q || q === o) continue; e[k] = module(linkEff(L, d + 1), L.base ?? +o[k], value(q, d + 1)); }
      return e;
    }
    function linkEff(L, d) {
      d = d || 0; if (!L || !L.mods || d > 4) return L;
      const e = Object.assign({}, L);
      for (const k in L.mods) { const M = L.mods[k], q = find(M.op); if (!q) continue; e[k] = module(linkEff(M, d + 1), M.base ?? +L[k], value(q, d + 1)); }
      return e;
    }
    function value(o, d) { const e = eff(o, d || 0), c = clock(); return forme(e, phase(e, c.t01, c.sec, c.bpm)); }
    return { find, eff, linkEff, value };
  }
  /** A new operator of this type (unique id, colour and name taken from the bank). */
  function create(type, bank) {
    bank = bank || [];
    const n = bank.filter(o => o.type === type).length + 1;
    const o = { id: 'op' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), type, nom: TYPES[type] + ' ' + n, col: COLORS[bank.length % COLORS.length], horloge: 'signe', rep: 1, per: type === 'lfo' ? 1 : 4, ph: 0 };
    return Object.assign(o, { lfo: { forme: 'sin', largeur: .5, lisse: 0 }, adsr: { A: .2, D: .15, S: .75, R: .25, courbe: .4 }, rampe: { courbe: 0 }, bruit: { grain: 3 }, pas: { N: 8, vals: [0, .5, 1, .25, .75, 0, 1, .5], glisse: 0 } }[type]);
  }
  return { TYPES, FORMES, MODES, COLORS, clamp, lerp, hash, loopNoise, ease, seed, phase, forme, module, evaluator, create };
})();
