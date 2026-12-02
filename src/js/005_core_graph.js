/* ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
 * ⬛ CORE — THE GRAPH (v120): one model of everything that can be set, for every interface
 *
 * Every settable thing of the app (tempo, FX, operators, points of the board, planes, signs…) is a NODE with named PARAMS.
 * The user interface of the player, the graph panel, MIDI, OSC (through a WebSocket bridge), a tablet, another program…
 * all read and write the same graph, with the same paths:   "<node id>/<param>"   e.g. "transport/bpm", "fx:fx1a2/hue".
 *
 *   UST.graph.list()                  → nodes  [{ id, kind, label, params: { key: Param } }]
 *   UST.graph.get(path)               → value
 *   UST.graph.set(path, v, source)    → writes (clamped), notifies the listeners; source = 'ui' | 'midi' | 'osc' | 'op' | …
 *   UST.graph.on(fn)                  → unsubscribe;  fn({ type: 'set' | 'nodes', path, value, source })
 *   UST.graph.adapter(kind, fn)       → declares a family of nodes: fn() returns the nodes of that kind, built on demand
 *   UST.graph.link(path, link)        → an operator drives the param (link = { op, m, a, b, d }, see src/shared/operators.js)
 *   UST.graph.toJSON() / describe()   → the documented export (docs/GRAPH.md)
 *
 * A Param: { key, label, type: 'number' | 'enum' | 'bool' | 'color' | 'text' | 'trigger', min, max, step, unit, options[],
 *            get(), set(v), group? }  — get / set talk to the real data (no copy: the graph never gets out of date).
 * The graph has no DOM and no knowledge of the player: adapters (SECTION 90) plug the player into it.
 * ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════ */
var UST = window.UST || (window.UST = {});
UST.graph = (function () {
  'use strict';
  const adapters = new Map();      // kind → () => nodes
  const listeners = new Set();
  let cache = null, cacheT = 0;    // nodes, rebuilt when asked after a change of structure (or every second)
  const links = {};                // path → link (operator modulation at the graph level), saved with the project
  const bases = {};                // path → the value set by hand (a linked param moves around it)
  function nodes(force) {
    const now = performance.now();
    if (!cache || force || now - cacheT > 1000) {
      cache = [];
      for (const [kind, fn] of adapters) { try { for (const n of fn() || []) { n.kind = n.kind || kind; cache.push(n); } } catch (e) { console.warn('graph adapter', kind, e); } }
      cacheT = now;
    }
    return cache;
  }
  function split(path) { const i = path.lastIndexOf('/'); return [path.slice(0, i), path.slice(i + 1)]; }
  function param(path) { const [id, k] = split(path); const n = nodes().find(x => x.id === id) || nodes(true).find(x => x.id === id); return n ? n.params[k] || null : null; }
  function emit(e) { for (const f of listeners) { try { f(e); } catch (err) { console.warn(err); } } }
  function clampTo(P, v) {
    if (P.type === 'number') { v = +v; if (!isFinite(v)) return null; if (P.min != null && P.max != null && !P.free) v = Math.max(P.min, Math.min(P.max, v)); if (P.step) v = Math.round(v / P.step) * P.step; return +v.toFixed(6); }
    if (P.type === 'bool') return !!v;
    if (P.type === 'enum') { const o = P.options || []; return o.some(x => String(x.value) === String(v)) ? (typeof o[0].value === 'number' ? +v : v) : null; }
    return v;
  }
  const api = {
    adapter(kind, fn) { adapters.set(kind, fn); cache = null; emit({ type: 'nodes' }); },
    list(kind) { return nodes().filter(n => !kind || n.kind === kind); },
    node(id) { return nodes().find(n => n.id === id) || null; },
    param,
    get(path) { const P = param(path); return P ? P.get() : undefined; },
    /** Writes a value. Not 'op': a hand / MIDI / OSC value is also the base around which a linked operator moves. */
    set(path, v, source) {
      const P = param(path); if (!P || !P.set) return false;
      const w = clampTo(P, v); if (w == null) return false;
      if (source !== 'op') bases[path] = w;
      try { P.set(w, source); } catch (e) { console.warn('graph set', path, e); return false; }
      emit({ type: 'set', path, value: w, source: source || 'api' });
      return true;
    },
    /** A normalised write (0 … 1 → min … max): what a MIDI CC or a fader sends. */
    setNorm(path, u, source) { const P = param(path); if (!P) return false; if (P.type === 'number') return api.set(path, P.min + (P.max - P.min) * u, source); if (P.type === 'bool') return api.set(path, u >= .5, source); if (P.type === 'enum') { const o = P.options || []; return api.set(path, o[Math.min(o.length - 1, Math.floor(u * o.length))].value, source); } if (P.type === 'trigger' && u >= .5) return api.set(path, 1, source); return false; },
    on(f) { listeners.add(f); return () => listeners.delete(f); },
    changed() { cache = null; emit({ type: 'nodes' }); },
    // ---- operator links at the graph level (for the params that have no modulation of their own)
    link(path, L) { if (L) { links[path] = L; if (bases[path] == null) bases[path] = api.get(path); } else { const b = bases[path]; delete links[path]; if (b != null) api.set(path, b, 'op'); } emit({ type: 'nodes' }); },
    links() { return links; },
    base(path) { return bases[path] ?? api.get(path); },
    /** Called once per frame by the main loop: the linked params follow their operators. evaluate(link, base) → value. */
    tick(evaluate) {
      for (const path in links) { const P = param(path); if (!P || P.type !== 'number') continue; const b = bases[path] ?? P.get(), v = evaluate(links[path], b); if (v != null && isFinite(v)) { try { P.set(clampTo(P, v), 'op'); } catch (e) {} } }
    },
    loadLinks(o) { for (const k in links) delete links[k]; for (const k in bases) delete bases[k]; if (o && o.links) Object.assign(links, JSON.parse(JSON.stringify(o.links))); if (o && o.bases) Object.assign(bases, o.bases); emit({ type: 'nodes' }); },
    saveLinks() { return { links: JSON.parse(JSON.stringify(links)), bases: Object.assign({}, bases) }; },
    /** The documented description of the graph (structure + current values): see docs/GRAPH.md. */
    toJSON() {
      return { format: 'ust-graph', version: 1, app: 'UST Player', date: new Date().toISOString(),
        nodes: nodes(true).map(n => ({ id: n.id, kind: n.kind, label: n.label, params: Object.fromEntries(Object.entries(n.params).map(([k, P]) => [k, Object.assign({ label: P.label, type: P.type, value: P.get() }, P.min != null ? { min: P.min, max: P.max } : {}, P.step ? { step: P.step } : {}, P.unit ? { unit: P.unit } : {}, P.options ? { options: P.options } : {}, P.group ? { group: P.group } : {})])) })),
        links: JSON.parse(JSON.stringify(links)) };
    },
    /** Applies the values of a ust-graph document (the structure is not created: only existing params are set). */
    apply(doc, source) { let n = 0; for (const N of (doc && doc.nodes) || []) for (const k in N.params || {}) if (api.set(N.id + '/' + k, N.params[k].value, source || 'import')) n++; return n; },
  };
  return api;
})();
/** Helpers for the adapters: a number / enum / bool param bound to obj[key] (+ an optional callback after a write). */
UST.P = {
  num(label, obj, key, min, max, step, after, extra) { return Object.assign({ label, type: 'number', min, max, step, get: () => +(typeof obj === 'function' ? obj() : obj)[key], set: v => { (typeof obj === 'function' ? obj() : obj)[key] = v; if (after) after(v); } }, extra || {}); },
  fn(label, get, set, min, max, step, extra) { return Object.assign({ label, type: 'number', min, max, step, get, set }, extra || {}); },
  bool(label, get, set, extra) { return Object.assign({ label, type: 'bool', get, set }, extra || {}); },
  pick(label, options, get, set, extra) { return Object.assign({ label, type: 'enum', options, get, set }, extra || {}); },
};
/** Set by SECTION 90 (graph adapters) and called once per frame by the main loop (SECTION 12). */
var graphTick = null;
